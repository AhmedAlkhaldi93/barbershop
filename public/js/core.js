import { db, watch } from './client.js';
import { t, lang, locale, tr, applyPage } from './i18n.js';

applyPage();
export { t, lang, tr };
export { db };

/** Build DOM safely: user text only ever becomes text nodes. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  if (tag === 'select' && props?.value !== undefined) el.value = props.value;
  return el;
}
export const $ = (sel, root = document) => root.querySelector(sel);

export async function run(query) {
  const { data, error, count } = await query;
  if (error) throw error;
  return count !== null && count !== undefined && data === null ? count : data;
}

const MESSAGES = {
  SLOT_TAKEN: 'Someone just booked that time. Choose another one.',
  SLOT_UNAVAILABLE: 'That time is no longer available. Choose another one.',
  SERVICE_UNAVAILABLE: 'That service is no longer offered. Choose another one.',
  INVALID_NAME: 'Enter your full name (2 to 80 characters, no links).',
  INVALID_EMAIL: 'Enter a valid email address.',
  INVALID_PHONE: 'Enter a valid phone number, for example +32 470 12 34 56.',
  NOTES_TOO_LONG: 'Keep notes under 500 characters.',
  TOO_MANY_BOOKINGS: 'You already have 3 upcoming appointments. Cancel one or call the shop.',
  NOT_FOUND: 'This cancellation link is not valid.',
  ALREADY_CANCELLED: 'This appointment is already cancelled.',
  TOO_LATE: 'This appointment can no longer be cancelled online. Call the shop.',
  BAD_LOGIN: 'Email or password is incorrect.',
  TOO_MANY_ATTEMPTS: 'Too many attempts. Wait 15 minutes and try again.',
  NOT_SIGNED_IN: 'Your session has ended. Sign in again.',
  SERVER_ERROR: 'The server cannot be reached. Try again in a moment.',
  INVALID_TIMEZONE: 'That time zone is not recognised. Use a name like Europe/Brussels.',
  no_overlap: 'Another appointment already holds that time.',
};
export function errorText(err) {
  const msg = String(err?.message || err);
  const key = Object.keys(MESSAGES).find((k) => msg.includes(k));
  return key ? t(MESSAGES[key]) : t(MESSAGES[msg] ? msg : t('Something went wrong: {msg}'), { msg: t(msg) });
}

export function toast(message, kind = 'ok') {
  let box = $('#toasts');
  if (!box) document.body.append((box = h('div', { id: 'toasts', 'aria-live': 'polite' })));
  const t = h('div', { class: `toast ${kind}` }, message);
  box.append(t);
  setTimeout(() => t.remove(), 6000);
}

/* ── Dates. A "day" is always a plain YYYY-MM-DD string in the shop's time zone. ── */
export const todayIn = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'Europe/Brussels' }).format(new Date());
const utc = (day) => new Date(`${day}T12:00:00Z`);
export const addDays = (day, n) => new Date(utc(day).getTime() + n * 864e5).toISOString().slice(0, 10);
export const fmtDay = (day, opts = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(utc(day));
export const hm = (t) => String(t || '').slice(0, 5);
export const money = (n, cur = 'EUR') => {
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency: cur, maximumFractionDigits: Number(n) % 1 ? 2 : 0 }).format(n); }
  catch { return `${n} ${cur}`; }
};
export const monthBounds = (month) => {
  const [y, m] = month.split('-').map(Number);
  return [`${month}-01`, new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
};
export const shiftMonth = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/** Month grid, Monday first. `cell(day)` returns the element for one day. */
export function monthGrid(month, { onShift, canPrev = true, canNext = true, cell }) {
  const [first, last] = monthBounds(month);
  const pad = (utc(first).getUTCDay() + 6) % 7;
  const days = [];
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(cell(d));
  return h('div', { class: 'cal' },
    h('div', { class: 'cal-head' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('Previous month'), disabled: !canPrev, onclick: () => onShift(-1) }, '‹'),
      h('strong', {}, fmtDay(first, { month: 'long', year: 'numeric' })),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('Next month'), disabled: !canNext, onclick: () => onShift(1) }, '›')),
    h('div', { class: 'cal-grid' },
      Array.from({ length: 7 }, (_, i) => h('span', { class: 'cal-dow' }, fmtDay(addDays('2024-01-01', i), { weekday: lang === 'ar' ? 'narrow' : 'short' }))),
      Array.from({ length: pad }, () => h('span')),
      days));
}

/**
 * Live updates. Calls `refresh` when one of `topics` changes, when the tab becomes visible,
 * and once a minute (so passed times drop off).
 */
export function onLive(topics, refresh) {
  let timer;
  const later = () => { clearTimeout(timer); timer = setTimeout(refresh, 150); };
  watch((row) => { if (topics.includes(row.topic)) later(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) later(); });
  setInterval(() => { if (!document.hidden) later(); }, 60000);
}

/** The server sends booking emails itself; this retries failed ones (administrator only). */
export const sendQueuedEmails = () => db.sendEmails();

export const safeUrl = (u) => (/^(https?:\/\/|\/api\?action=media&)/i.test(u || '') ? u : null);

export function lightbox(items, start) {
  let i = start;
  const img = h('img', { alt: '' });
  const cap = h('figcaption');
  const show = () => {
    const it = items[i];
    img.src = it.image_url; img.alt = tr(it, 'title') || t('Haircut');
    cap.replaceChildren(h('strong', {}, tr(it, 'title')), h('span', {}, tr(it, 'description')));
  };
  const step = (n) => { i = (i + n + items.length) % items.length; show(); };
  const dlg = h('dialog', { class: 'lightbox' },
    h('button', { class: 'lb-close', 'aria-label': t('Close'), onclick: () => dlg.close() }, '×'),
    h('button', { class: 'lb-prev', 'aria-label': t('Previous photo'), onclick: () => step(-1) }, '‹'),
    h('figure', {}, img, cap),
    h('button', { class: 'lb-next', 'aria-label': t('Next photo'), onclick: () => step(1) }, '›'));
  dlg.addEventListener('keydown', (e) => { const dir = lang === 'ar' ? -1 : 1; if (e.key === 'ArrowLeft') step(-dir); if (e.key === 'ArrowRight') step(dir); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); show(); dlg.showModal();
}
