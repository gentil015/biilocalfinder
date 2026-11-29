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
