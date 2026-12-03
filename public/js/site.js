// Header, footer and shop details shared by all public pages.
import { db, h, $, run, onLive, safeUrl, t, lang } from './core.js';
import { LANGS, setLang } from './i18n.js';

const title = document.title;
const langPicker = () => h('select', { class: 'lang', 'aria-label': t('Language'), value: lang, onchange: (e) => setLang(e.target.value) },
  Object.entries(LANGS).map(([code, label]) => h('option', { value: code }, label)));

export let settings = { shop_name: t('Barbershop'), timezone: 'Europe/Brussels', currency: 'EUR', max_days_ahead: 60 };
const NAV = [[t('Home'), 'index.html'], [t('Gallery'), 'gallery.html'], [t('Services'), 'index.html#services'],
  [t('About Us'), 'index.html#about'], [t('Contact'), 'index.html#contact']];

function brand() {
  return h('a', { class: 'brand', href: 'index.html' },
    safeUrl(settings.logo_url) ? h('img', { src: settings.logo_url, alt: '' }) : h('span', { class: 'pole', 'aria-hidden': 'true' }),
    h('span', {}, settings.shop_name));
}

function chrome() {
  const header = $('#header');
  const nav = h('nav', { id: 'nav', 'aria-label': 'Main' },
    NAV.map(([label, href]) => h('a', { href, onclick: () => header.classList.remove('open') }, label)),
    h('a', { class: 'btn gold small', href: 'book.html' }, t('Book Appointment')), langPicker());
  const toggle = h('button', { class: 'menu-btn', 'aria-controls': 'nav', 'aria-expanded': 'false',
    onclick: () => toggle.setAttribute('aria-expanded', header.classList.toggle('open')) }, t('Menu'));
  header.replaceChildren(h('div', { class: 'wrap bar' }, brand(), toggle, nav));

  const socials = [['Instagram', settings.instagram_url], ['Facebook', settings.facebook_url], ['TikTok', settings.tiktok_url]]
    .filter(([, u]) => safeUrl(u));
  $('#footer').replaceChildren(h('div', { class: 'wrap foot' },
    h('div', {}, brand(), h('p', {}, settings.address)),
    h('div', {}, NAV.map(([l, href]) => h('a', { href }, l)), h('a', { href: 'book.html' }, t('Book Appointment'))),
    h('div', {}, socials.map(([l, u]) => h('a', { href: u, target: '_blank', rel: 'noopener' }, l)),
      settings.phone && h('a', { dir: 'ltr', href: `tel:${settings.phone.replace(/[^+\d]/g, '')}` }, settings.phone),
      settings.email && h('a', { href: `mailto:${settings.email}` }, settings.email)),
    h('p', { class: 'legal' }, `© ${new Date().getFullYear()} ${settings.shop_name}`)));
}

/** Loads settings, draws header/footer, and keeps them live. Returns false if not set up. */
export async function initSite(onSettings = () => {}) {
  const load = async () => {
    settings = await run(db.from('site_settings').select('*').eq('id', 1).single());
    document.title = `${title} · ${settings.shop_name}`;
    chrome(); onSettings(settings);
  };
  await load();
  onLive(['settings'], load);
  return true;
}
