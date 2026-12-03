import { db, h, run, hm, money, fmtDay, todayIn, toast, t, tr } from '../core.js';
import { ctx, act, modal, uploadImage, removeFile, WEEKDAYS, HALF_HOURS } from './common.js';

const formData = (e) => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
const input = (label, name, value = '', attrs = {}) => h('label', {}, t(label), h('input', { name, value: value ?? '', ...attrs }));

/* French and Arabic versions of shop-written text, stored in row.i18n. */
const translations = (row, fields) => ['fr', 'ar'].flatMap((code) => fields.map(([field, label, long]) =>
  h('label', {}, t(code === 'fr' ? t('{label} (French)') : t('{label} (Arabic)'), { label: t(label) }),
    h(long ? 'textarea' : 'input', { name: `${field}__${code}`, value: row.i18n?.[code]?.[field] || '', dir: code === 'ar' ? 'rtl' : 'ltr' }))));
/** Moves the `field__fr` / `field__ar` form values into an i18n object. */
const splitI18n = (f) => {
  const plain = {}, i18n = { fr: {}, ar: {} };
  for (const [k, v] of Object.entries(f)) {
    const [field, code] = k.split('__');
    if (code) i18n[code][field] = v.trim(); else plain[k] = v;
  }
  return { ...plain, i18n };
};
const langNote = () => h('p', { class: 'hint' }, t('The first fields are Dutch. Empty French or Arabic fields show the Dutch text.'));
const timeSelect = (name, value) => h('select', { name, value: hm(value) }, HALF_HOURS.map((t) => h('option', { value: t }, t)));
const gone = (table, id) => () => confirm(t('Remove this item?')) && act(() => run(db.from(table).delete().eq('id', id)), 'Removed');
const removeBtn = (onclick) => h('button', { type: 'button', class: 'btn small ghost danger', onclick }, t('Remove'));

