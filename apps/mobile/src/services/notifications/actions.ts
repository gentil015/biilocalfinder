import type { AppLocale } from '@/src/i18n/messages';

type Words = Record<AppLocale, string>;

/** The same ids and words as notification-actions.ts in the API. */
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
} satisfies Record<string, Words>;

type ActionId = keyof typeof LABELS;

/** Every set of buttons the API can ask for; its name is the ids joined by "_". */
const SETS: ActionId[][] = [
  ['request'], ['request', 'fewer'],
  ['price'], ['price', 'message'],
  ['reply'],
  ['booking'], ['booking', 'message'],
  ['rate'],
  ['profile', 'fewer'],
  ['look'], ['look', 'fewer'],
  ['again'], ['again', 'profile'],
  ['find', 'fewer'],
  ['todo'], ['todo', 'fewer'],
  ['results', 'fewer'],
];

export const buttonSets = (locale: AppLocale) =>
  SETS.map((ids) => ({ name: ids.join('_'), buttons: ids.map((id) => ({ id, label: LABELS[id][locale] })) }));

/** Android shows these names in the phone's settings, where each can be silenced. */
export const phoneChannels = (locale: AppLocale) =>
  [
    { id: 'jobs', important: true, name: { en: 'Jobs and prices', rw: 'Akazi n’ibiciro', fr: 'Travaux et prix', sw: 'Kazi na bei', es: 'Trabajos y precios' } },
    { id: 'messages', important: true, name: { en: 'Messages', rw: 'Ubutumwa', fr: 'Messages', sw: 'Ujumbe', es: 'Mensajes' } },
    { id: 'ideas', important: false, name: { en: 'Ideas and tips', rw: 'Ibitekerezo n’inama', fr: 'Idées et conseils', sw: 'Mawazo na vidokezo', es: 'Ideas y consejos' } },
    { id: 'account', important: true, name: { en: 'Account and security', rw: 'Konti n’umutekano', fr: 'Compte et sécurité', sw: 'Akaunti na usalama', es: 'Cuenta y seguridad' } },
  ].map(({ name, ...channel }) => ({ ...channel, name: (name as Words)[locale] }));

/** The page behind the button that was pressed, or behind the message itself. */
export function pressedUrl(actionIdentifier: string, data: Record<string, unknown>): string | null {
  const actions = Array.isArray(data.actions) ? (data.actions as { id?: string; href?: string }[]) : [];
  const pressed = actions.find((action) => action?.id === actionIdentifier)?.href;
  if (typeof pressed === 'string') return pressed;
  return typeof data.url === 'string' ? data.url : null;
}
