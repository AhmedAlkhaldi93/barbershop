-- Barbershop booking system. Run once in the Neon SQL Editor.
-- Only the server (api/index.js) connects to this database; browsers never do.
begin;
create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- ───────────── Tables ─────────────
-- Passwords are stored only as bcrypt hashes. Add an administrator with db/002_create_admin.sql
create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  created_at timestamptz not null default now()
);
create table public.sessions (
  token_hash text primary key,
  user_id uuid not null references public.admin_users(id) on delete cascade,
  expires_at timestamptz not null
);
create table public.login_attempts (
  id bigint generated always as identity primary key,
  email text not null, ip text not null,
  at timestamptz not null default now()
);
-- Photos live in the database (the browser shrinks them before upload).
create table public.media (
  id uuid primary key default gen_random_uuid(),
  mime text not null check (mime in ('image/jpeg','image/png','image/webp')),
  data bytea not null check (octet_length(data) <= 3000000),
  created_at timestamptz not null default now()
);

create table public.site_settings (
  id int primary key default 1 check (id = 1),
  shop_name text not null default 'Gilded Chair',
  i18n jsonb not null default '{}',             -- {"fr": {...}, "ar": {...}}; plain columns are Dutch
  tagline text not null default 'Strakke coupes, een verzorgde baard en een stoel die op uw uur voor u klaarstaat.',
  about text not null default 'Wij zijn een herenkapper met één eenvoudige regel: één klant, één stoel, dertig rustige minuten.',
  logo_url text, hero_image_url text,
  phone text not null default '', email text not null default '', address text not null default '',
  instagram_url text not null default '', facebook_url text not null default '', tiktok_url text not null default '',
  map_query text not null default '',
  timezone text not null default 'Europe/Brussels',
  currency text not null default 'EUR',
  max_days_ahead int not null default 60 check (max_days_ahead between 1 and 365)
);
insert into public.site_settings (id, i18n) values (1, '{
  "fr": {"tagline": "Des coupes nettes, une barbe soignée et un fauteuil qui vous attend à l’heure réservée.",
         "about": "Nous sommes un barbier pour hommes avec une règle simple : un client, un fauteuil, trente minutes sans précipitation."},
  "ar": {"tagline": "قصّات دقيقة ولحية مرتبة، وكرسي ينتظرك في الموعد الذي حجزته.",
         "about": "نحن صالون حلاقة رجالي بقاعدة بسيطة: زبون واحد، كرسي واحد، وثلاثون دقيقة دون استعجال."}
}');

-- Never readable by the public.
create table public.admin_settings (
  id int primary key default 1 check (id = 1),
  notification_email text not null default '',
  notification_lang text not null default 'nl' check (notification_lang in ('nl','fr','ar'))
);
insert into public.admin_settings (id) values (1);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  i18n jsonb not null default '{}',
  description text not null default '' check (length(description) <= 500),
  price numeric(8,2) not null check (price >= 0),
  image_url text, image_path text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  title text not null default '' check (length(title) <= 80),
  i18n jsonb not null default '{}',
  description text not null default '' check (length(description) <= 500),
  image_url text not null, image_path text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- weekday: 0 = Sunday … 6 = Saturday. Times sit on a half hour.
create table public.working_hours (
  weekday int primary key check (weekday between 0 and 6),
  is_open boolean not null default true,
  open_time time not null default '10:00',
  close_time time not null default '21:00',
  check (open_time < close_time),
  check (extract(minute from open_time) in (0,30) and extract(second from open_time) = 0),
  check (extract(minute from close_time) in (0,30) and extract(second from close_time) = 0)
);
insert into public.working_hours (weekday) select generate_series(0,6);

create table public.break_periods (
  id uuid primary key default gen_random_uuid(),
  weekday int check (weekday between 0 and 6),  -- null = every day
  start_time time not null, end_time time not null,
  check (start_time < end_time)
);

