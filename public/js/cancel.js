import { db, h, $, run, fmtDay, t, tr, errorText, sendQueuedEmails } from './core.js';
import { initSite } from './site.js';

// The token sits after "#", so it is never written to web server logs.
const token = new URLSearchParams(location.hash.slice(1)).get('token');
const box = () => $('#cancel');
const show = (title, ...rest) => box().replaceChildren(h('h1', {}, title), ...rest);

async function load() {
  const b = token ? await run(db.rpc('get_booking_by_token', { p_token: token })) : null;
  if (!b) return show(t('Link not valid'), h('p', {}, t('Open the cancellation link from your confirmation email again.')));
  const details = h('p', {}, t('{service}, {day} at {time}, for {name}.', { service: tr({ name: b.service, i18n: b.service_i18n }, 'name'), day: fmtDay(b.date), time: b.time, name: b.name }));
  if (b.status === 'cancelled') return show(t('Appointment cancelled'), details, h('a', { class: 'btn gold', href: 'book.html' }, t('Book a new time')));
  if (!b.can_cancel) return show(t('Cannot be cancelled online'), details, h('p', {}, t('Call the shop if you need help.')));
  const button = h('button', { class: 'btn gold', id: 'do-cancel', onclick: async () => {
    button.disabled = true;
    try { await run(db.rpc('cancel_booking', { p_token: token })); sendQueuedEmails(); await load(); }
    catch (e) { show(t('Not cancelled'), h('p', {}, errorText(e))); }
  } }, t('Cancel appointment'));
  show(t('Cancel your appointment?'), details, h('p', {}, t('The time becomes free for someone else straight away.')),
    h('div', { class: 'actions' }, button, h('a', { class: 'btn ghost', href: 'index.html' }, t('Keep it'))));
}
try { if (await initSite()) await load(); } catch (e) { show(t('Something went wrong'), h('p', {}, errorText(e))); }