/* ── Working hours ── */
export async function hours() {
  const now = todayIn(ctx.settings.timezone);
  const [days, breaks, blocks] = await Promise.all([
    run(db.from('working_hours').select('*').order('weekday')),
    run(db.from('break_periods').select('*').order('start_time')),
    run(db.from('blocked_periods').select('*').gte('block_date', now).order('block_date')),
  ]);
  const week = [1, 2, 3, 4, 5, 6, 0].map((n) => days.find((d) => d.weekday === n));

  const saveWeek = (e) => {
    const f = formData(e);
    const rows = week.map((d) => ({ weekday: d.weekday, is_open: f[`on${d.weekday}`] === 'on',
      open_time: f[`from${d.weekday}`], close_time: f[`to${d.weekday}`] }));
    const bad = rows.find((r) => r.open_time >= r.close_time);
    if (bad) return toast(t('{day}: closing time must be after opening time.', { day: WEEKDAYS[bad.weekday] }), 'bad');
    act(() => run(db.from('working_hours').upsert(rows)), 'Working hours saved');
  };
  const addBreak = (e) => {
    const f = formData(e);
    if (f.start >= f.end) return toast(t('A break must end after it starts.'), 'bad');
    act(() => run(db.from('break_periods').insert({ weekday: f.weekday === '' ? null : Number(f.weekday), start_time: f.start, end_time: f.end })), 'Break added');
  };
  const addBlock = async (e) => {
    const f = formData(e);
    const whole = f.whole === 'on';
    if (!whole && f.start >= f.end) return toast(t('A blocked period must end after it starts.'), 'bad');
    let affected = await run(db.from('appointments').select('start_time').eq('appt_date', f.date).eq('status', 'confirmed'));
    if (!whole) affected = affected.filter((a) => hm(a.start_time) >= f.start && hm(a.start_time) < f.end);
    if (affected.length && !confirm(t('{n} appointment(s) already booked in this period stay booked. Block anyway? Cancel them under Appointments if needed.', { n: affected.length }))) return;
    act(() => run(db.from('blocked_periods').insert({ block_date: f.date, start_time: whole ? null : f.start, end_time: whole ? null : f.end, reason: f.reason })), 'Time blocked');
  };

  return [h('h1', {}, t('Working hours')),
    h('p', {}, t('Changes reach the booking calendar immediately. Appointments already booked are never moved or cancelled automatically.')),
    h('form', { class: 'panel', onsubmit: saveWeek, id: 'week' },
      week.map((d) => h('div', { class: 'hours-row' },
        h('label', { class: 'check' }, h('input', { type: 'checkbox', name: `on${d.weekday}`, checked: d.is_open }), WEEKDAYS[d.weekday]),
        timeSelect(`from${d.weekday}`, d.open_time), timeSelect(`to${d.weekday}`, d.close_time))),
      h('button', { class: 'btn gold' }, t('Save hours'))),
    h('h2', {}, t('Breaks')),
    h('div', { class: 'panel' },
      h('ul', { class: 'list' }, breaks.length ? breaks.map((b) => h('li', {},
        t('{day}, {from} to {to}', { day: b.weekday === null ? t('Every day') : WEEKDAYS[b.weekday], from: hm(b.start_time), to: hm(b.end_time) }),
        removeBtn(gone('break_periods', b.id)))) : h('li', {}, t('No breaks set.'))),
      h('form', { class: 'inline', onsubmit: addBreak, id: 'add-break' },
        h('label', {}, t('Day'), h('select', { name: 'weekday' }, h('option', { value: '' }, t('Every day')), WEEKDAYS.map((w, i) => h('option', { value: i }, w)))),
        h('label', {}, t('From'), timeSelect('start', '13:00')), h('label', {}, t('To'), timeSelect('end', '14:00')),
        h('button', { class: 'btn ghost' }, t('Add break')))),
    h('h2', {}, t('Holidays and blocked time')),
    h('div', { class: 'panel' },
      h('ul', { class: 'list' }, blocks.length ? blocks.map((b) => h('li', {},
        t(b.start_time ? t('{day}, {from} to {to}') : t('{day}, whole day'), { day: fmtDay(b.block_date), from: hm(b.start_time), to: hm(b.end_time) }) + (b.reason ? ` (${b.reason})` : ''),
        removeBtn(gone('blocked_periods', b.id)))) : h('li', {}, t('Nothing blocked.'))),
      h('form', { class: 'inline', onsubmit: addBlock, id: 'add-block' },
        input('Date', 'date', '', { type: 'date', required: true, min: now }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'whole', checked: true }), t('Whole day')),
        h('label', {}, t('From (if not whole day)'), timeSelect('start', '10:00')), h('label', {}, t('To'), timeSelect('end', '12:00')),
        input('Reason (private to you)', 'reason'),
        h('button', { class: 'btn ghost' }, t('Block time'))))];
}

/** Swap an item with its neighbour and renumber. */
const move = (table, list, i, step) => () => act(async () => {
  const next = [...list];
  [next[i], next[i + step]] = [next[i + step], next[i]];
  await Promise.all(next.map((x, n) => run(db.from(table).update({ sort_order: n }).eq('id', x.id))));
});
const orderBtns = (table, list, i) => [
  h('button', { class: 'btn small ghost', 'aria-label': t('Move earlier'), disabled: i === 0, onclick: move(table, list, i, -1) }, '↑'),
  h('button', { class: 'btn small ghost', 'aria-label': t('Move later'), disabled: i === list.length - 1, onclick: move(table, list, i, 1) }, '↓')];

