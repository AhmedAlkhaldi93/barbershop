import { db, h, $, run, onLive, lightbox, t, tr, errorText, toast } from './core.js';
import { initSite } from './site.js';

async function draw() {
  const list = await run(db.from('gallery_images').select('*').order('sort_order').order('created_at'));
  $('#gallery').replaceChildren(...(list.length ? list.map((g, i) =>
    h('button', { class: 'shot', onclick: () => lightbox(list, i) },
      h('img', { src: g.image_url, alt: tr(g, 'title') || t('Haircut'), loading: 'lazy' }), h('span', {}, tr(g, 'title'))))
    : [h('p', { class: 'empty' }, t('Photos of our work are on the way.'))]));
}
try { if (await initSite()) { await draw(); onLive(['gallery'], draw); } }
catch (e) { toast(errorText(e), 'bad'); }
