import { NotificationType } from '@prisma/client';

export type NotificationLocale = 'en' | 'rw' | 'fr' | 'sw' | 'es';

export interface NotificationCopyInput {
  type: NotificationType;
  title: string;
  body?: string;
  data?: Record<string, unknown>;
  locale?: string | null;
}

interface Copy {
  title: string;
  body: string;
}

const COPY: Partial<Record<NotificationType, Partial<Record<NotificationLocale, Copy>>>> = {
  NEW_SERVICE_REQUEST: {
    en: { title: 'New service request', body: '{clientName} sent a new {serviceName} request.' },
    rw: { title: 'Icyifuzo gishya', body: '{clientName} yohereje icyifuzo gishya cya {serviceName}.' },
    fr: { title: 'Nouvelle demande de service', body: '{clientName} a envoyé une demande pour {serviceName}.' },
  },
  NEW_QUOTE: {
    en: { title: 'New price offer', body: 'A price offer of {amount} {currency} is waiting for you.' },
    rw: { title: 'Bakoherereje igiciro', body: 'Uhawe igiciro cya {amount} {currency}. Kirebe usubize.' },
    fr: { title: 'Nouvelle offre de prix', body: 'Une offre de {amount} {currency} vous attend.' },
  },
  QUOTE_ACCEPTED: {
    en: { title: 'Price agreed', body: 'The price of {amount} {currency} was agreed. The job is booked.' },
    rw: { title: 'Igiciro cyemejwe', body: 'Igiciro cya {amount} {currency} cyemejwe. Akazi karemejwe.' },
    fr: { title: 'Prix convenu', body: 'Le prix de {amount} {currency} a été convenu. Le travail est réservé.' },
  },
  QUOTE_REJECTED: {
    en: { title: 'Quote declined', body: 'Your quote was declined. You can send a new one.' },
    rw: { title: 'Igiciro nticyemewe', body: 'Igiciro cyawe nticyemewe. Ushobora kohereza ikindi.' },
    fr: { title: 'Devis refusé', body: 'Votre devis a été refusé. Vous pouvez en envoyer un nouveau.' },
  },
  QUOTE_UPDATED: {
    en: { title: 'New price offer', body: 'A new price of {amount} {currency} was suggested.' },
    rw: { title: 'Igiciro gishya', body: 'Hasabwe igiciro gishya cya {amount} {currency}.' },
    fr: { title: 'Nouvelle offre de prix', body: 'Un nouveau prix de {amount} {currency} a été proposé.' },
  },
  NEW_MESSAGE: {
    en: { title: 'New message', body: 'You have a new message from {senderName}.' },
    rw: { title: 'Ubutumwa bushya', body: 'Ufite ubutumwa bushya buturuka kuri {senderName}.' },
    fr: { title: 'Nouveau message', body: 'Vous avez un nouveau message de {senderName}.' },
  },
  BOOKING_CREATED: {
    en: { title: 'Price agreed', body: 'You agreed to {amount} {currency}. The job is booked.' },
    rw: { title: 'Igiciro cyemejwe', body: 'Wemeye {amount} {currency}. Akazi karemejwe.' },
    fr: { title: 'Prix convenu', body: 'Vous avez accepté {amount} {currency}. Le travail est réservé.' },
  },
  BOOKING_REMINDER: {
    en: { title: 'Booking reminder', body: '{serviceName}: {when}. See the details or send a message.' },
    rw: { title: 'Wibuke gahunda yawe', body: '{serviceName}: {when}. Reba ibisobanuro cyangwa wandike ubutumwa.' },
    fr: { title: 'Rappel de réservation', body: '{serviceName} : {when}. Voyez les détails ou envoyez un message.' },
  },
  BOOKING_PENDING_RESPONSE_REMINDER: {
    en: { title: 'Booking needs your response', body: 'A booking for {serviceName} is still waiting for your response.' },
    rw: { title: 'Gahunda itegereje igisubizo', body: 'Gahunda ya {serviceName} iracyategereje igisubizo cyawe.' },
    fr: { title: 'Réservation en attente de réponse', body: 'Une réservation pour {serviceName} attend toujours votre réponse.' },
  },
  BOOKING_CANCELLED: {
    en: { title: 'Booking cancelled', body: 'A booking was cancelled.' },
    rw: { title: 'Gahunda yahagaritswe', body: 'Gahunda imwe yahagaritswe.' },
    fr: { title: 'Réservation annulée', body: 'Une réservation a été annulée.' },
  },
  BOOKING_RESCHEDULED: {
    en: { title: 'Booking rescheduled', body: 'Your booking time has changed.' },
    rw: { title: 'Gahunda yimuwe', body: 'Igihe cya gahunda yawe cyahindutse.' },
    fr: { title: 'Réservation déplacée', body: 'L’heure de votre réservation a changé.' },
  },
  AGENCY_INVITATION: {
    en: { title: 'An agency wants to work with you', body: '{agencyName} wants to send you jobs. Open to accept or say no.' },
    rw: { title: 'Ikigo gishaka gukorana nawe', body: '{agencyName} irashaka kukoherereza akazi. Fungura wemere cyangwa wange.' },
    fr: { title: 'Une agence veut travailler avec vous', body: '{agencyName} veut vous confier des travaux. Ouvrez pour accepter ou refuser.' },
  },
  JOB_PASSED_ON: {
    en: { title: 'New job from {agencyName}', body: '{jobTitle}. Open to accept or say no.' },
    rw: { title: 'Akazi gashya kavuye kuri {agencyName}', body: '{jobTitle}. Fungura wemere cyangwa wange.' },
    fr: { title: 'Nouveau travail de {agencyName}', body: '{jobTitle}. Ouvrez pour accepter ou refuser.' },
  },
  NEW_REVIEW: {
    en: { title: 'New review', body: '{reviewerName} left a {rating}-star review.' },
    rw: { title: 'Isuzuma rishya', body: '{reviewerName} yasize isuzuma rya {rating} nyenyeri.' },
    fr: { title: 'Nouvel avis', body: '{reviewerName} a laissé un avis de {rating} étoiles.' },
  },
  REVIEW_REQUEST: {
    en: { title: 'How was your service?', body: 'Please rate your recent {serviceName} service and help others choose with confidence.' },
    rw: { title: 'Serivisi yagenze gute?', body: 'Tanga isuzuma rya serivisi ya {serviceName} uherutse kwakira, ufashe abandi guhitamo neza.' },
    fr: { title: 'Comment s’est passé le service ?', body: 'Évaluez votre service {serviceName} récent pour aider les autres à choisir en confiance.' },
  },
  PAYMENT_SUCCEEDED: {
    en: { title: 'Payment received', body: 'Payment of {amount} {currency} was successful.' },
    rw: { title: 'Kwishyura kwakiriwe', body: 'Kwishyura kwa {amount} {currency} kwagenze neza.' },
    fr: { title: 'Paiement reçu', body: 'Le paiement de {amount} {currency} a réussi.' },
  },
  PAYMENT_FAILED: {
    en: { title: 'Payment failed', body: 'Your payment of {amount} {currency} could not be completed.' },
    rw: { title: 'Kwishyura ntibyagenze', body: 'Kwishyura kwawe kwa {amount} {currency} ntibyagenze.' },
    fr: { title: 'Paiement échoué', body: 'Votre paiement de {amount} {currency} n’a pas abouti.' },
  },
  REFUND_COMPLETED: {
    en: { title: 'Refund completed', body: 'Your refund of {amount} {currency} was completed.' },
    rw: { title: 'Kugarirwa kwarangiriye', body: 'Kugarirwa kwawe kwa {amount} {currency} kwarangiriye.' },
    fr: { title: 'Remboursement effectué', body: 'Votre remboursement de {amount} {currency} a été effectué.' },
  },
  SUBSCRIPTION_EXPIRING: {
    en: { title: 'Subscription expiring', body: 'Your {planName} plan expires soon.' },
    rw: { title: 'Kwiyandikisha kugera ku iherezo', body: 'Gahunda yawe ya {planName} izagera ku iherezo vuba.' },
    fr: { title: 'Abonnement bientôt expiré', body: 'Votre abonnement {planName} expire bientôt.' },
  },
  SUBSCRIPTION_EXPIRED: {
    en: { title: 'Subscription expired', body: 'Your {planName} plan has expired.' },
    rw: { title: 'Kwiyandikisha byarangiye', body: 'Gahunda yawe ya {planName} yarangiye.' },
    fr: { title: 'Abonnement expiré', body: 'Votre abonnement {planName} a expiré.' },
  },
  VERIFICATION_UPDATED: {
    en: { title: 'Verification updated', body: 'Your verification status changed to {status}.' },
    rw: { title: 'Kumenyekanisha byahinduwe', body: 'Imiterere yukumenyekanisha yahindutse kuri {status}.' },
    fr: { title: 'Vérification mise à jour', body: 'Votre statut de vérification est passé à {status}.' },
  },
  ACCOUNT_WELCOME: {
    en: { title: 'Welcome to Bii LocalFinder', body: 'Your account is ready. Complete your profile to get started.' },
    rw: { title: 'Murakaza neza kuri Bii LocalFinder', body: 'Konte yawe yiteguye.uzuze umwirondoro wawe.' },
    fr: { title: 'Bienvenue sur Bii LocalFinder', body: 'Votre compte est prêt. Complétez votre profil.' },
  },
  ACCOUNT_VERIFIED: {
    en: { title: 'Account verified', body: 'Your account has been verified.' },
    rw: { title: 'Konte yemejwe', body: 'Konte yawe yemejwe.' },
    fr: { title: 'Compte vérifié', body: 'Votre compte a été vérifié.' },
  },
  PHONE_VERIFIED: {
    en: { title: 'Phone verified', body: 'Your phone number has been verified.' },
    rw: { title: 'Telefone yemejwe', body: 'Numero yawe ya telefone yemejwe.' },
    fr: { title: 'Téléphone vérifié', body: 'Votre numéro de téléphone a été vérifié.' },
  },
  PHONE_VERIFICATION_REMINDER: {
    en: { title: 'Verify your phone number', body: 'Verify your phone number to secure your account and receive important updates.' },
    rw: { title: 'Emeza numero ya telefone', body: 'Emeza numero ya telefone yawe kugira ngo ukingire konte yawe kandi wakire ubutumwa bwingenzi.' },
    fr: { title: 'Vérifiez votre numéro', body: 'Vérifiez votre numéro de téléphone pour sécuriser votre compte et recevoir les mises à jour importantes.' },
  },
  VERIFICATION_PENDING_REMINDER: {
    en: { title: 'Verification still pending', body: 'Your account verification is still incomplete. Submit the required details to build trust.' },
    rw: { title: 'Kugenzura kuracyategereje', body: 'Kugenzura konte yawe ntikurarangira. Ohereza ibisabwa kugira ngo wubake icyizere.' },
    fr: { title: 'Vérification en attente', body: 'La vérification de votre compte est encore incomplète. Envoyez les informations requises.' },
  },
  HIRE_ASKED: {
    en: { title: 'Did you hire {providerName}?', body: 'Tell us in the chat. When they confirm it, you can leave a review.' },
    rw: { title: 'Wahaye {providerName} akazi?', body: 'Tubwire mu kiganiro. Nabyemeza, uzashobora gutanga igitekerezo.' },
    fr: { title: 'Avez-vous engagé {providerName} ?', body: 'Dites-le dans la discussion. Après sa confirmation, vous pourrez laisser un avis.' },
  },
  HIRE_CLAIMED: {
    en: { title: 'Did you work for {clientName}?', body: '{clientName} says that you did this job. Confirm it, and they can leave you a review.' },
    rw: { title: 'Wakoreye {clientName}?', body: '{clientName} avuga ko wakoze aka kazi. Byemeze, kugira ngo agutangeho igitekerezo.' },
    fr: { title: 'Avez-vous travaillé pour {clientName} ?', body: '{clientName} dit que vous avez fait ce travail. Confirmez, et vous pourrez recevoir son avis.' },
  },
  HIRE_CONFIRMED: {
    en: { title: '{providerName} confirmed the job', body: 'You can leave a review now.' },
    rw: { title: '{providerName} yemeje akazi', body: 'Ubu ushobora gutanga igitekerezo.' },
    fr: { title: '{providerName} a confirmé le travail', body: 'Vous pouvez laisser un avis maintenant.' },
  },
  HIRE_DENIED: {
    en: { title: '{providerName} did not confirm the job', body: 'If this is not right, write to them in the chat.' },
    rw: { title: '{providerName} ntiyemeje akazi', body: 'Niba atari byo, mwandikire mu kiganiro.' },
    fr: { title: '{providerName} n’a pas confirmé le travail', body: 'Si ce n’est pas juste, écrivez-lui dans la discussion.' },
  },
  CHAT_NO_QUOTE_REMINDER: {
    en: { title: 'Send your price to {clientName}', body: 'You are talking, but there is no price yet. Send the price, date and place in the chat.' },
    rw: { title: 'Ohereza {clientName} igiciro', body: 'Muravugana, ariko nta giciro kiratangwa. Ohereza igiciro, itariki n’ahantu mu kiganiro.' },
    fr: { title: 'Envoyez votre prix à {clientName}', body: 'Vous discutez, mais il n’y a pas encore de prix. Envoyez le prix, la date et le lieu dans la discussion.' },
  },
  MESSAGE_UNREAD_REMINDER: {
    en: { title: 'Unread messages', body: 'You have unread messages waiting for your reply.' },
    rw: { title: 'Ubutumwa utarasoma', body: 'Ufite ubutumwa utarasoma butegereje igisubizo cyawe.' },
    fr: { title: 'Messages non lus', body: 'Vous avez des messages non lus en attente de réponse.' },
  },
  SERVICE_REQUEST_PENDING_REMINDER: {
    en: { title: 'Pending service request', body: 'A service request is still waiting for your response.' },
    rw: { title: 'Icyifuzo kirategereje', body: 'Icyifuzo cya serivisi kiracyategereje igisubizo cyawe.' },
    fr: { title: 'Demande en attente', body: 'Une demande de service attend toujours votre réponse.' },
  },
  SERVICE_REQUEST_SUBMITTED: {
    en: { title: 'Your request has been sent!', body: 'Your request for {serviceName} was submitted successfully. We are connecting it with suitable providers. Wait for a response; we will let you know when they reply.' },
    rw: { title: 'Icyifuzo cyawe cyoherejwe!', body: 'Icyifuzo cyawe cya {serviceName} cyoherejwe neza. Turimo kuguhuza n’abatanga serivisi bakwiye. Tegereza igisubizo; tuzakumenyesha nibagusubiza.' },
    fr: { title: 'Votre demande a été envoyée !', body: 'Votre demande de {serviceName} a bien été envoyée. Nous la transmettons aux prestataires adaptés. Attendez une réponse ; nous vous informerons dès qu’ils répondront.' },
  },
  FAVORITE_PROVIDER_UPDATE: {
    en: { title: 'A new service from {providerName}', body: '{providerName} added {serviceName}. See the new offering and details.' },
    rw: { title: 'Serivisi nshya ya {providerName}', body: '{providerName} yongeyeho {serviceName}. Reba amakuru yayo mashya.' },
    fr: { title: 'Un nouveau service de {providerName}', body: '{providerName} propose {serviceName}. Découvrez cette nouvelle offre.' },
  },
  PROVIDER_NEW_WORK: {
    en: { title: '{providerName} showed new work', body: '{workTitle}. Have a look at the photos.' },
    rw: { title: '{providerName} yerekanye akazi gashya', body: '{workTitle}. Reba amafoto.' },
    fr: { title: '{providerName} montre un nouveau travail', body: '{workTitle}. Regardez les photos.' },
  },
  BOOKING_ON_THE_WAY: {
    en: { title: '{providerName} is on the way', body: 'They should be there at about {arriveTime}.' },
    rw: { title: '{providerName} ari mu nzira', body: 'Azahagera hafi saa {arriveTime}.' },
    fr: { title: '{providerName} est en route', body: 'Arrivée vers {arriveTime}.' },
  },
  BOOKING_ARRIVED: {
    en: { title: '{providerName} has arrived', body: 'They are at the place of the job.' },
    rw: { title: '{providerName} yahageze', body: 'Ari aho akazi kari.' },
    fr: { title: '{providerName} est arrivé(e)', body: 'La personne est sur le lieu du travail.' },
  },
  BOOKING_REGULAR_ASKED: {
    en: { title: '{person} wants you regularly', body: '{serviceName}. See the days and answer.' },
    rw: { title: '{person} arashaka ko umukorera buri gihe', body: '{serviceName}. Reba iminsi usubize.' },
    fr: { title: '{person} veut vous réserver régulièrement', body: '{serviceName}. Regardez les jours et répondez.' },
  },
  BOOKING_REGULAR_YES: {
    en: { title: '{person} said yes', body: '{serviceName}. First visit: {when}.' },
    rw: { title: '{person} yabyemeye', body: '{serviceName}. Bwa mbere: {when}.' },
    fr: { title: '{person} a dit oui', body: '{serviceName}. Première visite : {when}.' },
  },
  BOOKING_REGULAR_NO: {
    en: { title: '{person} cannot come regularly', body: 'You can still ask for one job, or find someone else.' },
    rw: { title: '{person} ntashobora kuza buri gihe', body: 'Ushobora gusaba akazi kamwe, cyangwa ugashaka undi.' },
    fr: { title: '{person} ne peut pas venir régulièrement', body: 'Vous pouvez demander un seul travail, ou trouver quelqu’un d’autre.' },
  },
  BOOKING_REGULAR_STOPPED: {
    en: { title: 'A regular booking stopped', body: '{serviceName}, {person}. No new visits will be booked.' },
    rw: { title: 'Akazi ka buri gihe kahagaze', body: '{serviceName}, {person}. Nta yindi minsi izongerwaho.' },
    fr: { title: 'Une réservation régulière est arrêtée', body: '{serviceName}, {person}. Aucune nouvelle visite ne sera réservée.' },
  },
  BOOKING_VISIT_PLANNED: {
    en: { title: 'Next visit: {when}', body: '{serviceName}, {person}. You can still move it or skip it.' },
    rw: { title: 'Ubutaha: {when}', body: '{serviceName}, {person}. Ushobora kuyimura cyangwa kuyisimbuka.' },
    fr: { title: 'Prochaine visite : {when}', body: '{serviceName}, {person}. Vous pouvez encore la déplacer ou la sauter.' },
  },
  HOME_REMINDER: {
    en: { title: 'Time for: {reminderTitle}', body: 'You asked us to remind you. Find someone to do it.' },
    rw: { title: 'Igihe kirageze: {reminderTitle}', body: 'Wadusabye kukwibutsa. Shaka umuntu ubikora.' },
    fr: { title: 'C’est le moment : {reminderTitle}', body: 'Vous nous avez demandé de vous le rappeler. Trouvez quelqu’un pour le faire.' },
  },
  PAST_CLIENT_WROTE: {
    en: { title: 'A past client wrote about {providerName}', body: 'Check it. It shows on the page only after you say yes.' },
    rw: { title: 'Uwahoze ari umukiriya yanditse kuri {providerName}', body: 'Bigenzure. Bigaragara ku rupapuro ari uko ubyemeye.' },
    fr: { title: 'Un ancien client a écrit sur {providerName}', body: 'Vérifiez-le. Il s’affiche seulement après votre accord.' },
  },
  PAST_CLIENT_SHOWN: {
    en: { title: '{clientName} wrote about your work', body: 'Everyone can now read it on your page.' },
    rw: { title: '{clientName} yanditse ku kazi kawe', body: 'Ubu buri wese ashobora kubisoma ku rupapuro rwawe.' },
    fr: { title: '{clientName} a écrit sur votre travail', body: 'Tout le monde peut maintenant le lire sur votre page.' },
  },
  APP_FAULT: {
    en: { title: 'Something is broken: {fault}', body: 'Open the list of faults to see where it happens.' },
    rw: { title: 'Hari ikitagenda: {fault}', body: 'Fungura urutonde rw’amakosa urebe aho biba.' },
    fr: { title: 'Quelque chose ne marche pas : {fault}', body: 'Ouvrez la liste des pannes pour voir où.' },
  },
  PROMISE_ASKED: {
    en: { title: 'BII Promise: a client needs another provider', body: '{serviceName}. Open the list and call them.' },
    rw: { title: 'Isezerano rya BII: umukiriya akeneye undi utanga serivisi', body: '{serviceName}. Fungura urutonde, umuhamagare.' },
    fr: { title: 'Promesse BII : un client a besoin d’un autre prestataire', body: '{serviceName}. Ouvrez la liste et appelez-le.' },
  },
  PROMISE_ABOUT_YOU: {
    en: { title: 'Your client has a problem with this job: {serviceName}', body: 'They asked us for help. Write to them, or tell us your side.' },
    rw: { title: 'Umukiriya wawe afite ikibazo kuri uyu murimo: {serviceName}', body: 'Yadusabye ubufasha. Mwandikire, cyangwa utubwire uko byagenze.' },
    fr: { title: 'Votre client a un problème avec ce travail : {serviceName}', body: 'Il nous a demandé de l’aide. Écrivez-lui, ou donnez-nous votre version.' },
  },
  FIND_SOMEONE_ASKED: {
    en: { title: 'Someone needs help: {need}', body: 'They are in {place} and found nobody. Find a person and call them.' },
    rw: { title: 'Hari ukeneye ubufasha: {need}', body: 'Ari {place} kandi nta muntu yabonye. Shaka umuntu, hanyuma umuhamagare.' },
    fr: { title: 'Quelqu’un a besoin d’aide : {need}', body: 'Cette personne est à {place} et n’a trouvé personne. Trouvez quelqu’un et appelez-la.' },
  },
  PASSWORD_CHANGED: {
    en: { title: 'Password changed', body: 'Your password was changed. Contact support if this was not you.' },
    rw: { title: 'Ijambobanga ryahinduwe', body: 'Ijambobanga ryawe ryahinduwe. Hamagara ubufasha niba atari wowe.' },
    fr: { title: 'Mot de passe modifié', body: 'Votre mot de passe a été modifié. Contactez le support si ce n’était pas vous.' },
  },
  PASSWORD_RESET_REQUESTED: {
    en: { title: 'Password reset requested', body: 'A password reset was requested for your account.' },
    rw: { title: 'Gusubira ijambobanga byasabwe', body: 'Hari usaba gusubira ijambobanga rya konte yawe.' },
    fr: { title: 'Réinitialisation demandée', body: 'Une réinitialisation du mot de passe a été demandée.' },
  },
  NEW_LOGIN: {
    en: { title: 'New sign-in', body: 'Your account was signed in from {deviceName}.' },
    rw: { title: 'Kwinjira gushya', body: 'Konte yawe yinjiriwe kuri {deviceName}.' },
    fr: { title: 'Nouvelle connexion', body: 'Votre compte a été utilisé sur {deviceName}.' },
  },
  SECURITY_ALERT: {
    en: { title: 'Security alert', body: '{reason}' },
    rw: { title: 'Kumenyesha umutekano', body: '{reason}' },
    fr: { title: 'Alerte de sécurité', body: '{reason}' },
  },
};