/* ── Gallery ── */
export async function gallery() {
  const list = await run(db.from('gallery_images').select('*').order('sort_order').order('created_at'));
  const upload = async (e) => {
    const files = [...e.target.files];
    e.target.disabled = true;
    await act(async () => {
      let order = list.length;
      for (const file of files) {
        const { path, url } = await uploadImage(file);
        await run(db.from('gallery_images').insert({ image_url: url, image_path: path, sort_order: order++,
          title: file.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').slice(0, 80) }));
      }
    }, t('Upload finished'));
  };
  const edit = (g) => {
    const dlg = modal('Edit photo', h('form', { onsubmit: async (e) => {
      const f = splitI18n(formData(e));
      if (await act(() => run(db.from('gallery_images').update(f).eq('id', g.id)), 'Photo saved')) dlg.close();
    } }, input('Title', 'title', g.title, { maxlength: 80 }),
      h('label', {}, t('Description'), h('textarea', { name: 'description', maxlength: 500, value: g.description })),
      translations(g, [['title', t('Title')], ['description', t('Description'), true]]), langNote(),
      h('button', { class: 'btn gold' }, t('Save photo'))));
  };
  return [h('h1', {}, t('Gallery')),
    h('label', { class: 'panel field' }, t('Upload haircut photos (JPG, PNG or WebP)'),
      h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, onchange: upload, id: 'upload' })),
    h('div', { class: 'cards' }, list.map((g, i) => h('div', { class: 'card' },
      h('img', { src: g.image_url, alt: g.title }), h('strong', {}, g.title || t('Untitled')), h('small', {}, g.description),
      h('div', { class: 'actions' }, orderBtns('gallery_images', list, i),
        h('button', { class: 'btn small ghost', onclick: () => edit(g) }, t('Edit')),
        h('button', { class: 'btn small ghost danger', onclick: () => confirm(t('Delete this photo?')) && act(async () => {
          await run(db.from('gallery_images').delete().eq('id', g.id)); await removeFile(g.image_path);
        }, t('Photo deleted')) }, t('Delete'))))))];
}

/* ── Services ── */
export async function services() {
  const list = await run(db.from('services').select('*').order('sort_order').order('name'));
  const edit = (s) => {
    const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    const dlg = modal(s.id ? 'Edit service' : 'New service', h('form', { id: 'service-form', onsubmit: async (e) => {
      const f = splitI18n(formData(e));
      const row = { name: f.name, description: f.description, price: Number(f.price), is_active: f.is_active === 'on', i18n: f.i18n };
      const ok = await act(async () => {
        if (file.files[0]) {
          const up = await uploadImage(file.files[0]);
          row.image_url = up.url; row.image_path = up.path;
        }
        if (s.id) await run(db.from('services').update(row).eq('id', s.id));
        else await run(db.from('services').insert({ ...row, sort_order: list.length }));
        if (file.files[0]) await removeFile(s.image_path);
      }, t('Service saved'));
      if (ok) dlg.close();
    } },
      input('Name', 'name', s.name, { required: true, maxlength: 80 }),
      h('label', {}, t('Description'), h('textarea', { name: 'description', maxlength: 500, value: s.description || '' })),
      input(t('Price ({currency})', { currency: ctx.settings.currency }), 'price', s.price, { type: 'number', min: 0, step: '0.01', required: true }),
      translations(s, [['name', t('Name')], ['description', t('Description'), true]]), langNote(),
      h('label', {}, t('Image (optional)'), file),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'is_active', checked: s.is_active ?? true }), t('Active (visible and bookable)')),
      h('button', { class: 'btn gold' }, t('Save service'))));
  };
  return [h('h1', {}, t('Services')), h('p', {}, t('Every appointment lasts 30 minutes, whatever the service.')),
    h('div', { class: 'actions' }, h('button', { class: 'btn gold', onclick: () => edit({}) }, t('Add service'))), h('p'),
    h('div', { class: 'cards' }, list.map((s, i) => h('div', { class: 'card' },
      s.image_url && h('img', { src: s.image_url, alt: '' }),
      h('strong', {}, `${tr(s, 'name')}, ${money(s.price, ctx.settings.currency)}`), h('small', {}, tr(s, 'description')),
      h('small', {}, s.is_active ? t('Active') : t('Inactive: hidden from the website')),
      h('div', { class: 'actions' }, orderBtns('services', list, i),
        h('button', { class: 'btn small ghost', onclick: () => edit(s) }, t('Edit')),
        h('button', { class: 'btn small ghost', onclick: () => act(() => run(db.from('services').update({ is_active: !s.is_active }).eq('id', s.id))) },
          s.is_active ? t('Deactivate') : t('Activate')),
        h('button', { class: 'btn small ghost danger', onclick: () => confirm(t('Delete {name}? Past appointments keep its name.', { name: s.name })) && act(async () => {
          await run(db.from('services').delete().eq('id', s.id)); await removeFile(s.image_path);
        }, t('Service deleted')) }, t('Delete'))))))];
}

