import { db, h, run, hm, todayIn, fmtDay, monthGrid, monthBounds, shiftMonth, t, tr, sendQueuedEmails } from '../core.js';
import { ctx, badge, appointmentDialog, act, STATUS } from './common.js';

const today = () => todayIn(ctx.settings.timezone);
const view = { mode: 'list', when: 'upcoming', status: '', date: '', search: '', limit: 100, month: null, day: null, picked: null };

/** One line per 30-minute slot, coloured from what is really in the database. */
async function daySchedule(day) {
  const [slots, appts] = await Promise.all([
    run(db.rpc('get_day_slots', { p_date: day })),
    run(db.from('appointments').select('*').eq('appt_date', day).order('start_time')),
  ]);
  const times = [...new Set([...slots.map((s) => hm(s.slot)), ...appts.map((a) => hm(a.start_time))])].sort();
  const pick = (a) => () => { view.picked = a.id; appointmentDialog(a); ctx.refresh(); };
  const apptRow = (a) => h('button', { class: `row ${a.status === 'cancelled' ? 'cancelled' : 'booked'}${view.picked === a.id ? ' selected' : ''}`, onclick: pick(a) },
    h('b', {}, hm(a.start_time)), h('span', {}, `${a.full_name}, ${tr({ name: a.service_name, i18n: a.service_i18n }, 'name')}`), h('em', {}, STATUS[a.status]));
  if (!times.length) return h('div', { class: 'schedule' }, h('div', { class: 'row closed' }, t('Closed or blocked all day')));
  return h('div', { class: 'schedule' }, times.flatMap((time) => {
    const here = appts.filter((a) => hm(a.start_time) === time);
    const live = here.some((a) => a.status !== 'cancelled');
    const slot = slots.find((s) => hm(s.slot) === time);
    const empty = !live && slot && {
      available: ['available', t('Available')], past: ['past', t('Passed')],
      break: ['closed', t('Break')], blocked: ['closed', t('Blocked')],
    }[slot.status];
    return [...here.map(apptRow), empty && h('div', { class: `row ${empty[0]}` }, h('b', {}, time), h('span', {}, empty[1]))];
  }));
}

export async function overview() {
  const now = today();
  const [first, last] = monthBounds(now.slice(0, 7));
  const count = () => db.from('appointments').select('id', { count: 'exact', head: true });
  const [todayN, upcoming, month, cancelled, slots, failed, schedule] = await Promise.all([
    run(count().eq('appt_date', now).neq('status', 'cancelled')),
    run(count().eq('status', 'confirmed').gt('starts_at', new Date().toISOString())),
    run(count().gte('appt_date', first).lte('appt_date', last).neq('status', 'cancelled')),
    run(count().gte('appt_date', first).lte('appt_date', last).eq('status', 'cancelled')),
    run(db.rpc('get_day_slots', { p_date: now })),
    run(db.from('email_outbox').select('id,kind,recipient,last_error').neq('status', 'sent').gt('attempts', 0).limit(20)),
    daySchedule(now),
  ]);
  const stat = (label, n) => h('div', { class: 'stat' }, h('b', {}, String(n)), t(label));
  return [h('h1', {}, t('Overview')),
    failed.some((f) => f.last_error) && h('div', { class: 'warn' },
      h('strong', {}, t('Some emails were not delivered.')), ' ', failed.find((f) => f.last_error).last_error, ' ',
      h('button', { class: 'btn small ghost', onclick: () => act(sendQueuedEmails, 'Retry requested') }, t('Retry now'))),
    h('div', { class: 'stats' }, stat('Appointments today', todayN), stat('Upcoming appointments', upcoming),
      stat('Bookings this month', month), stat('Cancelled this month', cancelled),
      stat('Free slots today', slots.filter((s) => s.status === 'available').length)),
    h('h2', {}, t('Today, {day}', { day: fmtDay(now) })), schedule].filter(Boolean);
}

