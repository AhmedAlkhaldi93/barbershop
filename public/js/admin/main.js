import { db, h, $, run, toast, errorText, onLive, t, lang, fmtDay } from '../core.js';
import { LANGS, setLang } from '../i18n.js';
import { ctx } from './common.js';
import { overview, appointments } from './appointments.js';
import { hours, gallery, services, siteSettings } from './manage.js';

const app = $('#app');
const langPicker = () => h('select', { class: 'lang', 'aria-label': t('Language'), value: lang, onchange: (e) => setLang(e.target.value) },
  Object.entries(LANGS).map(([code, label]) => h('option', { value: code }, label)));
// live: topics that redraw the page by themselves. Form pages are left alone while you type.
const TABS = {
  overview: [t('Overview'), overview, ['availability']],
  appointments: [t('Appointments'), appointments, ['availability']],
  hours: [t('Working hours'), hours, []],
  gallery: [t('Gallery'), gallery, []],
  services: [t('Services'), services, []],
  settings: [t('Settings'), siteSettings, []],
};
const current = () => (TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'overview');
let started = false, drawing = 0;

async function draw() {
  const mine = ++drawing, tab = current();
  try {
    ctx.settings = await run(db.from('site_settings').select('*').eq('id', 1).single());
    const content = await TABS[tab][1]();
    if (mine !== drawing) return;
    const focused = document.activeElement?.dataset?.keep, caret = document.activeElement?.selectionStart;
    $('#view').replaceChildren(...[content].flat());
    if (focused) { const el = $(`[data-keep="${focused}"]`); el?.focus(); if (caret != null) el?.setSelectionRange(caret, caret); }
    for (const a of document.querySelectorAll('.side a[href^="#"]')) a.toggleAttribute('aria-current', a.hash === `#${tab}`);
  } catch (e) { toast(errorText(e), 'bad'); }
}
ctx.refresh = draw;

async function start(session) {
  if (!session) return login();
  app.replaceChildren(h('div', { class: 'shell' },
    h('nav', { class: 'side' }, h('strong', {}, t('Shop admin')),
      Object.entries(TABS).map(([k, [label]]) => h('a', { href: `#${k}` }, label)),
      h('a', { href: '../index.html', target: '_blank' }, t('View website')), langPicker(),
      h('button', { class: 'out', onclick: async () => { await db.auth.signOut(); location.reload(); } }, t('Sign out'))),
    h('main', { class: 'view', id: 'view' })));
  await draw();
  if (started) return;
  started = true;
  addEventListener('hashchange', draw);
  onLive(['availability'], () => { if (TABS[current()][2].includes('availability') && !document.querySelector('dialog[open]')) draw(); });
  announceBookings();
}

/** A short notice when a new booking arrives. */
function announceBookings() {
  let since = new Date().toISOString();
  onLive(['availability'], async () => {
    const rows = await run(db.from('appointments').select('*').gt('created_at', since).order('created_at')).catch(() => []);
    for (const a of rows) {
      if (a.created_at <= since) continue;
      since = a.created_at;
      toast(t('New booking: {name}, {day} at {time}', { name: a.full_name, day: fmtDay(a.appt_date), time: a.start_time.slice(0, 5) }));
    }
  });
}

function login() {
  const form = h('form', { class: 'login', onsubmit: async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const { data, error } = await db.auth.signInWithPassword({ email: f.email, password: f.password });
    if (error) return toast(errorText(error), 'bad');
    start(data.session).catch((err) => toast(errorText(err), 'bad'));
  } },
    h('h1', {}, t('Shop admin')),
    h('label', {}, t('Email'), h('input', { name: 'email', type: 'email', required: true, autocomplete: 'username' })),
    h('label', {}, t('Password'), h('input', { name: 'password', type: 'password', required: true, autocomplete: 'current-password' })),
    h('button', { class: 'btn gold' }, t('Sign in')), langPicker());
  app.replaceChildren(form);
}

db.auth.getSession().then(({ data }) => start(data.session)).catch((e) => toast(errorText(e), 'bad'));
