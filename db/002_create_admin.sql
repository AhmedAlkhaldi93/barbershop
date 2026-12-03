-- Replace the email and password, then run in the Neon SQL Editor.
-- Running it again with the same email changes the password.
insert into public.admin_users (email, password_hash)
values (lower('YOUR@EMAIL'), crypt('CHOOSE-A-STRONG-PASSWORD', gen_salt('bf', 12)))
on conflict (email) do update set password_hash = excluded.password_hash;
delete from public.sessions;