// Swahili and Spanish copy. Kept separate from COPY so the original three
// languages stay reviewable in one block; translateNotification falls back to
// English when a type has not been translated yet.
const COPY_EXTRA: Partial<Record<NotificationType, Partial<Record<'sw' | 'es', Copy>>>> = {
  AGENCY_INVITATION: {
    sw: { title: 'Wakala anataka kufanya kazi nawe', body: '{agencyName} anataka kukutumia kazi. Fungua ukubali au ukatae.' },
    es: { title: 'Una agencia quiere trabajar contigo', body: '{agencyName} quiere enviarte trabajos. Abre para aceptar o rechazar.' },
  },
  JOB_PASSED_ON: {
    sw: { title: 'Kazi mpya kutoka {agencyName}', body: '{jobTitle}. Fungua ukubali au ukatae.' },
    es: { title: 'Nuevo trabajo de {agencyName}', body: '{jobTitle}. Abre para aceptar o rechazar.' },
  },
  NEW_SERVICE_REQUEST: {
    sw: { title: "Ombi jipya la huduma", body: "{clientName} sent a new {serviceName} request." },
    es: { title: "Nueva solicitud de servicio", body: "{clientName} envió una nueva solicitud {serviceName}." },
  },
  NEW_QUOTE: {
    sw: { title: "Ofa mpya ya bei", body: "Ofa ya bei ya {amount} {currency} inakungoja." },
    es: { title: "Nueva oferta de precio", body: "Una oferta de precio de {amount} {currency} te está esperando." },
  },
  QUOTE_ACCEPTED: {
    sw: { title: "Bei ilikubaliwa", body: "Bei ya {amount} {currency} ilikubaliwa. Kazi imethibitishwa." },
    es: { title: "Precio acordado", body: "Se acordó el precio de {amount} {currency}. El trabajo está reservado." },
  },
  QUOTE_REJECTED: {
    sw: { title: "Nukuu imekataliwa", body: "Nukuu yako imekataliwa. Unaweza kutuma mpya." },
    es: { title: "Cotización rechazada", body: "Su cotización fue rechazada. Puedes enviar uno nuevo." },
  },
  QUOTE_UPDATED: {
    sw: { title: "Ofa mpya ya bei", body: "Bei mpya ya {amount} {currency} ilipendekezwa." },
    es: { title: "Nueva oferta de precio", body: "Se sugirió un nuevo precio de {amount} {currency}." },
  },
  NEW_MESSAGE: {
    sw: { title: "Ujumbe mpya", body: "Una ujumbe mpya kutoka kwa {senderName}." },
    es: { title: "Nuevo mensaje", body: "Tienes un nuevo mensaje de {senderName}." },
  },
  BOOKING_CREATED: {
    sw: { title: "Bei ilikubaliwa", body: "Ulikubali {amount} {currency}. Kazi imethibitishwa." },
    es: { title: "Precio acordado", body: "Usted aceptó {amount} {currency}. El trabajo está reservado." },
  },
  BOOKING_REMINDER: {
    sw: { title: "Kikumbusho cha nafasi", body: "{serviceName}: {when}. Tazama maelezo au tuma ujumbe." },
    es: { title: "Recordatorio de reserva", body: "{serviceName}: {when}. Mira los detalles o envía un mensaje." },
  },
  BOOKING_PENDING_RESPONSE_REMINDER: {
    sw: { title: "Kuhifadhi kunahitaji jibu lako", body: "Nafasi ya {serviceName} bado inasubiri jibu lako." },
    es: { title: "La reserva necesita tu respuesta.", body: "Una reserva para {serviceName} todavía está esperando tu respuesta." },
  },
  BOOKING_CANCELLED: {
    sw: { title: "Uhifadhi umeghairiwa", body: "Uhifadhi ulighairiwa." },
    es: { title: "Reserva cancelada", body: "Se canceló una reserva." },
  },
  BOOKING_RESCHEDULED: {
    sw: { title: "Uhifadhi umeratibiwa upya", body: "Muda wako wa kuhifadhi umebadilika." },
    es: { title: "Reserva reprogramada", body: "La hora de tu reserva ha cambiado." },
  },
  NEW_REVIEW: {
    sw: { title: "Maoni mapya", body: "{reviewerName} aliacha ukaguzi wa nyota {rating}." },
    es: { title: "Nueva reseña", body: "{reviewerName} dejó una reseña de {rating} estrellas." },
  },
  REVIEW_REQUEST: {
    sw: { title: "Huduma yako ilikuwaje?", body: "Tafadhali kadiria huduma yako ya hivi majuzi {serviceName} na uwasaidie wengine kuchagua kwa kujiamini." },
    es: { title: "¿Cómo estuvo tu servicio?", body: "Califique su servicio {serviceName} reciente y ayude a otros a elegir con confianza." },
  },
  PAYMENT_SUCCEEDED: {
    sw: { title: "Malipo yamepokelewa", body: "Malipo ya {amount} {currency} yamefaulu." },
    es: { title: "Pago recibido", body: "El pago de {amount} {currency} fue exitoso." },
  },
  PAYMENT_FAILED: {
    sw: { title: "Malipo yameshindwa", body: "Malipo yako ya {amount} {currency} hayakuweza kukamilika." },
    es: { title: "Pago fallido", body: "Su pago de {amount} {currency} no se pudo completar." },
  },
  REFUND_COMPLETED: {
    sw: { title: "Urejeshaji wa pesa umekamilika", body: "Urejeshaji wako wa {amount} {currency} umekamilika." },
    es: { title: "Reembolso completado", body: "Se completó su reembolso de {amount} {currency}." },
  },
  SUBSCRIPTION_EXPIRING: {
    sw: { title: "Muda wa usajili unaisha", body: "Mpango wako wa {planName} utakwisha hivi karibuni." },
    es: { title: "Suscripción vencida", body: "Tu plan {planName} caduca pronto." },
  },
  SUBSCRIPTION_EXPIRED: {
    sw: { title: "Usajili umekwisha", body: "Mpango wako wa {planName} umekwisha." },
    es: { title: "Suscripción caducada", body: "Tu plan {planName} ha caducado." },
  },
  VERIFICATION_UPDATED: {
    sw: { title: "Uthibitishaji umesasishwa", body: "Hali yako ya uthibitishaji imebadilika hadi {status}." },
    es: { title: "Verificación actualizada", body: "Su estado de verificación cambió a {status}." },
  },
  ACCOUNT_WELCOME: {
    sw: { title: "Karibu kwenye Bii LocalFinder", body: "Akaunti yako iko tayari. Kamilisha wasifu wako ili kuanza." },
    es: { title: "Bienvenido a Bii LocalFinder", body: "Tu cuenta está lista. Complete su perfil para comenzar." },
  },
  ACCOUNT_VERIFIED: {
    sw: { title: "Akaunti imethibitishwa", body: "Akaunti yako imethibitishwa." },
    es: { title: "Cuenta verificada", body: "Su cuenta ha sido verificada." },
  },
  PHONE_VERIFIED: {
    sw: { title: "Simu imethibitishwa", body: "Nambari yako ya simu imethibitishwa." },
    es: { title: "Teléfono verificado", body: "Su número de teléfono ha sido verificado." },
  },
  PHONE_VERIFICATION_REMINDER: {
    sw: { title: "Thibitisha nambari yako ya simu", body: "Thibitisha nambari yako ya simu ili kulinda akaunti yako na kupokea masasisho muhimu." },
    es: { title: "Verifica tu número de teléfono", body: "Verifique su número de teléfono para proteger su cuenta y recibir actualizaciones importantes." },
  },
  VERIFICATION_PENDING_REMINDER: {
    sw: { title: "Uthibitishaji bado unasubiri", body: "Uthibitishaji wa akaunti yako bado haujakamilika. Wasilisha maelezo yanayohitajika ili kujenga uaminifu." },
    es: { title: "Verificación aún pendiente", body: "La verificación de tu cuenta aún está incompleta. Envíe los detalles requeridos para generar confianza." },
  },
  HIRE_ASKED: {
    sw: { title: 'Je, ulimpa {providerName} kazi?', body: 'Tuambie kwenye mazungumzo. Akithibitisha, unaweza kuandika maoni.' },
    es: { title: '¿Contrataste a {providerName}?', body: 'Dínoslo en el chat. Cuando lo confirme, podrás dejar una reseña.' },
  },
  HIRE_CLAIMED: {
    sw: { title: 'Je, ulimfanyia {clientName} kazi?', body: '{clientName} anasema ulifanya kazi hii. Thibitisha, ili aweze kukuandikia maoni.' },
    es: { title: '¿Trabajaste para {clientName}?', body: '{clientName} dice que hiciste este trabajo. Confírmalo y podrá dejarte una reseña.' },
  },
  HIRE_CONFIRMED: {
    sw: { title: '{providerName} amethibitisha kazi', body: 'Sasa unaweza kuandika maoni.' },
    es: { title: '{providerName} confirmó el trabajo', body: 'Ya puedes dejar una reseña.' },
  },
  HIRE_DENIED: {
    sw: { title: '{providerName} hakuthibitisha kazi', body: 'Kama si sahihi, mwandikie kwenye mazungumzo.' },
    es: { title: '{providerName} no confirmó el trabajo', body: 'Si no es correcto, escríbele en el chat.' },
  },
  CHAT_NO_QUOTE_REMINDER: {
    sw: { title: 'Tuma bei yako kwa {clientName}', body: 'Mnazungumza, lakini bado hakuna bei. Tuma bei, tarehe na mahali kwenye mazungumzo.' },
    es: { title: 'Envía tu precio a {clientName}', body: 'Están hablando, pero aún no hay precio. Envía el precio, la fecha y el lugar en el chat.' },
  },
  MESSAGE_UNREAD_REMINDER: {
    sw: { title: "Ujumbe ambao haujasomwa", body: "Una ujumbe ambao haujasomwa unasubiri jibu lako." },
    es: { title: "Mensajes no leídos", body: "Tienes mensajes sin leer esperando tu respuesta." },
  },
  SERVICE_REQUEST_PENDING_REMINDER: {
    sw: { title: "Ombi la huduma linalosubiri", body: "Ombi la huduma bado linasubiri jibu lako." },
    es: { title: "Solicitud de servicio pendiente", body: "Una solicitud de servicio aún está esperando su respuesta." },
  },
  SERVICE_REQUEST_SUBMITTED: {
    sw: { title: "Ombi lako limetumwa!", body: "Ombi lako la {serviceName} limewasilishwa. Tunaiunganisha na watoa huduma wanaofaa. Subiri jibu; tutawajulisha watakapojibu." },
    es: { title: "¡Tu solicitud ha sido enviada!", body: "Su solicitud de {serviceName} se envió correctamente. Lo estamos conectando con proveedores adecuados. Espere una respuesta; Te avisaremos cuando respondan." },
  },
  FAVORITE_PROVIDER_UPDATE: {
    sw: { title: "Huduma mpya kutoka {providerName}", body: "{providerName} imeongezwa {serviceName}. Tazama toleo jipya na maelezo." },
    es: { title: "Un nuevo servicio de {providerName}", body: "{providerName} agregó {serviceName}. Vea la nueva oferta y los detalles." },
  },
  PROVIDER_NEW_WORK: {
    sw: { title: '{providerName} ameonyesha kazi mpya', body: '{workTitle}. Tazama picha.' },
    es: { title: '{providerName} muestra un trabajo nuevo', body: '{workTitle}. Mira las fotos.' },
  },
  BOOKING_ON_THE_WAY: {
    sw: { title: '{providerName} yuko njiani', body: 'Atafika karibu saa {arriveTime}.' },
    es: { title: '{providerName} está en camino', body: 'Llegará a eso de las {arriveTime}.' },
  },
  BOOKING_ARRIVED: {
    sw: { title: '{providerName} amefika', body: 'Yuko mahali pa kazi.' },
    es: { title: '{providerName} ha llegado', body: 'Está en el lugar del trabajo.' },
  },
  BOOKING_REGULAR_ASKED: {
    sw: { title: '{person} anakuhitaji mara kwa mara', body: '{serviceName}. Tazama siku kisha ujibu.' },
    es: { title: '{person} te quiere de forma regular', body: '{serviceName}. Mira los días y responde.' },
  },
  BOOKING_REGULAR_YES: {
    sw: { title: '{person} amekubali', body: '{serviceName}. Mara ya kwanza: {when}.' },
    es: { title: '{person} dijo que sí', body: '{serviceName}. Primera visita: {when}.' },
  },
  BOOKING_REGULAR_NO: {
    sw: { title: '{person} hawezi kuja mara kwa mara', body: 'Bado unaweza kuomba kazi moja, au kutafuta mwingine.' },
    es: { title: '{person} no puede venir de forma regular', body: 'Puedes pedir un solo trabajo o buscar a otra persona.' },
  },
  BOOKING_REGULAR_STOPPED: {
    sw: { title: 'Kazi ya mara kwa mara imesimama', body: '{serviceName}, {person}. Hakuna ziara mpya zitakazowekwa.' },
    es: { title: 'Una reserva regular terminó', body: '{serviceName}, {person}. No se reservarán más visitas.' },
  },
  BOOKING_VISIT_PLANNED: {
    sw: { title: 'Ziara ijayo: {when}', body: '{serviceName}, {person}. Bado unaweza kuihamisha au kuiruka.' },
    es: { title: 'Próxima visita: {when}', body: '{serviceName}, {person}. Todavía puedes moverla o saltarla.' },
  },
  HOME_REMINDER: {
    sw: { title: 'Wakati umefika: {reminderTitle}', body: 'Ulituomba tukukumbushe. Tafuta mtu wa kuifanya.' },
    es: { title: 'Es hora de: {reminderTitle}', body: 'Nos pediste que te lo recordáramos. Busca a alguien que lo haga.' },
  },
  PAST_CLIENT_WROTE: {
    sw: { title: 'Mteja wa zamani ameandika kuhusu {providerName}', body: 'Kagua. Itaonekana kwenye ukurasa baada ya wewe kukubali tu.' },
    es: { title: 'Un cliente anterior escribió sobre {providerName}', body: 'Revísalo. Solo se muestra cuando dices que sí.' },
  },
  PAST_CLIENT_SHOWN: {
    sw: { title: '{clientName} ameandika kuhusu kazi yako', body: 'Sasa kila mtu anaweza kuisoma kwenye ukurasa wako.' },
    es: { title: '{clientName} escribió sobre tu trabajo', body: 'Ahora todos pueden leerlo en tu página.' },
  },
  APP_FAULT: {
    sw: { title: 'Kuna kitu kimeharibika: {fault}', body: 'Fungua orodha ya hitilafu uone inapotokea.' },
    es: { title: 'Algo no funciona: {fault}', body: 'Abre la lista de fallos para ver dónde ocurre.' },
  },
  PROMISE_ASKED: {
    sw: { title: 'Ahadi ya BII: mteja anahitaji mtoa huduma mwingine', body: '{serviceName}. Fungua orodha umpigie simu.' },
    es: { title: 'Promesa BII: un cliente necesita otro proveedor', body: '{serviceName}. Abre la lista y llámale.' },
  },
  PROMISE_ABOUT_YOU: {
    sw: { title: 'Mteja wako ana tatizo na kazi hii: {serviceName}', body: 'Ametuomba msaada. Mwandikie, au tuambie upande wako.' },
    es: { title: 'Tu cliente tiene un problema con este trabajo: {serviceName}', body: 'Nos pidió ayuda. Escríbele o cuéntanos tu versión.' },
  },
  FIND_SOMEONE_ASKED: {
    sw: { title: 'Mtu anahitaji msaada: {need}', body: 'Yuko {place} na hakupata mtu. Tafuta mtu kisha umpigie simu.' },
    es: { title: 'Alguien necesita ayuda: {need}', body: 'Está en {place} y no encontró a nadie. Busca a alguien y llámale.' },
  },
  PASSWORD_CHANGED: {
    sw: { title: "Nenosiri limebadilishwa", body: "Nenosiri lako lilibadilishwa. Wasiliana na usaidizi kama huyu si wewe." },
    es: { title: "Contraseña cambiada", body: "Su contraseña fue cambiada. Póngase en contacto con el soporte si no era usted." },
  },
  PASSWORD_RESET_REQUESTED: {
    sw: { title: "Ombi la kuweka upya nenosiri limeombwa", body: "Uwekaji upya nenosiri uliombwa kwa akaunti yako." },
    es: { title: "Restablecimiento de contraseña solicitado", body: "Se solicitó un restablecimiento de contraseña para su cuenta." },
  },
  NEW_LOGIN: {
    sw: { title: "Kuingia kupya", body: "Akaunti yako imeingia kutoka {deviceName}." },
    es: { title: "Nuevo inicio de sesión", body: "Su cuenta inició sesión desde {deviceName}." },
  },
  SECURITY_ALERT: {
    sw: { title: "Tahadhari ya usalama", body: "{reason}" },
    es: { title: "Alerta de seguridad", body: "{reason}" },
  },
};

