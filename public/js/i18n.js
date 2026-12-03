// Interface languages: Dutch (default), French, Arabic. Keys are the English source text.
export const LANGS = { nl: 'Nederlands', fr: 'Français', ar: 'العربية' };

const pick = () => {
  const q = new URLSearchParams(location.search).get('lang');
  let saved = null;
  try { saved = localStorage.getItem('lang'); } catch { /* storage blocked */ }
  if (q in LANGS) { try { localStorage.setItem('lang', q); } catch { /* storage blocked */ } }
  return [q, saved, (navigator.language || '').slice(0, 2)].find((l) => l in LANGS) || 'nl';
};
export const lang = pick();
export const locale = { nl: 'nl-BE', fr: 'fr-BE', ar: 'ar-u-nu-latn' }[lang];

export function setLang(next) {
  try { localStorage.setItem('lang', next); } catch { /* storage blocked */ }
  const url = new URL(location.href);
  url.searchParams.set('lang', next);
  location.replace(url);
}

// english | nederlands | français | العربية
const TABLE = `
Too many attempts. Wait 15 minutes and try again.|Te veel pogingen. Wacht 15 minuten.|Trop de tentatives. Patientez 15 minutes.|محاولات كثيرة. انتظر 15 دقيقة ثم حاول مجدداً.
Your session has ended. Sign in again.|Uw sessie is verlopen. Meld opnieuw aan.|Session expirée. Reconnectez-vous.|انتهت الجلسة. سجّل الدخول من جديد.
The server cannot be reached. Try again in a moment.|De server is niet bereikbaar. Probeer zo opnieuw.|Serveur injoignable. Réessayez dans un instant.|تعذر الوصول إلى الخادم. حاول بعد قليل.
Home|Home|Accueil|الرئيسية
Gallery|Galerij|Galerie|المعرض
Services|Diensten|Services|الخدمات
About Us|Over ons|À propos|من نحن
Contact|Contact|Contact|اتصل بنا
Book Appointment|Afspraak maken|Prendre rendez-vous|احجز موعد
Book an Appointment|Maak een afspraak|Prenez rendez-vous|احجز موعدك
Menu|Menu|Menu|القائمة
Language|Taal|Langue|اللغة
Barbershop|Barbershop|Barbershop|صالون الحلاقة
Recent cuts|Recent werk|Nos dernières coupes|أحدث أعمالنا
See the full gallery|Bekijk de hele galerij|Voir toute la galerie|شاهد المعرض كاملاً
Services and prices|Diensten en prijzen|Services et tarifs|الخدمات والأسعار
Your chair is waiting|Uw stoel staat klaar|Votre fauteuil vous attend|كرسيك بانتظارك
Choose a time that suits you. It takes less than a minute.|Kies een moment dat u past. Het duurt minder dan een minuut.|Choisissez le moment qui vous convient. Cela prend moins d’une minute.|اختر الوقت الذي يناسبك. لن يستغرق الأمر أكثر من دقيقة.
Phone|Telefoon|Téléphone|الهاتف
Email|E-mail|E-mail|البريد الإلكتروني
Address|Adres|Adresse|العنوان
Follow|Volg ons|Suivez-nous|تابعنا
The map appears once the shop address is added.|De kaart verschijnt zodra het adres is ingevuld.|La carte apparaîtra dès que l’adresse sera ajoutée.|تظهر الخريطة بعد إضافة عنوان الصالون.
Map to the shop|Kaart naar de zaak|Plan d’accès au salon|خريطة الوصول إلى الصالون
Book {name}|Boek: {name}|Réserver : {name}|احجز: {name}
Services will be listed here soon.|De diensten verschijnen hier binnenkort.|Les services seront bientôt affichés.|ستظهر الخدمات هنا قريباً.
Photos of our work are on the way.|Foto’s van ons werk volgen binnenkort.|Les photos de nos coupes arrivent bientôt.|صور أعمالنا قادمة قريباً.
Haircut|Kapsel|Coupe|قصة شعر
Fully booked|Volgeboekt|Complet|الحجوزات ممتلئة
Call the shop and we will try to fit you in.|Bel ons en we proberen u in te plannen.|Appelez-nous, nous essaierons de vous trouver une place.|اتصل بنا وسنحاول إيجاد وقت لك.
Free today|Vandaag vrij|Libre aujourd’hui|المتاح اليوم
Free tomorrow|Morgen vrij|Libre demain|المتاح غداً
Free {day}|Vrij op {day}|Libre {day}|المتاح {day}
Every visit is 30 minutes.|Elke afspraak duurt 30 minuten.|Chaque rendez-vous dure 30 minutes.|مدة كل موعد 30 دقيقة.
Haircut gallery|Kapselgalerij|Galerie des coupes|معرض القصّات
Close|Sluiten|Fermer|إغلاق
Previous photo|Vorige foto|Photo précédente|الصورة السابقة
Next photo|Volgende foto|Photo suivante|الصورة التالية
Previous month|Vorige maand|Mois précédent|الشهر السابق
Next month|Volgende maand|Mois suivant|الشهر التالي
Book an appointment|Maak een afspraak|Prendre rendez-vous|حجز موعد
Choose a service|Kies een dienst|Choisissez un service|اختر الخدمة
Choose a day and time|Kies een dag en uur|Choisissez un jour et une heure|اختر اليوم والوقت
Available|Vrij|Libre|متاح
Selected|Gekozen|Sélectionné|المختار
Booked|Geboekt|Réservé|محجوز
BOOKED|BEZET|RÉSERVÉ|محجوز
UNAVAILABLE|NIET BESCHIKBAAR|INDISPONIBLE|غير متاح
Unavailable|Niet beschikbaar|Indisponible|غير متاح
Your details|Uw gegevens|Vos coordonnées|بياناتك
Full name|Volledige naam|Nom complet|الاسم الكامل
Email address|E-mailadres|Adresse e-mail|البريد الإلكتروني
Phone number|Telefoonnummer|Numéro de téléphone|رقم الهاتف
Notes (optional)|Opmerkingen (optioneel)|Remarques (facultatif)|ملاحظات (اختياري)
We use these details only to manage your appointment.|We gebruiken deze gegevens alleen voor uw afspraak.|Ces données servent uniquement à gérer votre rendez-vous.|نستخدم هذه البيانات لإدارة موعدك فقط.
Review booking|Controleer uw boeking|Vérifier la réservation|مراجعة الحجز
Your appointment|Uw afspraak|Votre rendez-vous|موعدك
Service|Dienst|Service|الخدمة
Price|Prijs|Prix|السعر
Date|Datum|Date|التاريخ
Time|Uur|Heure|الوقت
{time} (30 minutes)|{time} (30 minuten)|{time} (30 minutes)|{time} (30 دقيقة)
Not chosen yet|Nog niet gekozen|Pas encore choisi|لم يُحدد بعد
Full|Vol|Complet|ممتلئ
Closed|Gesloten|Fermé|مغلق
{day}, {n} free times|{day}, {n} vrije momenten|{day}, {n} créneaux libres|{day}، {n} مواعيد متاحة
{day}, unavailable|{day}, niet beschikbaar|{day}, indisponible|{day}، غير متاح
Pick a day to see its times.|Kies een dag om de uren te zien.|Choisissez un jour pour voir les heures.|اختر يوماً لعرض الأوقات.
The shop is closed that day. Pick another one.|We zijn die dag gesloten. Kies een andere dag.|Le salon est fermé ce jour-là. Choisissez-en un autre.|الصالون مغلق في هذا اليوم. اختر يوماً آخر.
Choose a service first.|Kies eerst een dienst.|Choisissez d’abord un service.|اختر الخدمة أولاً.
Choose a date and a time first.|Kies eerst een datum en een uur.|Choisissez d’abord une date et une heure.|اختر التاريخ والوقت أولاً.
The time you picked was just taken. Choose another one.|Het gekozen uur is net ingenomen. Kies een ander.|L’heure choisie vient d’être prise. Choisissez-en une autre.|الوقت الذي اخترته حُجز للتو. اختر وقتاً آخر.
Check your booking|Controleer uw boeking|Vérifiez votre réservation|تأكد من حجزك
Name|Naam|Nom|الاسم
Notes|Opmerkingen|Remarques|ملاحظات
None|Geen|Aucune|لا يوجد
Change details|Gegevens wijzigen|Modifier|تعديل البيانات
Confirm appointment|Afspraak bevestigen|Confirmer le rendez-vous|تأكيد الموعد
Booking…|Bezig met boeken…|Réservation…|جارٍ الحجز…
Appointment booked|Afspraak geboekt|Rendez-vous réservé|تم حجز الموعد
{day} at {time}. A confirmation with your cancellation link is on its way to {email}.|{day} om {time}. Een bevestiging met uw annulatielink is onderweg naar {email}.|{day} à {time}. Une confirmation avec le lien d’annulation est envoyée à {email}.|{day} الساعة {time}. أرسلنا تأكيداً مع رابط الإلغاء إلى {email}.
Book another|Nog een afspraak|Nouvelle réservation|حجز موعد آخر
Loading your appointment…|Uw afspraak wordt geladen…|Chargement de votre rendez-vous…|جارٍ تحميل موعدك…
Link not valid|Ongeldige link|Lien non valide|الرابط غير صالح
Open the cancellation link from your confirmation email again.|Open de annulatielink in uw bevestigingsmail opnieuw.|Rouvrez le lien d’annulation de votre e-mail de confirmation.|افتح رابط الإلغاء من رسالة التأكيد مرة أخرى.
{service}, {day} at {time}, for {name}.|{service}, {day} om {time}, voor {name}.|{service}, {day} à {time}, pour {name}.|{service}، {day} الساعة {time}، باسم {name}.
Appointment cancelled|Afspraak geannuleerd|Rendez-vous annulé|تم إلغاء الموعد
Book a new time|Nieuw moment boeken|Réserver un autre moment|احجز وقتاً جديداً
Cannot be cancelled online|Online annuleren niet mogelijk|Annulation en ligne impossible|لا يمكن الإلغاء عبر الموقع
Call the shop if you need help.|Bel ons als u hulp nodig hebt.|Appelez le salon si besoin.|اتصل بالصالون إن احتجت مساعدة.
Cancel appointment|Afspraak annuleren|Annuler le rendez-vous|إلغاء الموعد
Not cancelled|Niet geannuleerd|Non annulé|لم يتم الإلغاء
Cancel your appointment?|Uw afspraak annuleren?|Annuler votre rendez-vous ?|هل تريد إلغاء موعدك؟
The time becomes free for someone else straight away.|Het uur komt meteen vrij voor iemand anders.|Le créneau redevient libre immédiatement.|سيصبح الوقت متاحاً لغيرك فوراً.
Keep it|Behouden|Le garder|الاحتفاظ به
Something went wrong|Er ging iets mis|Une erreur est survenue|حدث خطأ
Something went wrong: {msg}|Er ging iets mis: {msg}|Une erreur est survenue : {msg}|حدث خطأ: {msg}
Someone just booked that time. Choose another one.|Iemand heeft dat uur net geboekt. Kies een ander.|Quelqu’un vient de réserver cette heure. Choisissez-en une autre.|قام شخص آخر بحجز هذا الوقت للتو. اختر غيره.
That time is no longer available. Choose another one.|Dat uur is niet meer beschikbaar. Kies een ander.|Cette heure n’est plus disponible. Choisissez-en une autre.|هذا الوقت لم يعد متاحاً. اختر غيره.
That service is no longer offered. Choose another one.|Die dienst wordt niet meer aangeboden. Kies een andere.|Ce service n’est plus proposé. Choisissez-en un autre.|هذه الخدمة لم تعد متوفرة. اختر غيرها.
Enter your full name (2 to 80 characters, no links).|Vul uw volledige naam in (2 tot 80 tekens, geen links).|Indiquez votre nom complet (2 à 80 caractères, sans liens).|أدخل اسمك الكامل (من 2 إلى 80 حرفاً، دون روابط).
Enter a valid email address.|Vul een geldig e-mailadres in.|Indiquez une adresse e-mail valide.|أدخل بريداً إلكترونياً صحيحاً.
Enter a valid phone number, for example +32 470 12 34 56.|Vul een geldig nummer in, bv. +32 470 12 34 56.|Indiquez un numéro valide, par ex. +32 470 12 34 56.|أدخل رقم هاتف صحيحاً، مثل +32 470 12 34 56.
Keep notes under 500 characters.|Beperk opmerkingen tot 500 tekens.|Limitez les remarques à 500 caractères.|يجب ألا تتجاوز الملاحظات 500 حرف.
You already have 3 upcoming appointments. Cancel one or call the shop.|U hebt al 3 komende afspraken. Annuleer er een of bel ons.|Vous avez déjà 3 rendez-vous à venir. Annulez-en un ou appelez-nous.|لديك 3 مواعيد قادمة. ألغِ أحدها أو اتصل بالصالون.
This cancellation link is not valid.|Deze annulatielink is niet geldig.|Ce lien d’annulation n’est pas valide.|رابط الإلغاء غير صالح.
This appointment is already cancelled.|Deze afspraak is al geannuleerd.|Ce rendez-vous est déjà annulé.|هذا الموعد ملغى مسبقاً.
This appointment can no longer be cancelled online. Call the shop.|Online annuleren kan niet meer. Bel ons.|Ce rendez-vous ne peut plus être annulé en ligne. Appelez-nous.|لم يعد الإلغاء عبر الموقع ممكناً. اتصل بالصالون.
That time zone is not recognised. Use a name like Europe/Brussels.|Onbekende tijdzone. Gebruik bv. Europe/Brussels.|Fuseau horaire inconnu. Utilisez par ex. Europe/Brussels.|المنطقة الزمنية غير معروفة. استخدم مثلاً Europe/Brussels.
Another appointment already holds that time.|Een andere afspraak heeft dat uur al.|Un autre rendez-vous occupe déjà cette heure.|هناك موعد آخر في هذا الوقت.
Shop admin|Beheer|Administration|لوحة الإدارة
Password|Wachtwoord|Mot de passe|كلمة المرور
Sign in|Aanmelden|Se connecter|تسجيل الدخول
Sign out|Afmelden|Se déconnecter|تسجيل الخروج
View website|Website bekijken|Voir le site|عرض الموقع
Loading…|Laden…|Chargement…|جارٍ التحميل…
Email or password is incorrect.|E-mail of wachtwoord klopt niet.|E-mail ou mot de passe incorrect.|البريد أو كلمة المرور غير صحيحة.
New booking: {name}, {day} at {time}|Nieuwe boeking: {name}, {day} om {time}|Nouvelle réservation : {name}, {day} à {time}|حجز جديد: {name}، {day} الساعة {time}
Overview|Overzicht|Vue d’ensemble|نظرة عامة
Appointments|Afspraken|Rendez-vous|المواعيد
Working hours|Openingsuren|Horaires|أوقات العمل
Settings|Instellingen|Réglages|الإعدادات
Confirmed|Bevestigd|Confirmé|مؤكد
Completed|Afgerond|Terminé|مكتمل
No-show|Niet opgedaagd|Absent|لم يحضر
Cancelled|Geannuleerd|Annulé|ملغى
Appointments today|Afspraken vandaag|Rendez-vous aujourd’hui|مواعيد اليوم
Upcoming appointments|Komende afspraken|Rendez-vous à venir|المواعيد القادمة
Bookings this month|Boekingen deze maand|Réservations du mois|حجوزات هذا الشهر
Cancelled this month|Geannuleerd deze maand|Annulations du mois|ملغاة هذا الشهر
Free slots today|Vrije momenten vandaag|Créneaux libres aujourd’hui|الأوقات المتاحة اليوم
Today, {day}|Vandaag, {day}|Aujourd’hui, {day}|اليوم، {day}
Some emails were not delivered.|Sommige e-mails zijn niet verzonden.|Certains e-mails n’ont pas été envoyés.|بعض الرسائل لم تُرسل.
Retry now|Opnieuw proberen|Réessayer|إعادة المحاولة
Retry requested|Nieuwe poging gestart|Nouvelle tentative lancée|تمت إعادة المحاولة
Closed or blocked all day|Hele dag gesloten of geblokkeerd|Fermé ou bloqué toute la journée|مغلق أو محجوب طوال اليوم
Passed|Voorbij|Passé|انتهى
Break|Pauze|Pause|استراحة
Blocked|Geblokkeerd|Bloqué|محجوب
Search name or phone|Zoek op naam of telefoon|Chercher un nom ou un téléphone|ابحث بالاسم أو الهاتف
Period|Periode|Période|الفترة
Today and upcoming|Vandaag en later|Aujourd’hui et à venir|اليوم والقادمة
Past|Voorbije|Passés|السابقة
All dates|Alle datums|Toutes les dates|كل التواريخ
Exact date|Exacte datum|Date précise|تاريخ محدد
Status|Status|Statut|الحالة
Any status|Elke status|Tous les statuts|كل الحالات
Customer|Klant|Client|الزبون
View|Bekijken|Voir|عرض
No appointments match these filters.|Geen afspraken gevonden.|Aucun rendez-vous trouvé.|لا توجد مواعيد مطابقة.
Show more|Meer tonen|Afficher plus|عرض المزيد
{n} booked|{n} geboekt|{n} rés.|{n} حجز
List|Lijst|Liste|قائمة
Calendar|Kalender|Calendrier|تقويم
Cancelled by|Geannuleerd door|Annulé par|ألغاه
The shop|De zaak|Le salon|الصالون
The customer|De klant|Le client|الزبون
Cancel {name}'s appointment? The time becomes free and the customer is emailed.|De afspraak van {name} annuleren? Het uur komt vrij en de klant krijgt een e-mail.|Annuler le rendez-vous de {name} ? Le créneau se libère et le client reçoit un e-mail.|إلغاء موعد {name}؟ سيصبح الوقت متاحاً وتُرسل رسالة للزبون.
Mark completed|Markeer als afgerond|Marquer terminé|تعليم كمكتمل
Marked completed|Als afgerond gemarkeerd|Marqué terminé|تم تعليمه كمكتمل
Mark no-show|Markeer niet opgedaagd|Marquer absent|تعليم كغائب
Marked no-show|Als niet opgedaagd gemarkeerd|Marqué absent|تم تعليمه كغائب
Set back to confirmed|Opnieuw bevestigen|Rétablir comme confirmé|إعادته إلى مؤكد
Set to confirmed|Opnieuw bevestigd|Rétabli|تمت إعادته إلى مؤكد
Delete|Verwijderen|Supprimer|حذف
Delete this record permanently?|Deze registratie definitief verwijderen?|Supprimer définitivement cet enregistrement ?|حذف هذا السجل نهائياً؟
No email is sent: cancel first if the customer should be told.|Er wordt geen e-mail verstuurd: annuleer eerst als de klant verwittigd moet worden.|Aucun e-mail n’est envoyé : annulez d’abord pour prévenir le client.|لن تُرسل أي رسالة: ألغِ الموعد أولاً إذا أردت إبلاغ الزبون.
Appointment deleted|Afspraak verwijderd|Rendez-vous supprimé|تم حذف الموعد
Use a JPG, PNG or WebP image.|Gebruik een JPG-, PNG- of WebP-afbeelding.|Utilisez une image JPG, PNG ou WebP.|استخدم صورة JPG أو PNG أو WebP.
Remove|Verwijderen|Retirer|إزالة
Remove this item?|Dit item verwijderen?|Retirer cet élément ?|إزالة هذا العنصر؟
Removed|Verwijderd|Retiré|تمت الإزالة
Changes reach the booking calendar immediately. Appointments already booked are never moved or cancelled automatically.|Wijzigingen staan meteen in de boekingskalender. Bestaande afspraken worden nooit automatisch verplaatst of geannuleerd.|Les changements sont immédiats. Les rendez-vous existants ne sont jamais déplacés ni annulés automatiquement.|تظهر التغييرات فوراً في تقويم الحجز. المواعيد المحجوزة لا تُنقل ولا تُلغى تلقائياً.
Save hours|Uren opslaan|Enregistrer les horaires|حفظ الأوقات
Working hours saved|Openingsuren opgeslagen|Horaires enregistrés|تم حفظ أوقات العمل
{day}: closing time must be after opening time.|{day}: het sluitingsuur moet na het openingsuur liggen.|{day} : la fermeture doit suivre l’ouverture.|{day}: يجب أن يكون الإغلاق بعد الفتح.
Breaks|Pauzes|Pauses|فترات الاستراحة
Every day|Elke dag|Tous les jours|كل يوم
{day}, {from} to {to}|{day}, {from} tot {to}|{day}, de {from} à {to}|{day}، من {from} إلى {to}
{day}, whole day|{day}, hele dag|{day}, toute la journée|{day}، اليوم كاملاً
No breaks set.|Geen pauzes ingesteld.|Aucune pause.|لا توجد استراحات.
Day|Dag|Jour|اليوم
From|Van|De|من
To|Tot|À|إلى
Add break|Pauze toevoegen|Ajouter une pause|إضافة استراحة
Break added|Pauze toegevoegd|Pause ajoutée|تمت إضافة الاستراحة
A break must end after it starts.|Een pauze moet na het begin eindigen.|La pause doit finir après son début.|يجب أن تنتهي الاستراحة بعد بدايتها.
Holidays and blocked time|Vakantie en geblokkeerde tijd|Congés et créneaux bloqués|العطل والأوقات المحجوبة
Nothing blocked.|Niets geblokkeerd.|Rien n’est bloqué.|لا توجد أوقات محجوبة.
Whole day|Hele dag|Toute la journée|اليوم كاملاً
From (if not whole day)|Van (indien niet hele dag)|De (si pas toute la journée)|من (إن لم يكن اليوم كاملاً)
Reason (private to you)|Reden (alleen voor u)|Motif (privé)|السبب (خاص بك)
Block time|Tijd blokkeren|Bloquer|حجب الوقت
Time blocked|Tijd geblokkeerd|Créneau bloqué|تم حجب الوقت
A blocked period must end after it starts.|Een blokkade moet na het begin eindigen.|La période doit finir après son début.|يجب أن تنتهي الفترة بعد بدايتها.
{n} appointment(s) already booked in this period stay booked. Block anyway? Cancel them under Appointments if needed.|{n} afspraak/afspraken in deze periode blijven geboekt. Toch blokkeren? Annuleer ze zo nodig bij Afspraken.|{n} rendez-vous déjà pris sur cette période restent réservés. Bloquer quand même ? Annulez-les si besoin.|يوجد {n} موعد محجوز في هذه الفترة وسيبقى محجوزاً. هل تريد الحجب؟ ألغِها من صفحة المواعيد إن لزم.
Move earlier|Eerder plaatsen|Monter|تقديم
Move later|Later plaatsen|Descendre|تأخير
Upload finished|Upload voltooid|Envoi terminé|اكتمل الرفع
Edit photo|Foto bewerken|Modifier la photo|تعديل الصورة
Title|Titel|Titre|العنوان
Description|Beschrijving|Description|الوصف
Save photo|Foto opslaan|Enregistrer la photo|حفظ الصورة
Photo saved|Foto opgeslagen|Photo enregistrée|تم حفظ الصورة
Upload haircut photos (JPG, PNG or WebP)|Foto’s uploaden (JPG, PNG of WebP)|Ajouter des photos (JPG, PNG ou WebP)|رفع صور القصّات (JPG أو PNG أو WebP)
Untitled|Zonder titel|Sans titre|بدون عنوان
Edit|Bewerken|Modifier|تعديل
Delete this photo?|Deze foto verwijderen?|Supprimer cette photo ?|حذف هذه الصورة؟
Photo deleted|Foto verwijderd|Photo supprimée|تم حذف الصورة
Edit service|Dienst bewerken|Modifier le service|تعديل الخدمة
New service|Nieuwe dienst|Nouveau service|خدمة جديدة
Service saved|Dienst opgeslagen|Service enregistré|تم حفظ الخدمة
Price ({currency})|Prijs ({currency})|Prix ({currency})|السعر ({currency})
Image (optional)|Afbeelding (optioneel)|Image (facultatif)|صورة (اختياري)
Active (visible and bookable)|Actief (zichtbaar en boekbaar)|Actif (visible et réservable)|مفعّلة (ظاهرة وقابلة للحجز)
Save service|Dienst opslaan|Enregistrer le service|حفظ الخدمة
Every appointment lasts 30 minutes, whatever the service.|Elke afspraak duurt 30 minuten, ongeacht de dienst.|Chaque rendez-vous dure 30 minutes, quel que soit le service.|مدة كل موعد 30 دقيقة مهما كانت الخدمة.
Add service|Dienst toevoegen|Ajouter un service|إضافة خدمة
Active|Actief|Actif|مفعّلة
Inactive: hidden from the website|Inactief: verborgen op de website|Inactif : masqué sur le site|معطّلة: مخفية من الموقع
Deactivate|Deactiveren|Désactiver|تعطيل
Activate|Activeren|Activer|تفعيل
Delete {name}? Past appointments keep its name.|{name} verwijderen? Oude afspraken behouden de naam.|Supprimer {name} ? Les anciens rendez-vous gardent son nom.|حذف {name}؟ المواعيد السابقة تحتفظ باسمها.
Service deleted|Dienst verwijderd|Service supprimé|تم حذف الخدمة
Website settings|Website-instellingen|Réglages du site|إعدادات الموقع
Barbershop name|Naam van de zaak|Nom du salon|اسم الصالون
Contact phone|Telefoonnummer|Téléphone de contact|هاتف التواصل
Public email|Openbaar e-mailadres|E-mail public|البريد العام
Admin notification email (private)|E-mail voor meldingen (privé)|E-mail de notification (privé)|بريد إشعارات المدير (خاص)
Language of your notification emails|Taal van uw meldingen|Langue de vos notifications|لغة رسائل الإشعارات
Salon address|Adres van de zaak|Adresse du salon|عنوان الصالون
Google Maps place (name or coordinates; blank uses the address)|Google Maps-locatie (naam of coördinaten; leeg = adres)|Lieu Google Maps (nom ou coordonnées ; vide = adresse)|موقع خرائط جوجل (اسم أو إحداثيات، والفارغ يستخدم العنوان)
Instagram link|Instagram-link|Lien Instagram|رابط إنستغرام
Facebook link|Facebook-link|Lien Facebook|رابط فيسبوك
TikTok link|TikTok-link|Lien TikTok|رابط تيك توك
Time zone|Tijdzone|Fuseau horaire|المنطقة الزمنية
Currency code|Muntcode|Code devise|رمز العملة
How many days ahead can customers book|Hoeveel dagen vooraf kunnen klanten boeken|Réservation possible combien de jours à l’avance|كم يوماً مقدماً يمكن الحجز
Logo|Logo|Logo|الشعار
Home page background photo|Achtergrondfoto startpagina|Photo de fond de l’accueil|صورة خلفية الصفحة الرئيسية
Remove current image|Huidige afbeelding verwijderen|Retirer l’image actuelle|إزالة الصورة الحالية
Welcome message|Welkomstbericht|Message d’accueil|رسالة الترحيب
About us text|Tekst ‘Over ons’|Texte « À propos »|نص «من نحن»
Save settings|Instellingen opslaan|Enregistrer les réglages|حفظ الإعدادات
Settings saved|Instellingen opgeslagen|Réglages enregistrés|تم حفظ الإعدادات
{label} (French)|{label} (Frans)|{label} (français)|{label} (بالفرنسية)
{label} (Arabic)|{label} (Arabisch)|{label} (arabe)|{label} (بالعربية)
The first fields are Dutch. Empty French or Arabic fields show the Dutch text.|De eerste velden zijn Nederlands. Lege Franse of Arabische velden tonen de Nederlandse tekst.|Les premiers champs sont en néerlandais. Les champs FR ou AR vides affichent le néerlandais.|الحقول الأولى بالهولندية. إذا تُركت الفرنسية أو العربية فارغة يظهر النص الهولندي.
`;

const column = { nl: 1, fr: 2, ar: 3 }[lang];
const dict = new Map(TABLE.trim().split('\n').map((line) => { const c = line.split('|'); return [c[0], c[column]]; }));
export const KEYS = [...dict.keys()];

export const t = (key, vars = {}) => (dict.get(key) ?? key).replace(/\{(\w+)\}/g, (m, v) => vars[v] ?? m);

/** Content typed by the shop: Dutch in the column, French and Arabic in row.i18n. */
export const tr = (row, field) => row?.i18n?.[lang]?.[field] || row?.[field] || '';

export function applyPage() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t || el.textContent.trim());
  document.title = t(document.title.split('·')[0].trim());
}
