// The whole server API. `query(text, params)` returns an array of rows.
import { createHash, randomBytes } from 'node:crypto';
import { processQueue } from './email.js';

const SESSION_DAYS = 7;
const sha = (s) => createHash('sha256').update(s).digest('hex');

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/* ── What may be read or changed. Anything not listed is refused. ── */
const SETTINGS = ['shop_name', 'i18n', 'tagline', 'about', 'logo_url', 'hero_image_url', 'phone', 'email', 'address',
  'instagram_url', 'facebook_url', 'tiktok_url', 'map_query', 'timezone', 'currency', 'max_days_ahead'];
const SERVICE = ['name', 'i18n', 'description', 'price', 'image_url', 'image_path', 'is_active', 'sort_order'];
const PHOTO = ['title', 'i18n', 'description', 'image_url', 'image_path', 'sort_order'];
const TABLES = {
  site_settings: { public: true, cols: ['id', ...SETTINGS], update: SETTINGS },
  admin_settings: { cols: ['id', 'notification_email', 'notification_lang'], update: ['notification_email', 'notification_lang'] },
  services: { public: true, cols: ['id', 'created_at', ...SERVICE], insert: SERVICE, update: SERVICE, delete: true },
  gallery_images: { public: true, cols: ['id', 'created_at', ...PHOTO], insert: PHOTO, update: PHOTO, delete: true },
  live_signals: { public: true, cols: ['topic', 'version', 'updated_at'] },
  working_hours: { cols: ['weekday', 'is_open', 'open_time', 'close_time'], upsert: 'weekday', update: ['is_open', 'open_time', 'close_time'] },
  break_periods: { cols: ['id', 'weekday', 'start_time', 'end_time'], insert: ['weekday', 'start_time', 'end_time'], delete: true },
  blocked_periods: { cols: ['id', 'block_date', 'start_time', 'end_time', 'reason'], insert: ['block_date', 'start_time', 'end_time', 'reason'], delete: true },
  appointments: {
    cols: ['id', 'service_name', 'service_i18n', 'service_price', 'appt_date', 'start_time', 'starts_at', 'status', 'full_name', 'email', 'phone', 'phone_digits', 'notes', 'lang', 'cancelled_by', 'created_at'],
    update: ['status'], delete: true,
  },
  email_outbox: { cols: ['id', 'kind', 'recipient', 'status', 'attempts', 'last_error', 'created_at'] },
};
const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };

const RPC = {
  get_day_slots: { args: ['p_date'], set: true },
  get_calendar: { args: ['p_from', 'p_to'], set: true },
  create_booking: { args: ['p_service_id', 'p_date', 'p_time', 'p_name', 'p_email', 'p_phone', 'p_notes', 'p_lang'], mail: true },
  get_booking_by_token: { args: ['p_token'] },
  cancel_booking: { args: ['p_token'], mail: true },
};

const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const value = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v ?? null);

async function rpc(query, name, args = {}) {
  if (!own(RPC, name)) throw new HttpError(404, 'NOT_FOUND');
  const def = RPC[name];
  const names = def.args.filter((a) => args[a] !== undefined);
  const call = `${name}(${names.map((a, i) => `${a} => $${i + 1}`).join(', ')})`;
  const sql = def.set ? `select coalesce(json_agg(x), '[]') as j from ${call} x` : `select to_json(${call}) as j`;
  const rows = await query(sql, names.map((a) => value(args[a])));
  return rows[0].j;
}