create table public.blocked_periods (
  id uuid primary key default gen_random_uuid(),
  block_date date not null,
  start_time time, end_time time,               -- both null = whole day
  reason text not null default '',
  check ((start_time is null and end_time is null) or (start_time < end_time))
);
create index on public.blocked_periods (block_date);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  service_id uuid references public.services(id) on delete set null,
  service_name text not null,
  service_i18n jsonb not null default '{}',
  lang text not null default 'nl' check (lang in ('nl','fr','ar')),
  service_price numeric(8,2) not null,
  appt_date date not null,
  start_time time not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('confirmed','completed','no_show','cancelled')),
  full_name text not null, email text not null, phone text not null,
  phone_digits text generated always as (regexp_replace(phone, '\D', '', 'g')) stored,
  notes text not null default '',
  cancel_token_hash text not null unique,
  cancelled_at timestamptz,
  cancelled_by text check (cancelled_by in ('customer','admin')),
  created_at timestamptz not null default now(),
  constraint thirty_minutes check (ends_at - starts_at = interval '30 minutes'),
  -- The final guard against double booking: no two live appointments may overlap.
  constraint no_overlap exclude using gist (tstzrange(starts_at, ends_at) with &&) where (status <> 'cancelled')
);
create index on public.appointments (appt_date, start_time);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  kind text not null check (kind in ('customer_booked','admin_booked','customer_cancelled','admin_cancelled')),
  recipient text not null,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  attempts int not null default 0,
  last_error text,
  locked_at timestamptz,
  created_at timestamptz not null default now()
);

-- Public "something changed" counters. They carry no personal data.
create table public.live_signals (
  topic text primary key,
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);
insert into public.live_signals (topic) values ('availability'),('services'),('gallery'),('settings');

-- ───────────── Helpers ─────────────
create or replace function public.bump_signal() returns trigger
language plpgsql as $$
begin
  update live_signals set version = version + 1, updated_at = now() where topic = tg_argv[0];
  return null;
end $$;

create trigger s_appt after insert or update or delete on public.appointments for each statement execute function public.bump_signal('availability');
create trigger s_hours after insert or update or delete on public.working_hours for each statement execute function public.bump_signal('availability');
create trigger s_breaks after insert or update or delete on public.break_periods for each statement execute function public.bump_signal('availability');
create trigger s_blocks after insert or update or delete on public.blocked_periods for each statement execute function public.bump_signal('availability');
create trigger s_services after insert or update or delete on public.services for each statement execute function public.bump_signal('services');
create trigger s_gallery after insert or update or delete on public.gallery_images for each statement execute function public.bump_signal('gallery');
create trigger s_settings after insert or update or delete on public.site_settings for each statement execute function public.bump_signal('settings');

create or replace function public.check_timezone() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'INVALID_TIMEZONE';
  end if;
  return new;
end $$;
create trigger t_tz before insert or update on public.site_settings for each row execute function public.check_timezone();

create or replace function public.email_payload(a public.appointments) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'name', a.full_name, 'email', a.email, 'phone', a.phone, 'notes', a.notes,
    'service', a.service_name, 'service_i18n', a.service_i18n, 'lang', a.lang, 'price', a.service_price, 'currency', s.currency,
    'date', a.appt_date, 'time', to_char(a.start_time, 'HH24:MI'),
    'shop', s.shop_name, 'address', s.address, 'shop_phone', s.phone)
  from site_settings s where s.id = 1
$$;

-- ───────────── Availability ─────────────
-- status: available | booked | break | blocked | past
create or replace function public.get_day_slots(p_date date)
returns table (slot time, status text)
language plpgsql stable as $$
declare
  v_tz text; v_max int; v_today date; h working_hours;
begin
  select timezone, max_days_ahead into v_tz, v_max from site_settings where id = 1;
  v_today := (now() at time zone v_tz)::date;
  if p_date is null or p_date > v_today + v_max then return; end if;
  select * into h from working_hours w where w.weekday = extract(dow from p_date)::int;
  if not found or not h.is_open then return; end if;
  if exists (select 1 from blocked_periods b where b.block_date = p_date and b.start_time is null) then return; end if;

  return query
  with s as (
    select g::time as t, (g at time zone v_tz) as s_at, ((g + interval '30 minutes') at time zone v_tz) as e_at,
           g as s_local, g + interval '30 minutes' as e_local
    from generate_series(p_date + h.open_time, p_date + h.close_time - interval '30 minutes', interval '30 minutes') g
  )
  select s.t,
    case
      when exists (select 1 from appointments a where a.status <> 'cancelled'
                   and tstzrange(a.starts_at, a.ends_at) && tstzrange(s.s_at, s.e_at)) then 'booked'
      when s.s_at <= now() then 'past'
      when exists (select 1 from blocked_periods b where b.block_date = p_date and b.start_time is not null
                   and p_date + b.start_time < s.e_local and p_date + b.end_time > s.s_local) then 'blocked'
      when exists (select 1 from break_periods k where (k.weekday is null or k.weekday = extract(dow from p_date)::int)
                   and p_date + k.start_time < s.e_local and p_date + k.end_time > s.s_local) then 'break'
      else 'available'
    end
  from s order by s.s_local;