export function localeOf(value?: string | null): NotificationLocale {
  return value === 'rw' || value === 'fr' || value === 'sw' || value === 'es' ? value : 'en';
}

/** Undefined when a word is missing: people must never read "{clientName}". */
function interpolate(template: string, data: Record<string, unknown> | undefined): string | undefined {
  let whole = true;
  const text = template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = data?.[key];
    if (value === undefined || value === null || value === '') whole = false;
    // 60000 is hard to read: 60,000.
    if (key === 'amount' && whole && Number.isFinite(Number(value))) return Number(value).toLocaleString('en-US');
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  });
  return whole ? text : undefined;
}

/** For a phone or computer whose name the browser does not tell. */
const NEW_DEVICE: Record<NotificationLocale, string> = {
  en: 'a new device',
  rw: 'gikoresho gishya',
  fr: 'un nouvel appareil',
  sw: 'kifaa kipya',
  es: 'un dispositivo nuevo',
};

/** A chat without a price, to the client. The provider's words are in COPY. */
const ASK_FOR_PRICE: Record<NotificationLocale, { title: string; body: string }> = {
  en: { title: 'No price yet from {providerName}', body: 'Ask for a written price in the chat. When you accept it, your booking is made.' },
  rw: { title: '{providerName} ntaraguha igiciro', body: 'Musabe igiciro cyanditse mu kiganiro. Nucyemera, gahunda yawe ihita ikorwa.' },
  fr: { title: 'Pas encore de prix de {providerName}', body: 'Demandez un prix écrit dans la discussion. Quand vous l’acceptez, votre réservation est faite.' },
  sw: { title: 'Bado hakuna bei kutoka kwa {providerName}', body: 'Omba bei iliyoandikwa kwenye mazungumzo. Ukiikubali, uhifadhi wako unafanyika.' },
  es: { title: '{providerName} aún no te ha dado un precio', body: 'Pide un precio por escrito en el chat. Cuando lo aceptes, tu reserva queda hecha.' },
};