/* ── General settings ── */
export async function siteSettings() {
  const s = ctx.settings;
  const priv = await run(db.from('admin_settings').select('*').eq('id', 1).single());
  const logo = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  const hero = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  const save = (e) => {
    const { notification_email, notification_lang, remove_logo, remove_hero, ...pub } = splitI18n(formData(e));
    pub.max_days_ahead = Number(pub.max_days_ahead);
    act(async () => {
      if (remove_logo) pub.logo_url = null;
      if (remove_hero) pub.hero_image_url = null;
      if (logo.files[0]) pub.logo_url = (await uploadImage(logo.files[0])).url;
      if (hero.files[0]) pub.hero_image_url = (await uploadImage(hero.files[0])).url;
      await run(db.from('site_settings').update(pub).eq('id', 1));
      await run(db.from('admin_settings').update({ notification_email: notification_email.trim(), notification_lang }).eq('id', 1));
    }, t('Settings saved'));
  };
  const image = (label, field, url, remove) => h('div', { class: 'field' }, t(label), url && h('img', { class: 'preview', src: url, alt: '' }), field,
    url && h('label', { class: 'check' }, h('input', { type: 'checkbox', name: remove }), t('Remove current image')));
  return [h('h1', {}, t('Website settings')), h('form', { class: 'panel', onsubmit: save, id: 'settings-form' },
    h('div', { class: 'form-grid' },
      input('Barbershop name', 'shop_name', s.shop_name, { required: true }),
      input('Contact phone', 'phone', s.phone), input('Public email', 'email', s.email, { type: 'email' }),
      input('Admin notification email (private)', 'notification_email', priv.notification_email, { type: 'email' }),
      h('label', {}, t('Language of your notification emails'), h('select', { name: 'notification_lang', value: priv.notification_lang },
        h('option', { value: 'nl' }, 'Nederlands'), h('option', { value: 'fr' }, 'Français'), h('option', { value: 'ar' }, 'العربية'))),
      input('Salon address', 'address', s.address),
      input('Google Maps place (name or coordinates; blank uses the address)', 'map_query', s.map_query),
      input('Instagram link', 'instagram_url', s.instagram_url, { type: 'url' }),
      input('Facebook link', 'facebook_url', s.facebook_url, { type: 'url' }),
      input('TikTok link', 'tiktok_url', s.tiktok_url, { type: 'url' }),
      input('Time zone', 'timezone', s.timezone, { required: true }),
      input('Currency code', 'currency', s.currency, { required: true, pattern: '[A-Z]{3}' }),
      input('How many days ahead can customers book', 'max_days_ahead', s.max_days_ahead, { type: 'number', min: 1, max: 365, required: true }),
      image('Logo', logo, s.logo_url, 'remove_logo'),
      image('Home page background photo', hero, s.hero_image_url, 'remove_hero')),
    h('label', {}, t('Welcome message'), h('textarea', { name: 'tagline', rows: 2, value: s.tagline })),
    h('label', {}, t('About us text'), h('textarea', { name: 'about', rows: 5, value: s.about })),
    translations(s, [['tagline', t('Welcome message'), true], ['about', t('About us text'), true]]), langNote(),
    h('button', { class: 'btn gold' }, t('Save settings')))];
}
