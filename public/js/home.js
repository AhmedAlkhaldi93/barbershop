import { db, h, $, run, onLive, money, t, tr, todayIn, addDays, fmtDay, hm, lightbox, safeUrl, errorText, toast } from './core.js';
import { initSite, settings } from './site.js';

function drawSettings(s) {
  $('#hero-name').textContent = s.shop_name;
  $('#hero-text').textContent = tr(s, 'tagline');
  $('#about-text').textContent = tr(s, 'about');
  const hero = $('#hero');
  if (safeUrl(s.hero_image_url)) {
    hero.style.setProperty('--photo', `url("${encodeURI(decodeURI(s.hero_image_url))}")`);
    hero.classList.add('has-photo');
  } else hero.classList.remove('has-photo');

  const row = (label, value) => value && [h('dt', {}, label), h('dd', {}, value)];
  $('#contact-list').replaceChildren(...[
    row(t('Phone'), s.phone && h('a', { dir: 'ltr', href: `tel:${s.phone.replace(/[^+\d]/g, '')}` }, s.phone)),
    row(t('Email'), s.email && h('a', { href: `mailto:${s.email}` }, s.email)),
    row(t('Address'), s.address),
    row(t('Follow'), [['Instagram', s.instagram_url], ['Facebook', s.facebook_url], ['TikTok', s.tiktok_url]]
      .some(([, u]) => safeUrl(u)) && h('span', { class: 'socials' },
        [['Instagram', s.instagram_url], ['Facebook', s.facebook_url], ['TikTok', s.tiktok_url]]
          .filter(([, u]) => safeUrl(u)).map(([l, u]) => h('a', { href: u, target: '_blank', rel: 'noopener' }, l)))),
  ].filter(Boolean).flat());

  const q = s.map_query || s.address;
  const map = $('#map');
  if (!q) { map.replaceChildren(h('p', { class: 'empty' }, t('The map appears once the shop address is added.'))); return; }
  const src = `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
  if (map.querySelector('iframe')?.src !== src) {
    map.replaceChildren(h('iframe', { src, title: t('Map to the shop'), loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade' }));
  }
}

async function drawServices() {
  const list = await run(db.from('services').select('*').eq('is_active', true).order('sort_order').order('name'));
  $('#service-list').replaceChildren(...(list.length ? list.map((s) =>
    h('li', {},
      safeUrl(s.image_url) && h('img', { src: s.image_url, alt: '', loading: 'lazy' }),
      h('div', { class: 'svc-text' },
        h('div', { class: 'svc-line' }, h('h3', {}, tr(s, 'name')), h('span', { class: 'leader' }), h('span', { class: 'price' }, money(s.price, settings.currency))),
        h('p', {}, tr(s, 'description')),
        h('a', { href: `book.html?service=${s.id}` }, t('Book {name}', { name: tr(s, 'name') })))))
    : [h('li', { class: 'empty' }, t('Services will be listed here soon.'))]));
}

async function drawGallery() {
  const list = await run(db.from('gallery_images').select('*').order('sort_order').order('created_at'));
  const top = list.slice(0, 6);
  $('#home-gallery').replaceChildren(...(top.length ? top.map((g, i) =>
    h('button', { class: 'shot', onclick: () => lightbox(top, i) },
      h('img', { src: g.image_url, alt: tr(g, 'title') || t('Haircut'), loading: 'lazy' }), h('span', {}, tr(g, 'title'))))
    : [h('p', { class: 'empty' }, t('Photos of our work are on the way.'))]));
}

/** The window card in the hero: the next free times, straight from the booking system. */
async function drawNext() {
  const today = todayIn(settings.timezone);
  const cal = await run(db.rpc('get_calendar', { p_from: today, p_to: addDays(today, 30) }));
  const first = cal.find((d) => d.state === 'open');
  const box = $('#next');
  if (!first) { box.replaceChildren(h('h2', {}, t('Fully booked')), h('p', {}, t('Call the shop and we will try to fit you in.'))); return; }
  const slots = (await run(db.rpc('get_day_slots', { p_date: first.day }))).filter((s) => s.status === 'available').slice(0, 4);
  const label = first.day === today ? t('Free today') : first.day === addDays(today, 1) ? t('Free tomorrow') : t('Free {day}', { day: fmtDay(first.day) });
  box.replaceChildren(h('h2', {}, label),
    h('div', { class: 'next-times' }, slots.map((s) => h('a', { href: `book.html?date=${first.day}&time=${hm(s.slot)}` }, hm(s.slot)))),
    h('p', {}, t('Every visit is 30 minutes.')));
}

try {
  if (await initSite(drawSettings)) {
    await Promise.all([drawServices(), drawGallery(), drawNext()]);
    onLive(['services'], drawServices);
    onLive(['gallery'], drawGallery);
    onLive(['availability'], drawNext);
    if (location.hash) $(location.hash)?.scrollIntoView();
  }
} catch (e) { toast(errorText(e), 'bad'); }