end $$;

-- state: open | full | closed | past | later
create or replace function public.get_calendar(p_from date, p_to date)
returns table (day date, state text, free int)
language plpgsql stable as $$
declare v_today date; v_max int; d date; v_total int; v_free int;
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then raise exception 'INVALID_RANGE'; end if;
  select (now() at time zone timezone)::date, max_days_ahead into v_today, v_max from site_settings where id = 1;
  for d in select g::date from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g loop
    day := d; free := 0;
    if d < v_today then state := 'past';
    elsif d > v_today + v_max then state := 'later';
    else
      select count(*), count(*) filter (where x.status = 'available') into v_total, v_free from get_day_slots(d) x;
      free := v_free;
      state := case when v_total = 0 then 'closed' when v_free = 0 then 'full' else 'open' end;
    end if;
    return next;
  end loop;
end $$;

-- ───────────── Booking and cancelling ─────────────
create or replace function public.create_booking(
  p_service_id uuid, p_date date, p_time time, p_name text, p_email text, p_phone text, p_notes text default '', p_lang text default 'nl')
returns json language plpgsql as $$
declare
  v_name text := trim(coalesce(p_name,'')); v_email text := lower(trim(coalesce(p_email,'')));
  v_phone text := trim(coalesce(p_phone,'')); v_notes text := trim(coalesce(p_notes,''));
  v_digits text; v_service services; v_status text; v_tz text; v_admin text;
  v_token text; v_start timestamptz; v_admin_lang text; a appointments;
  v_lang text := case when p_lang in ('nl','fr','ar') then p_lang else 'nl' end;
begin
  if length(v_name) < 2 or length(v_name) > 80 or v_name ~ '[[:cntrl:]]' or v_name ~* '(https?://|www\.)' then raise exception 'INVALID_NAME'; end if;
  if length(v_email) > 120 or v_email !~ '^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]{2,}$' then raise exception 'INVALID_EMAIL'; end if;
  v_digits := regexp_replace(v_phone, '\D', '', 'g');
  if v_phone !~ '^\+?[0-9 ()./-]+$' or length(v_digits) < 7 or length(v_digits) > 15 then raise exception 'INVALID_PHONE'; end if;
  if length(v_notes) > 500 then raise exception 'NOTES_TOO_LONG'; end if;

  select * into v_service from services where id = p_service_id and is_active;
  if not found then raise exception 'SERVICE_UNAVAILABLE'; end if;

  -- Requests for the same contact, then the same day, queue up one at a time.
  perform pg_advisory_xact_lock(hashtext('contact:' || v_email));
  perform pg_advisory_xact_lock(hashtext('day:' || p_date::text));

  select x.status into v_status from get_day_slots(p_date) x where x.slot = p_time;
  if v_status = 'booked' then raise exception 'SLOT_TAKEN'; end if;
  if v_status is distinct from 'available' then raise exception 'SLOT_UNAVAILABLE'; end if;

  if (select count(*) from appointments where status = 'confirmed' and starts_at > now()
      and (email = v_email or phone_digits = v_digits)) >= 3 then
    raise exception 'TOO_MANY_BOOKINGS';
  end if;

  select timezone into v_tz from site_settings where id = 1;
  v_start := (p_date + p_time) at time zone v_tz;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  begin
    insert into appointments (service_id, service_name, service_price, appt_date, start_time, starts_at, ends_at,
                              full_name, email, phone, notes, cancel_token_hash, service_i18n, lang)
    values (v_service.id, v_service.name, v_service.price, p_date, p_time, v_start, v_start + interval '30 minutes',
            v_name, v_email, v_phone, v_notes, encode(sha256(convert_to(v_token,'UTF8')),'hex'), v_service.i18n, v_lang)
    returning * into a;
  exception when exclusion_violation then
    raise exception 'SLOT_TAKEN';
  end;

  -- Queued in the same transaction: an email exists only if the booking does.
  insert into email_outbox (appointment_id, kind, recipient, payload)
  values (a.id, 'customer_booked', a.email, email_payload(a) || jsonb_build_object('token', v_token));
  select notification_email, notification_lang into v_admin, v_admin_lang from admin_settings where id = 1;
  if coalesce(v_admin,'') <> '' then
    insert into email_outbox (appointment_id, kind, recipient, payload) values (a.id, 'admin_booked', v_admin, email_payload(a) || jsonb_build_object('lang', v_admin_lang));
  end if;

  -- The cancel token is deliberately not returned: it only travels by email.
  return json_build_object('date', a.appt_date, 'time', to_char(a.start_time,'HH24:MI'), 'service', a.service_name);
