import { NotificationType, UserRole } from '@prisma/client';
import { NotificationLocale, localeOf } from './notification-templates';
import { notificationLink } from './notification-links';
import { emailWebBaseUrl } from '../common/utils/email-web-url';

export interface NotificationAction {
  id: ActionId;
  label: string;
  href: string;
}

const LABELS = {
  request: { en: 'See request', rw: 'Reba icyifuzo', fr: 'Voir la demande', sw: 'Tazama ombi', es: 'Ver solicitud' },
  price: { en: 'See the price', rw: 'Reba igiciro', fr: 'Voir le prix', sw: 'Tazama bei', es: 'Ver el precio' },
  reply: { en: 'Reply', rw: 'Subiza', fr: 'Répondre', sw: 'Jibu', es: 'Responder' },
  booking: { en: 'See booking', rw: 'Reba gahunda', fr: 'Voir la réservation', sw: 'Tazama nafasi', es: 'Ver reserva' },
  message: { en: 'Send message', rw: 'Andika ubutumwa', fr: 'Envoyer un message', sw: 'Tuma ujumbe', es: 'Enviar mensaje' },
  rate: { en: 'Rate the job', rw: 'Tanga amanota', fr: 'Noter le travail', sw: 'Kadiria kazi', es: 'Valorar el trabajo' },
  profile: { en: 'See profile', rw: 'Reba umwirondoro', fr: 'Voir le profil', sw: 'Tazama wasifu', es: 'Ver perfil' },
  look: { en: 'Have a look', rw: 'Reba', fr: 'Regarder', sw: 'Angalia', es: 'Echar un vistazo' },
  again: { en: 'Ask again', rw: 'Ongera usabe', fr: 'Redemander', sw: 'Omba tena', es: 'Pedir otra vez' },
  find: { en: 'Find someone', rw: 'Shaka umuntu', fr: 'Trouver quelqu’un', sw: 'Tafuta mtu', es: 'Buscar a alguien' },
  todo: { en: 'Do it now', rw: 'Bikore ubu', fr: 'Le faire maintenant', sw: 'Fanya sasa', es: 'Hacerlo ahora' },
  results: { en: 'See results', rw: 'Reba ibyavuyemo', fr: 'Voir les résultats', sw: 'Tazama matokeo', es: 'Ver resultados' },
  fewer: { en: 'Fewer of these', rw: 'Gabanya ubu butumwa', fr: 'Moins de messages', sw: 'Punguza hizi', es: 'Menos de estos' },
} satisfies Record<string, Record<NotificationLocale, string>>;

export type ActionId = keyof typeof LABELS;

/** The first one opens the message itself; the second is the other likely wish. */
const ACTIONS: Partial<Record<NotificationType, ActionId[]>> = {
  NEW_SERVICE_REQUEST: ['request'],
  SERVICE_REQUEST_PENDING_REMINDER: ['request'],
  SERVICE_REQUEST_SUBMITTED: ['request'],
  NEW_QUOTE: ['price', 'message'],
  QUOTE_UPDATED: ['price', 'message'],
  OFFER_WAITING: ['price', 'message'],
  QUOTE_ACCEPTED: ['booking', 'message'],
  NEW_MESSAGE: ['reply'],
  MESSAGE_UNREAD_REMINDER: ['reply'],
  CHAT_NO_QUOTE_REMINDER: ['reply'],
  HIRE_ASKED: ['reply'],
  HIRE_CLAIMED: ['reply'],
  HIRE_CONFIRMED: ['rate'],
  HIRE_DENIED: ['reply'],
  BOOKING_CREATED: ['booking', 'message'],
  BOOKING_UPDATED: ['booking', 'message'],
  BOOKING_RESCHEDULED: ['booking', 'message'],
  BOOKING_REMINDER: ['booking', 'message'],
  BOOKING_PENDING_RESPONSE_REMINDER: ['booking', 'message'],
  BOOKING_STARTED: ['booking'],
  BOOKING_ON_THE_WAY: ['booking', 'message'],
  BOOKING_ARRIVED: ['booking'],
  BOOKING_REGULAR_ASKED: ['booking'],
  BOOKING_REGULAR_YES: ['booking'],
  BOOKING_REGULAR_NO: ['booking'],
  BOOKING_REGULAR_STOPPED: ['booking'],
  BOOKING_VISIT_PLANNED: ['booking'],
  BOOKING_COMPLETED: ['booking'],
  BOOKING_CANCELLED: ['booking'],
  REVIEW_REQUEST: ['rate'],
  NEW_REVIEW: ['look'],
  FAVORITE_PROVIDER_AVAILABLE: ['profile', 'fewer'],
  FAVORITE_PROVIDER_UPDATE: ['look', 'fewer'],
  NEW_PROVIDER_MATCH: ['look', 'fewer'],
  SERVICE_DISCOVERY_SUMMARY: ['look', 'fewer'],
  ENGAGEMENT_REENGAGEMENT: ['look', 'fewer'],
  BOOK_AGAIN: ['again', 'profile'],
  FIRST_REQUEST_TIP: ['find', 'fewer'],
  PROVIDER_NEW_WORK: ['look', 'fewer'],
  HOME_REMINDER: ['find', 'fewer'],
  PROVIDER_TIP: ['todo', 'fewer'],
  PROFILE_INCOMPLETE_REMINDER: ['todo', 'fewer'],
  PROVIDER_DEMAND: ['request', 'fewer'],
  PROVIDER_PERFORMANCE_SUMMARY: ['results', 'fewer'],
  SERVICE_INFORMATION_REMINDER: ['todo'],
};

/** The buttons under a message, in the reader's language. */
export function notificationActions(
  type: NotificationType,
  data: Record<string, unknown> | undefined,
  role: UserRole | undefined,
  locale: string | null | undefined,
): NotificationAction[] {
  const base = emailWebBaseUrl();
  const main = notificationLink(type, data, role).href;
  const text = (key: string) => (typeof data?.[key] === 'string' && data[key] ? (data[key] as string) : undefined);
  const hrefs: Partial<Record<ActionId, string | undefined>> = {
    message: text('chatId') && `${base}/messages/${text('chatId')}`,
    fewer: `${base}/settings/notifications`,
    ...(type === 'BOOK_AGAIN' ? { profile: text('providerId') && `${base}/providers/${text('providerId')}` } : {}),
  };
  return (ACTIONS[type] ?? []).flatMap((id, index) => {
    const href = index === 0 ? main : hrefs[id];
    return href ? [{ id, label: LABELS[id][localeOf(locale)], href }] : [];
  });
}

/** Where a phone files a message, so its owner can silence ideas and keep jobs. */
export function phoneChannel(type: NotificationType, category: string): 'jobs' | 'messages' | 'ideas' | 'account' {
  if (category === 'MESSAGES') return 'messages';
  if (category === 'DISCOVERY') return 'ideas';
  return ['QUOTES', 'BOOKINGS', 'REVIEWS'].includes(category) ? 'jobs' : 'account';
}