/** Turns one {table, op, filters, ...} request into parameterised SQL. */
async function table(query, q, user) {
  if (!own(TABLES, q.table)) throw new HttpError(404, 'NOT_FOUND');
  const def = TABLES[q.table];
  const op = q.op || 'select';
  if (!user && !(op === 'select' && def.public)) throw new HttpError(401, 'NOT_SIGNED_IN');

  const params = [];
  const p = (v) => `$${params.push(value(v))}`;
  const col = (c) => { if (!def.cols.includes(c)) throw new HttpError(400, 'BAD_COLUMN'); return c; };

  const where = (q.filters || []).map(([f, c, v]) => {
    if (f === 'is' && v === null) return `${col(c)} is null`;
    if (!own(OPS, f)) throw new HttpError(400, 'BAD_FILTER');
    return `${col(c)} ${OPS[f]} ${p(v)}`;
  });
  if (q.or) {
    where.push(`(${String(q.or).split(',').map((part) => {
      const [c, kind, ...rest] = part.split('.');
      if (kind !== 'ilike') throw new HttpError(400, 'BAD_FILTER');
      return `${col(c)} ilike ${p(rest.join('.'))}`;
    }).join(' or ')})`);
  }
  // Visitors never see switched-off services.
  if (!user && q.table === 'services') where.push('is_active');
  const filtered = where.length ? ` where ${where.join(' and ')}` : '';

  if (op === 'select') {
    if (q.head) return { data: null, count: (await query(`select count(*)::int as n from ${q.table}${filtered}`, params))[0].n };
    const order = (q.order || []).map(([c, asc]) => `${col(c)}${asc ? '' : ' desc'}`);
    const limit = Math.min(Math.max(Number(q.limit) || 1000, 1), 2000);
    const rows = await query(`select coalesce(json_agg(x), '[]') as j from (select ${def.cols.join(', ')} from ${q.table}${filtered}${order.length ? ` order by ${order.join(', ')}` : ''} limit ${Math.trunc(limit)}) x`, params);
    return { data: q.single ? rows[0].j[0] ?? null : rows[0].j };
  }

  const writable = (row, allowed) => Object.keys(row).filter((k) => {
    if (allowed.includes(k)) return true;
    throw new HttpError(400, 'BAD_COLUMN');
  });
  if (op === 'update' || op === 'delete') {
    if (!def[op] || !where.length) throw new HttpError(403, 'NOT_ALLOWED'); // never change a whole table at once
    if (op === 'delete') await query(`delete from ${q.table}${filtered}`, params);
    else {
      const keys = writable(q.values || {}, def.update);
      if (!keys.length) throw new HttpError(400, 'BAD_REQUEST');
      await query(`update ${q.table} set ${keys.map((k) => `${k} = ${p(q.values[k])}`).join(', ')}${filtered}`, params);
    }
    return { data: null };
  }
  if (op === 'insert' || op === 'upsert') {
    if (op === 'insert' ? !def.insert : !def.upsert) throw new HttpError(403, 'NOT_ALLOWED');
    const rows = [].concat(q.values);
    const allowed = op === 'upsert' ? [def.upsert, ...def.update] : def.insert;
    const keys = writable(rows[0] || {}, allowed);
    const tuples = rows.map((r) => `(${keys.map((k) => p(r[k])).join(', ')})`);
    const conflict = op === 'upsert' ? ` on conflict (${def.upsert}) do update set ${keys.filter((k) => k !== def.upsert).map((k) => `${k} = excluded.${k}`).join(', ')}` : '';
    await query(`insert into ${q.table} (${keys.join(', ')}) values ${tuples.join(', ')}${conflict}`, params);
    return { data: null };
  }
  throw new HttpError(400, 'BAD_REQUEST');
}

/* ── Administrator sessions ── */
const cookies = (req) => Object.fromEntries(String(req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((c) => c.length === 2));

async function currentUser(query, req) {
  const token = cookies(req).session;
  if (!token) return null;
  const rows = await query('select user_id as id from sessions where token_hash = $1 and expires_at > now()', [sha(token)]);
  return rows[0] || null;
}
const cookie = (req, token, maxAge) => {
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(req.headers.host || '');
  return `session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${local ? '' : '; Secure'}`;
};

async function login(query, req, res, body) {
  const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
  const password = String(body.password || '').slice(0, 200);
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  await query(`delete from login_attempts where at < now() - interval '15 minutes'`);
  const [{ n }] = await query('select count(*)::int as n from login_attempts where email = $1 or ip = $2', [email, ip]);
  if (n >= 10) throw new HttpError(429, 'TOO_MANY_ATTEMPTS');
  const [user] = await query('select id from admin_users where email = $1 and password_hash = crypt($2, password_hash)', [email, password]);
  if (!user) {
    await query('insert into login_attempts (email, ip) values ($1, $2)', [email, ip]);
    throw new HttpError(401, 'BAD_LOGIN');
  }
  const token = randomBytes(32).toString('hex');
  await query('delete from sessions where expires_at < now()');
  await query(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [sha(token), user.id]);
  res.setHeader('Set-Cookie', cookie(req, token, SESSION_DAYS * 86400));
  return { user: { id: user.id } };
}

/* ── HTTP ── */
async function readJson(req) {
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) throw new HttpError(415, 'BAD_REQUEST');
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body; // parsed by Vercel
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 4_500_000) throw new HttpError(413, 'TOO_LARGE');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString() || '{}');
}