async function listView() {
  let q = db.from('appointments').select('*');
  if (view.date) q = q.eq('appt_date', view.date);
  else if (view.when === 'upcoming') q = q.gte('appt_date', today());
  else if (view.when === 'past') q = q.lt('appt_date', today());
  if (view.status) q = q.eq('status', view.status);
  const term = view.search.replace(/[,()"\\%*]/g, '').trim();
  if (term) {
    const digits = term.replace(/\D/g, '');
    q = q.or([`full_name.ilike.%${term}%`, /^[+\d ./-]+$/.test(term) && digits && `phone_digits.ilike.%${digits}%`].filter(Boolean).join(','));
  }
  const asc = view.when === 'upcoming';
  const rows = await run(q.order('appt_date', { ascending: asc }).order('start_time', { ascending: asc }).limit(view.limit));
  const change = (key) => (e) => { view[key] = e.target.value; ctx.refresh(); };
  let typing;
  return [
    h('div', { class: 'filters' },
      h('input', { type: 'search', placeholder: t('Search name or phone'), 'aria-label': t('Search name or phone'), value: view.search, 'data-keep': 'search',
        oninput: (e) => { view.search = e.target.value; clearTimeout(typing); typing = setTimeout(ctx.refresh, 350); } }),
      h('select', { 'aria-label': t('Period'), value: view.when, onchange: change('when') },
        [['upcoming', t('Today and upcoming')], ['past', t('Past')], ['all', t('All dates')]].map(([v, l]) => h('option', { value: v }, l))),
      h('input', { type: 'date', 'aria-label': t('Exact date'), value: view.date, onchange: change('date') }),
      h('select', { 'aria-label': t('Status'), value: view.status, onchange: change('status') },
        h('option', { value: '' }, t('Any status')), Object.entries(STATUS).map(([v, l]) => h('option', { value: v }, l)))),
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, [t('Date'), t('Time'), t('Customer'), t('Phone'), t('Email'), t('Service'), t('Status'), t('Notes'), ''].map((c) => h('th', {}, c && t(c))))),
      h('tbody', {}, rows.length ? rows.map((a) => h('tr', {},
        h('td', {}, fmtDay(a.appt_date, { day: 'numeric', month: 'short', year: 'numeric' })), h('td', {}, hm(a.start_time)),
        h('td', {}, a.full_name), h('td', { dir: 'ltr' }, a.phone), h('td', {}, a.email), h('td', {}, tr({ name: a.service_name, i18n: a.service_i18n }, 'name')),
        h('td', {}, badge(a.status)), h('td', { class: 'notes' }, a.notes),
        h('td', {}, h('button', { class: 'btn small ghost', onclick: () => appointmentDialog(a) }, t('View')))))
        : h('tr', {}, h('td', { colspan: '9' }, t('No appointments match these filters.')))))),
    rows.length === view.limit && h('div', { class: 'actions' },
      h('button', { class: 'btn ghost', onclick: () => { view.limit += 100; ctx.refresh(); } }, t('Show more'))),
  ];
}

async function calendarView() {
  view.day ||= today();
  view.month ||= view.day.slice(0, 7);
  const [first, last] = monthBounds(view.month);
  const [appts, hours, blocks, schedule] = await Promise.all([
    run(db.from('appointments').select('appt_date').neq('status', 'cancelled').gte('appt_date', first).lte('appt_date', last).limit(1000)),
    run(db.from('working_hours').select('*')),
    run(db.from('blocked_periods').select('*').is('start_time', null).gte('block_date', first).lte('block_date', last)),
    daySchedule(view.day),
  ]);
  const grid = monthGrid(view.month, {
    onShift: (n) => { view.month = shiftMonth(view.month, n); view.day = `${view.month}-01`; ctx.refresh(); },
    cell: (day) => {
      const n = appts.filter((a) => a.appt_date === day).length;
      const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
      const shut = blocks.some((b) => b.block_date === day) || !hours.find((x) => x.weekday === weekday)?.is_open;
      return h('button', { class: `day ${n ? 'has' : shut ? 'shut' : day < today() ? 'gone' : ''}${day === view.day ? ' picked' : ''}`, 'data-day': day,
        onclick: () => { view.day = day; ctx.refresh(); } },
        h('span', {}, String(Number(day.slice(8)))), h('small', {}, n ? t('{n} booked', { n }) : shut ? t('Closed') : ''));
    },
  });
  return h('div', { class: 'admin-cal' }, h('div', { class: 'panel' }, grid), h('div', {}, h('h3', {}, fmtDay(view.day)), schedule));
}

export async function appointments() {
  const mode = (m, label) => h('button', { class: 'btn small ghost', 'aria-pressed': String(view.mode === m),
    onclick: () => { view.mode = m; ctx.refresh(); } }, label);
  const body = view.mode === 'list' ? await listView() : await calendarView();
  return [h('h1', {}, t('Appointments')), h('div', { class: 'filters' }, mode('list', t('List')), mode('calendar', t('Calendar'))), ...[body].flat()].filter(Boolean);
}
