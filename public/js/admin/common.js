import { db, h, run, toast, errorText, fmtDay, hm, money, t, tr, sendQueuedEmails } from '../core.js';

export const ctx = { settings: null, refresh: () => {} };
// 2024-01-07 is a Sunday
export const WEEKDAYS = Array.from({ length: 7 }, (_, i) => fmtDay(`2024-01-${String(7 + i).padStart(2, '0')}`, { weekday: 'long' }));
export const STATUS = { confirmed: t('Confirmed'), completed: t('Completed'), no_show: t('No-show'), cancelled: t('Cancelled') };
export const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

export const badge = (s) => h('span', { class: `badge ${s}` }, STATUS[s]);

/** Run a change, report the result, redraw. */
export async function act(work, success) {
  try { await work(); if (success) toast(t(success)); await ctx.refresh(); return true; }
  catch (e) { toast(errorText(e), 'bad'); return false; }
}

export function modal(title, ...body) {
  const dlg = h('dialog', { class: 'sheet' }, h('h2', {}, t(title)), body,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn ghost', onclick: () => dlg.close() }, t('Close'))));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal();
  return dlg;
}

/** Shrink a photo in the browser, then upload it. */
export async function uploadImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error(t('Use a JPG, PNG or WebP image.'));
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = h('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.85));
  if (!blob) throw new Error('BAD_IMAGE');
  const { id, url, error } = await db.upload(blob);
  if (error) throw error;
  return { path: id, url };
}
export const removeFile = (id) => (id ? db.removeMedia(id) : null);

export function appointmentDialog(a) {
  const set = async (status, message) => {
    if (await act(() => run(db.from('appointments').update({ status }).eq('id', a.id)), message)) {
      if (status === 'cancelled') sendQueuedEmails();
      dlg.close();
    }
  };
  const btn = (label, fn, cls = 'ghost') => h('button', { type: 'button', class: `btn small ${cls}`, onclick: fn }, label);
  const started = new Date(a.starts_at) <= new Date();
  const dlg = modal(a.full_name,
    h('dl', {}, [[t('Phone'), h('a', { dir: 'ltr', href: `tel:${a.phone}` }, a.phone)], [t('Email'), h('a', { href: `mailto:${a.email}` }, a.email)],
      [t('Service'), `${tr({ name: a.service_name, i18n: a.service_i18n }, 'name')}, ${money(a.service_price, ctx.settings.currency)}`], [t('Date'), fmtDay(a.appt_date)],
      [t('Time'), t('{time} (30 minutes)', { time: hm(a.start_time) })], [t('Status'), badge(a.status)], [t('Notes'), a.notes || t('None')],
      a.cancelled_by && [t('Cancelled by'), a.cancelled_by === 'admin' ? t('The shop') : t('The customer')]]
      .filter(Boolean).flatMap(([k, v]) => [h('dt', {}, t(k)), h('dd', {}, v)])),
    h('div', { class: 'actions' },
      a.status === 'confirmed' && btn(t('Cancel appointment'), () => {
        if (confirm(t("Cancel {name}'s appointment? The time becomes free and the customer is emailed.", { name: a.full_name }))) set('cancelled', t('Appointment cancelled'));
      }, 'danger'),
      a.status === 'confirmed' && started && btn(t('Mark completed'), () => set('completed', t('Marked completed'))),
      a.status === 'confirmed' && started && btn(t('Mark no-show'), () => set('no_show', t('Marked no-show'))),
      a.status !== 'confirmed' && btn(t('Set back to confirmed'), () => set('confirmed', t('Set to confirmed'))),
      btn(t('Delete'), async () => {
        const note = a.status === 'confirmed' && !started ? ` ${t('No email is sent: cancel first if the customer should be told.')}` : '';
        if (confirm(t('Delete this record permanently?') + note) &&
            await act(() => run(db.from('appointments').delete().eq('id', a.id)), 'Appointment deleted')) dlg.close();
      }, 'danger')));
}