const send = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

const KNOWN = /SLOT_TAKEN|SLOT_UNAVAILABLE|SERVICE_UNAVAILABLE|INVALID_NAME|INVALID_EMAIL|INVALID_PHONE|NOTES_TOO_LONG|TOO_MANY_BOOKINGS|NOT_FOUND|ALREADY_CANCELLED|TOO_LATE|INVALID_TIMEZONE|INVALID_RANGE|no_overlap/;

export function createHandler(query, { env = process.env, mail = processQueue } = {}) {
  const deliver = () => mail(query, env).catch((e) => console.error('email', e)); // never undoes a booking

  return async function handler(req, res) {
    try {
      const url = new URL(req.url, 'http://local');
      const action = url.searchParams.get('action');

      if (req.method === 'GET' && action === 'media') {
        const id = url.searchParams.get('id') || '';
        if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(404, 'NOT_FOUND');
        const [file] = await query(`select mime, encode(data, 'base64') as b64 from media where id = $1`, [id]);
        if (!file) throw new HttpError(404, 'NOT_FOUND');
        res.setHeader('Content-Type', file.mime);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
        return res.end(Buffer.from(file.b64, 'base64'));
      }
      if (req.method === 'GET' && action === 'cron') {
        if (!env.CRON_SECRET || req.headers.authorization !== `Bearer ${env.CRON_SECRET}`) throw new HttpError(401, 'NOT_ALLOWED');
        return send(res, 200, await mail(query, env));
      }
      if (req.method !== 'POST') throw new HttpError(405, 'BAD_REQUEST');

      // Requests coming from another website are refused.
      const origin = req.headers.origin;
      if (origin && new URL(origin).host !== req.headers.host) throw new HttpError(403, 'NOT_ALLOWED');
      const body = await readJson(req);

      if (action === 'rpc') {
        const data = await rpc(query, body.name, body.args);
        if (RPC[body.name].mail) await deliver();
        return send(res, 200, { data });
      }
      if (action === 'login') return send(res, 200, await login(query, req, res, body));

      const user = await currentUser(query, req);
      if (action === 'table') {
        const result = await table(query, body, user);
        if (body.table === 'appointments' && body.op === 'update') await deliver();
        return send(res, 200, result);
      }
      if (action === 'session') return send(res, 200, { user: user ? { id: user.id } : null });
      if (action === 'logout') {
        const token = cookies(req).session;
        if (token) await query('delete from sessions where token_hash = $1', [sha(token)]);
        res.setHeader('Set-Cookie', cookie(req, '', 0));
        return send(res, 200, {});
      }

      if (!user) throw new HttpError(401, 'NOT_SIGNED_IN');
      if (action === 'send_emails') return send(res, 200, await mail(query, env));
      if (action === 'upload') {
        const b64 = String(body.data || '');
        const head = Buffer.from(b64.slice(0, 24), 'base64');
        const mime = head[0] === 0xff && head[1] === 0xd8 ? 'image/jpeg'
          : head.subarray(1, 4).toString() === 'PNG' ? 'image/png'
          : head.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : null;
        if (!mime || b64.length > 4_000_000) throw new HttpError(400, 'BAD_IMAGE');
        const [row] = await query(`insert into media (mime, data) values ($1, decode($2, 'base64')) returning id`, [mime, b64]);
        return send(res, 200, { id: row.id, url: `/api?action=media&id=${row.id}` });
      }
      if (action === 'remove_media') {
        await query('delete from media where id = $1', [body.id]);
        return send(res, 200, {});
      }
      throw new HttpError(404, 'NOT_FOUND');
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: { message: e.message } });
      const known = String(e.message).match(KNOWN)?.[0];
      if (known) return send(res, 400, { error: { message: known } });
      console.error(e); // details stay in the server log
      return send(res, 500, { error: { message: 'SERVER_ERROR' } });
    }
  };
}