/** A new request of someone who cannot wait. */
const NEEDED_NOW: Record<NotificationLocale, { title: string; body: string }> = {
  en: { title: '{serviceName} needed now', body: '{clientName} needs someone now. Send your price quickly.' },
  rw: { title: 'Barakeneye {serviceName} nonaha', body: '{clientName} akeneye umuntu nonaha. Ohereza igiciro cyawe vuba.' },
  fr: { title: '{serviceName} : besoin maintenant', body: '{clientName} a besoin de quelqu’un maintenant. Envoyez vite votre prix.' },
  sw: { title: '{serviceName} inahitajika sasa', body: '{clientName} anahitaji mtu sasa. Tuma bei yako haraka.' },
  es: { title: '{serviceName}: lo necesitan ahora', body: '{clientName} necesita a alguien ahora. Envía tu precio rápido.' },
};

/** We finished setup for a provider who asked for help. */
const SETUP_DONE: Record<NotificationLocale, { title: string; body: string }> = {
  en: { title: 'Your page is online', body: 'We finished your setup with what you told us. Check your services and prices, and add photos of your work.' },
  rw: { title: 'Urupapuro rwawe ruri ku murongo', body: 'Twujuje konti yawe dukurikije ibyo watubwiye. Reba serivisi n’ibiciro byawe, wongereho amafoto y’akazi kawe.' },
  fr: { title: 'Votre page est en ligne', body: 'Nous avons terminé votre profil avec ce que vous nous avez dit. Vérifiez vos services et vos prix, et ajoutez des photos de votre travail.' },
  sw: { title: 'Ukurasa wako uko mtandaoni', body: 'Tumekamilisha wasifu wako kwa yale uliyotuambia. Angalia huduma na bei zako, na uongeze picha za kazi yako.' },
  es: { title: 'Tu página está en línea', body: 'Terminamos tu perfil con lo que nos dijiste. Revisa tus servicios y precios, y añade fotos de tu trabajo.' },
};

export function translateNotification(input: NotificationCopyInput): { title: string; body?: string } {
  // An admin wrote this one in full.
  if (input.data?.broadcastId) return { title: input.title, body: input.body };
  const locale = localeOf(input.locale);
  const special =
    input.type === 'NEW_SERVICE_REQUEST' && input.data?.urgent
      ? NEEDED_NOW
      : input.type === 'CHAT_NO_QUOTE_REMINDER' && input.data?.audience === 'CLIENT'
        ? ASK_FOR_PRICE
        : input.type === 'SYSTEM_ANNOUNCEMENT' && input.data?.setupDone
          ? SETUP_DONE
          : undefined;
  const entry = special?.[locale] ?? COPY[input.type]?.[locale] ?? COPY_EXTRA[input.type]?.[locale as 'sw' | 'es'];
  if (!entry) return { title: input.title, body: input.body };
  const data = input.data?.deviceName === 'a new device' ? { ...input.data, deviceName: NEW_DEVICE[locale] } : input.data;
  return {
    title: interpolate(entry.title, data) ?? input.title,
    body: interpolate(entry.body, data) ?? input.body,
  };
}
