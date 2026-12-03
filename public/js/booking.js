import { db, h, $, run, onLive, money, t, tr, lang, todayIn, addDays, fmtDay, hm, monthGrid, monthBounds, shiftMonth,
  errorText, toast, sendQueuedEmails } from './core.js';
import { initSite, settings } from './site.js';

const params = new URLSearchParams(location.search);
const state = { service: params.get('service'), date: params.get('date'), time: params.get('time'), month: null,
  services: [], calendar: {}, slots: [] };
let seq = 0; // ignore answers that arrive after a newer request

const chosen = () => state.services.find((s) => s.id === state.service);

async function loadServices() {
  state.services = await run(db.from('services').select('*').eq('is_active', true).order('sort_order').order('name'));
  if (!chosen()) state.service = null;
  drawServices(); drawSummary();
}

async function loadAvailability() {
  const mine = ++seq;
  const [from, to] = monthBounds(state.month);
  const [cal, slots] = await Promise.all([
    run(db.rpc('get_calendar', { p_from: from, p_to: to })),
    state.date ? run(db.rpc('get_day_slots', { p_date: state.date })) : [],
  ]);
  if (mine !== seq) return;
  state.calendar = Object.fromEntries(cal.map((d) => [d.day, d]));
  state.slots = slots;
  if (state.time && !slots.some((s) => hm(s.slot) === state.time && s.status === 'available')) {
    state.time = null;
    toast(t('The time you picked was just taken. Choose another one.'), 'bad');
    $('#review')?.close();
  }
  drawCalendar(); drawSlots(); drawSummary();
}

function drawServices() {
  $('#services').replaceChildren(...state.services.map((s) =>
    h('label', { class: 'choice' },
      h('input', { type: 'radio', name: 'service', value: s.id, checked: s.id === state.service,
        onchange: () => { state.service = s.id; drawSummary(); } }),
      h('span', {}, h('strong', {}, tr(s, 'name')), h('small', {}, tr(s, 'description'))),
      h('span', { class: 'price' }, money(s.price, settings.currency)))));
}

function drawCalendar() {
  const today = todayIn(settings.timezone);
  const horizon = addDays(today, settings.max_days_ahead);
  $('#calendar').replaceChildren(monthGrid(state.month, {
    canPrev: state.month > today.slice(0, 7), canNext: state.month < horizon.slice(0, 7),
    onShift: (n) => { state.month = shiftMonth(state.month, n); loadAvailability().catch(fail); },
    cell: (day) => {
      const info = state.calendar[day] || { state: 'past', free: 0 };
      const open = info.state === 'open';
      const note = info.state === 'full' ? t('Full') : info.state === 'closed' ? t('Closed') : '';
      return h('button', { type: 'button', class: `day ${info.state}${day === state.date ? ' selected' : ''}`, disabled: !open,
        'data-day': day, 'aria-pressed': String(day === state.date),
        'aria-label': t(open ? t('{day}, {n} free times') : t('{day}, unavailable'), { day: fmtDay(day), n: info.free }),
        onclick: () => { state.date = day; state.time = null; loadAvailability().catch(fail); } },
        h('span', {}, String(Number(day.slice(8)))), note && h('small', {}, note));
    },
  }));
}

function drawSlots() {
  const box = $('#slots');
  if (!state.date) { box.replaceChildren(h('p', { class: 'empty' }, t('Pick a day to see its times.'))); return; }
  if (!state.slots.length) { box.replaceChildren(h('p', { class: 'empty' }, t('The shop is closed that day. Pick another one.'))); return; }
  box.replaceChildren(h('p', {}, fmtDay(state.date)), h('div', { class: 'slot-grid' }, state.slots.map((s) => {
    const time = hm(s.slot);
    const selected = time === state.time;
    const free = s.status === 'available';
    const label = selected ? t('Selected') : free ? t('Available') : s.status === 'booked' ? t('BOOKED') : t('UNAVAILABLE');
    return h('button', { type: 'button', class: `slot ${selected ? 'selected' : free ? 'free' : s.status === 'booked' ? 'booked' : 'off'}`,
      disabled: !free, 'data-time': time, 'aria-pressed': String(selected),
      onclick: () => { state.time = time; drawSlots(); drawSummary(); } },
      h('strong', {}, time), h('small', {}, label));
  })));
}

function summaryRows(extra = []) {
  const s = chosen();
  return h('dl', {}, [[t('Service'), s && tr(s, 'name')], [t('Price'), s && money(s.price, settings.currency)],
    [t('Date'), state.date && fmtDay(state.date)], [t('Time'), state.time && t('{time} (30 minutes)', { time: state.time })], ...extra]
    .flatMap(([k, v]) => [h('dt', {}, t(k)), h('dd', { class: v ? '' : 'missing' }, v || t('Not chosen yet'))]));
}
function drawSummary() { $('#summary').replaceChildren(h('h2', {}, t('Your appointment')), summaryRows()); }

function review(event) {
  event.preventDefault();
  if (!chosen()) return toast(t('Choose a service first.'), 'bad');
  if (!state.date || !state.time) return toast(t('Choose a date and a time first.'), 'bad');
  const f = Object.fromEntries(new FormData(event.target));
  const confirm = h('button', { class: 'btn gold', id: 'confirm', onclick: () => submit(f, dlg, confirm, event.target) }, t('Confirm appointment'));
  const dlg = h('dialog', { id: 'review', class: 'sheet' },
    h('h2', {}, t('Check your booking')),
    summaryRows([[t('Name'), f.name], [t('Email'), f.email], [t('Phone'), f.phone], [t('Notes'), f.notes || t('None')]]),
    h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: () => dlg.close() }, t('Change details')), confirm));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal();
}

async function submit(f, dlg, button, form) {
  if (f.website) return; // hidden field: only bots fill it
  button.disabled = true; button.textContent = t('Booking…');
  const picked = { date: state.date, time: state.time, email: f.email };
  state.time = null; // so our own booking is not reported as "taken by someone else"
  try {
    await run(db.rpc('create_booking', { p_service_id: state.service, p_date: picked.date, p_time: picked.time,
      p_name: f.name, p_email: f.email, p_phone: f.phone, p_notes: f.notes, p_lang: lang }));
    sendQueuedEmails();
    dlg.close(); form.reset();
    const done = $('#done');
    done.hidden = false;
    done.replaceChildren(h('h2', {}, t('Appointment booked')),
      h('p', {}, t('{day} at {time}. A confirmation with your cancellation link is on its way to {email}.', { day: fmtDay(picked.date), time: picked.time, email: picked.email })),
      h('button', { class: 'btn ghost', onclick: () => { done.hidden = true; } }, t('Book another')));
    done.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) {
    state.time = picked.time;
    dlg.close(); toast(errorText(e), 'bad');
    if (/SLOT_/.test(e.message)) state.time = null;
  }
  await loadAvailability().catch(fail);
}

const fail = (e) => toast(errorText(e), 'bad');

try {
  if (await initSite()) {
    const today = todayIn(settings.timezone);
    if (state.date && (!/^\d{4}-\d\d-\d\d$/.test(state.date) || state.date < today)) state.date = state.time = null;
    state.month = (state.date || today).slice(0, 7);
    $('#details').addEventListener('submit', review);
    await loadServices();
    await loadAvailability();
    onLive(['availability'], () => loadAvailability().catch(fail));
    onLive(['services'], () => loadServices().catch(fail));
  }
} catch (e) { fail(e); }