end $$;

create or replace function public.get_booking_by_token(p_token text)
returns json language sql stable as $$
  select json_build_object('service', service_name, 'service_i18n', service_i18n, 'date', appt_date, 'time', to_char(start_time,'HH24:MI'),
                           'status', status, 'name', full_name, 'can_cancel', status = 'confirmed' and starts_at > now())
  from appointments
  where cancel_token_hash = encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex')
$$;

create or replace function public.cancel_booking(p_token text)
returns json language plpgsql as $$
declare a appointments;
begin
  select * into a from appointments
  where cancel_token_hash = encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex') for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if a.status = 'cancelled' then raise exception 'ALREADY_CANCELLED'; end if;
  if a.status <> 'confirmed' or a.starts_at <= now() then raise exception 'TOO_LATE'; end if;
  perform set_config('app.cancel_by', 'customer', true);
  update appointments set status = 'cancelled' where id = a.id;
  perform set_config('app.cancel_by', '', true);
  return json_build_object('status', 'cancelled');
end $$;

create or replace function public.on_status_change() returns trigger
language plpgsql as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    new.cancelled_at := now();
    new.cancelled_by := coalesce(nullif(current_setting('app.cancel_by', true), ''), 'admin');
  elsif new.status <> 'cancelled' then
    new.cancelled_at := null; new.cancelled_by := null;
  end if;
  return new;
end $$;
create trigger t_status before update of status on public.appointments for each row execute function public.on_status_change();

create or replace function public.on_cancelled() returns trigger
language plpgsql as $$
declare v_admin text; v_admin_lang text;
begin
  -- Unsent confirmations for a cancelled visit are dropped.
  delete from email_outbox where appointment_id = new.id and status in ('pending','failed');
  if new.starts_at > now() then
    insert into email_outbox (appointment_id, kind, recipient, payload) values (new.id, 'customer_cancelled', new.email, email_payload(new));
    select notification_email, notification_lang into v_admin, v_admin_lang from admin_settings where id = 1;
    if new.cancelled_by = 'customer' and coalesce(v_admin,'') <> '' then
      -- The shop still hears about the booking itself through this notice.
      insert into email_outbox (appointment_id, kind, recipient, payload) values (new.id, 'admin_cancelled', v_admin, email_payload(new) || jsonb_build_object('lang', v_admin_lang));
    end if;
  end if;
  return null;
end $$;
create trigger t_cancelled after update of status on public.appointments for each row
  when (new.status = 'cancelled' and old.status <> 'cancelled') execute function public.on_cancelled();

-- Used only by the email Edge Function.
create or replace function public.claim_emails(p_limit int default 10)
returns setof public.email_outbox language sql as $$
  update email_outbox o set status = 'sending', attempts = o.attempts + 1, locked_at = now()
  where o.id in (
    select id from email_outbox
    where attempts < 5 and (status = 'pending'
       or (status = 'failed' and locked_at < now() - interval '2 minutes')
       or (status = 'sending' and locked_at < now() - interval '5 minutes'))
    order by created_at limit p_limit for update skip locked)
  returning o.*
$$;

-- Starter services: edit or delete them from the dashboard.
insert into public.services (name, description, price, sort_order, i18n) values
  ('Knippen', 'Advies, knippen en stylen.', 22, 1,
   '{"fr":{"name":"Coupe","description":"Conseil, coupe et coiffage."},"ar":{"name":"قص الشعر","description":"استشارة وقص وتصفيف."}}'),
  ('Baard trimmen', 'Vorm, contouren en afwerking.', 15, 2,
   '{"fr":{"name":"Taille de barbe","description":"Mise en forme, contours et finition."},"ar":{"name":"تهذيب اللحية","description":"تشكيل وتحديد وإنهاء."}}'),
  ('Knippen en baard', 'Beide in één bezoek van dertig minuten.', 32, 3,
   '{"fr":{"name":"Coupe et barbe","description":"Les deux en une visite de trente minutes."},"ar":{"name":"شعر ولحية","description":"الاثنان في زيارة واحدة مدتها ثلاثون دقيقة."}}');
commit;
