import { NotificationType } from '@prisma/client';

export type NotificationLocale = 'en' | 'rw' | 'fr';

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

const COPY: Partial<Record<NotificationType, Record<NotificationLocale, Copy>>> = {
  NEW_SERVICE_REQUEST: {
    en: { title: 'New service request', body: '{clientName} sent a new {serviceName} request.' },
    rw: { title: 'Icyifuzo gishya', body: '{clientName} yohereje icyifuzo gishya cya {serviceName}.' },
    fr: { title: 'Nouvelle demande de service', body: '{clientName} a envoyé une demande pour {serviceName}.' },
  },
  NEW_QUOTE: {
    en: { title: 'New price offer', body: 'A price offer of {amount} {currency} is waiting for you.' },
    rw: { title: 'Igitaramo gishya cyigiciro', body: 'Igitaramo cyigiciro cya {amount} {currency} kiri hano.' },
    fr: { title: 'Nouvelle offre de prix', body: 'Une offre de {amount} {currency} vous attend.' },
  },
  QUOTE_ACCEPTED: {
    en: { title: 'Price agreed', body: 'The price of {amount} {currency} was agreed. The booking is ready to confirm.' },
    rw: { title: 'Igiciro cyemejwe', body: 'Igiciro cya {amount} {currency} cyemejwe. Ubukode bwiteguye kwemezwa.' },
    fr: { title: 'Prix convenu', body: 'Le prix de {amount} {currency} a été convenu. La réservation est prête à être confirmée.' },
  },
  QUOTE_REJECTED: {
    en: { title: 'Quote declined', body: 'Your quote was declined. You can send a new one.' },
    rw: { title: 'Igiciro ntacyemewe', body: 'Igiciro cyawe nticyemewe. Ushobora kohereza gishya.' },
    fr: { title: 'Devis refusé', body: 'Votre devis a été refusé. Vous pouvez en envoyer un nouveau.' },
  },
  QUOTE_UPDATED: {
    en: { title: 'New price offer', body: 'A new price of {amount} {currency} was suggested.' },
    rw: { title: 'Igitaramo gishya cyigiciro', body: 'Igiciro gishya cya {amount} {currency} cyasabwe.' },
    fr: { title: 'Nouvelle offre de prix', body: 'Un nouveau prix de {amount} {currency} a été proposé.' },
  },
  NEW_MESSAGE: {
    en: { title: 'New message', body: 'You have a new message from {senderName}.' },
    rw: { title: 'Ubutumwa bushya', body: 'Ufite ubutumwa bushya buturuka kuri {senderName}.' },
    fr: { title: 'Nouveau message', body: 'Vous avez un nouveau message de {senderName}.' },
  },
  BOOKING_CREATED: {
    en: { title: 'Price agreed', body: 'You agreed to {amount} {currency}. Confirm the booking when you are ready.' },
    rw: { title: 'Igiciro cyemejwe', body: 'Wemeje {amount} {currency}. Emeza ubukode igihe ubishaka.' },
    fr: { title: 'Prix convenu', body: 'Vous avez accepté {amount} {currency}. Confirmez la réservation quand vous le souhaitez.' },
  },
  BOOKING_REMINDER: {
    en: { title: 'Booking reminder', body: 'Your {serviceName} booking is coming up soon.' },
    rw: { title: 'Kwibutsa ubukode', body: 'Ubukode bwawe bwa {serviceName} bugiye kuba vuba.' },
    fr: { title: 'Rappel de réservation', body: 'Votre réservation {serviceName} approche.' },
  },
  BOOKING_PENDING_RESPONSE_REMINDER: {
    en: { title: 'Booking needs your response', body: 'A booking for {serviceName} is still waiting for your response.' },
    rw: { title: 'Ubukode burategereje igisubizo', body: 'Ubukode bwa {serviceName} buracyategereje igisubizo cyawe.' },
    fr: { title: 'Réservation en attente de réponse', body: 'Une réservation pour {serviceName} attend toujours votre réponse.' },
  },
  BOOKING_CANCELLED: {
    en: { title: 'Booking cancelled', body: 'A booking was cancelled.' },
    rw: { title: 'Ubukode bwahagaritswe', body: 'Ubukode burahagaritswe.' },
    fr: { title: 'Réservation annulée', body: 'Une réservation a été annulée.' },
  },
  BOOKING_RESCHEDULED: {
    en: { title: 'Booking rescheduled', body: 'Your booking time has changed.' },
    rw: { title: 'Ubukode bwimuriwe', body: 'Igihe cyubukode bwawe cyarahindutse.' },
    fr: { title: 'Réservation déplacée', body: 'L’heure de votre réservation a changé.' },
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
  PROFILE_INCOMPLETE_REMINDER: {
    en: { title: 'Complete your profile', body: 'Finish your profile so customers can trust and contact you more easily.' },
    rw: { title: 'Uzuza umwirondoro wawe', body: 'Uzuza umwirondoro wawe kugira ngo abakiriya bakwizere kandi bakuvugishe byoroshye.' },
    fr: { title: 'Complétez votre profil', body: 'Complétez votre profil pour inspirer confiance et faciliter les contacts.' },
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
  SYSTEM_ANNOUNCEMENT: {
    en: { title: 'Announcement', body: '{message}' },
    rw: { title: 'Itangazo', body: '{message}' },
    fr: { title: 'Annonce', body: '{message}' },
  },
  MAINTENANCE_SCHEDULED: {
    en: { title: 'Scheduled maintenance', body: 'Bii LocalFinder will be unavailable during {window}.' },
    rw: { title: 'Kubungabunga byateguwe', body: 'Bii LocalFinder ntabizaboneka muri {window}.' },
    fr: { title: 'Maintenance planifiée', body: 'Bii LocalFinder sera indisponible pendant {window}.' },
  },
  POLICY_UPDATE: {
    en: { title: 'Policy update', body: 'We updated our {policyName}. Review the latest terms.' },
    rw: { title: 'Ihinduka rya politiki', body: 'Twahinduye {policyName}. Subiriza amategeko mashya.' },
    fr: { title: 'Mise à jour de politique', body: 'Nous avons mis à jour {policyName}. Consultez les conditions.' },
  },
  FEATURE_AVAILABLE: {
    en: { title: 'New feature available', body: '{featureName} is now available.' },
    rw: { title: 'Ikintu gishya kirahari', body: '{featureName} ubu irahari.' },
    fr: { title: 'Nouvelle fonctionnalité', body: '{featureName} est maintenant disponible.' },
  },
};

function localeOf(value?: string | null): NotificationLocale {
  return value === 'rw' || value === 'fr' ? value : 'en';
}

function interpolate(template: string, data: Record<string, unknown> | undefined): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = data?.[key];
    if (value === undefined || value === null || value === '') {
      return match;
    }
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  });
}

export function translateNotification(input: NotificationCopyInput): { title: string; body?: string } {
  const locale = localeOf(input.locale);
  const entry = COPY[input.type]?.[locale];
  if (!entry) return { title: input.title, body: input.body };
  return {
    title: interpolate(entry.title, input.data),
    body: interpolate(entry.body, input.data),
  };
}
