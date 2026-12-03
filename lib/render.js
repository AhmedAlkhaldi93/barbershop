const TEXT = {
    nl: { hello: 'Dag {name},', service: 'Dienst', date: 'Datum', time: 'Uur', price: 'Prijs', name: 'Naam', phone: 'Telefoon', email: 'E-mail', notes: 'Opmerkingen', address: 'Adres',
        customer_booked: ['Uw afspraak is bevestigd', 'Uw afspraak is geboekt. Ze duurt 30 minuten.'],
        customer_cancelled: ['Uw afspraak is geannuleerd', 'Deze afspraak is geannuleerd.'],
        admin_booked: ['Nieuwe afspraak', 'Er is een nieuwe afspraak geboekt.'],
        admin_cancelled: ['Afspraak geannuleerd door klant', 'Een klant heeft deze afspraak geannuleerd. Het uur is weer vrij.'],
        cancel: 'Afspraak annuleren' },
    fr: { hello: 'Bonjour {name},', service: 'Service', date: 'Date', time: 'Heure', price: 'Prix', name: 'Nom', phone: 'Téléphone', email: 'E-mail', notes: 'Remarques', address: 'Adresse',
        customer_booked: ['Votre rendez-vous est confirmé', 'Votre rendez-vous est réservé. Il dure 30 minutes.'],
        customer_cancelled: ['Votre rendez-vous est annulé', 'Ce rendez-vous a été annulé.'],
        admin_booked: ['Nouveau rendez-vous', 'Un nouveau rendez-vous a été réservé.'],
        admin_cancelled: ['Rendez-vous annulé par le client', 'Un client a annulé ce rendez-vous. Le créneau est de nouveau libre.'],
        cancel: 'Annuler le rendez-vous' },
    ar: { hello: 'مرحباً {name}،', service: 'الخدمة', date: 'التاريخ', time: 'الوقت', price: 'السعر', name: 'الاسم', phone: 'الهاتف', email: 'البريد', notes: 'ملاحظات', address: 'العنوان',
        customer_booked: ['تم تأكيد موعدك', 'تم حجز موعدك ومدته 30 دقيقة.'],
        customer_cancelled: ['تم إلغاء موعدك', 'تم إلغاء هذا الموعد.'],
        admin_booked: ['حجز جديد', 'تم حجز موعد جديد.'],
        admin_cancelled: ['ألغى الزبون موعده', 'ألغى أحد الزبائن هذا الموعد وأصبح الوقت متاحاً من جديد.'],
        cancel: 'إلغاء الموعد' },
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function render(row, siteUrl) {
    const p = row.payload;
    const lang = p.lang === 'fr' || p.lang === 'ar' ? p.lang : 'nl';
    const x = TEXT[lang];
    const locale = { nl: 'nl-BE', fr: 'fr-BE', ar: 'ar-u-nu-latn' }[lang];
    const date = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${p.date}T12:00:00Z`));
    const service = p.service_i18n?.[lang]?.name || p.service;
    const price = new Intl.NumberFormat(locale, { style: 'currency', currency: p.currency || 'EUR' }).format(p.price);
    const forAdmin = row.kind.startsWith('admin');
    const [subject, intro] = x[row.kind];
    const rows = [
        ...(forAdmin ? [[x.name, p.name], [x.phone, p.phone], [x.email, p.email]] : []),
        [x.service, service], [x.date, date], [x.time, p.time], [x.price, price],
        ...(forAdmin ? [[x.notes, p.notes]] : [[x.address, p.address], [x.phone, p.shop_phone]]),
    ].filter(([, v]) => v);
    const link = row.kind === 'customer_booked' ? `${siteUrl.replace(/\/$/, '')}/cancel.html?lang=${lang}#token=${p.token}` : null;
    const hello = forAdmin ? '' : x.hello.replace('{name}', p.name);
    const dir = lang === 'ar' ? 'rtl' : 'ltr';
    const html = `<!doctype html><html lang="${lang}" dir="${dir}"><body style="margin:0;background:#f6f6f4;font-family:Arial,sans-serif;color:#000">
<div style="max-width:520px;margin:0 auto;background:#fff" dir="${dir}">
<div style="background:#000;color:#c9a34e;padding:20px 24px;font:700 22px Georgia,serif;border-bottom:3px solid #c9a34e">${esc(p.shop)}</div>
<div style="padding:24px;line-height:1.6">${hello ? `<p>${esc(hello)}</p>` : ''}<p>${esc(intro)}</p>
<table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) => `<tr><td style="padding:6px 0;color:#6b6a66;vertical-align:top;width:35%">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`).join('')}</table>
${link ? `<p style="margin-top:24px"><a href="${esc(link)}" style="display:inline-block;background:#c9a34e;color:#000;padding:12px 20px;text-decoration:none;font-weight:bold">${esc(x.cancel)}</a></p>` : ''}
</div></div></body></html>`;
    const text = [hello, intro, '', ...rows.map(([k, v]) => `${k}: ${v}`), link ? `\n${x.cancel}: ${link}` : ''].join('\n').trim();
    return { subject: `${subject} - ${date}, ${p.time}`, html, text };
}
