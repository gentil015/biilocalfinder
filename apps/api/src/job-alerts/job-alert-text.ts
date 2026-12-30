import { localeOf, type NotificationLocale } from '../notifications/notification-templates';

type Texts = {
  /** The day when the client gave none. */
  soon: string;
  /** The client cannot wait. */
  now: string;
  sms: (service: string, where: string, link: string) => string;
  askPrice: (service: string) => string;
  sent: (price: string, service: string) => string;
  declined: string;
  closed: string;
  /** We did not understand. */
  help: string;
  noPrice: string;
  stopped: string;
  started: string;
  failed: string;
};

// The SMS uses only letters of the basic SMS alphabet: one other sign halves
// its length and doubles its price. The WhatsApp texts can use any letter.
const TEXT: Record<NotificationLocale, Texts> = {
  en: {
    soon: 'day to agree',
    now: 'NOW',
    sms: (service, where, link) => `BII: new job. ${service}, ${where}. Say yes with your price, or no: ${link}`,
    askPrice: (service) => `Good. What is your price in RWF for ${service}? Write only the number, for example 45000.`,
    sent: (price, service) => `Sent. The client sees your price of ${price} for ${service}. We tell you when they answer.`,
    declined: 'OK, we took this job off your list.',
    closed: 'This job is no longer open.',
    help: 'Press Accept or Decline under a job. After Accept, write your price, for example 45000. To stop these messages, write STOP.',
    noPrice: 'Write only the price in RWF, for example 45000.',
    stopped: 'You get no more jobs here. You still see them on BII LocalFinder. To start again, write START.',
    started: 'Done. We send you new jobs here again.',
    failed: 'We could not send your answer. Open the job here:',
  },
  rw: {
    soon: 'umunsi muzawumvikanaho',
    now: 'NONAHA',
    sms: (service, where, link) => `BII: akazi gashya. ${service}, ${where}. Emera utange igiciro, cyangwa wange: ${link}`,
    askPrice: (service) => `Ni byiza. Igiciro cyawe ni angahe mu mafaranga (RWF) kuri ${service}? Andika umubare gusa, urugero 45000.`,
    sent: (price, service) => `Byoherejwe. Umukiriya abona igiciro cyawe cya ${price} kuri ${service}. Tuzakubwira nasubiza.`,
    declined: 'Yego, aka kazi twagakuye ku rutonde rwawe.',
    closed: 'Aka kazi ntikagifunguye.',
    help: 'Kanda Emera cyangwa Anga munsi y’akazi. Numara kwemera, andika igiciro cyawe, urugero 45000. Guhagarika ubu butumwa, andika STOP.',
    noPrice: 'Andika igiciro gusa mu mafaranga (RWF), urugero 45000.',
    stopped: 'Ntuzongera kubona akazi hano. Uzakomeza kukabona kuri BII LocalFinder. Kongera gutangira, andika START.',
    started: 'Byakozwe. Tuzongera kukoherereza akazi gashya hano.',
    failed: 'Ntitwashoboye kohereza igisubizo cyawe. Fungura akazi hano:',
  },
  fr: {
    soon: 'jour à convenir',
    now: 'MAINTENANT',
    sms: (service, where, link) => `BII: nouveau travail. ${service}, ${where}. Donnez votre prix ou refusez: ${link}`,
    askPrice: (service) => `Bien. Quel est votre prix en RWF pour ${service} ? Écrivez seulement le nombre, par exemple 45000.`,
    sent: (price, service) => `Envoyé. Le client voit votre prix de ${price} pour ${service}. Nous vous dirons quand il répond.`,
    declined: 'D’accord, ce travail n’est plus dans votre liste.',
    closed: 'Ce travail n’est plus ouvert.',
    help: 'Appuyez sur Accepter ou Refuser sous un travail. Après Accepter, écrivez votre prix, par exemple 45000. Pour arrêter ces messages, écrivez STOP.',
    noPrice: 'Écrivez seulement le prix en RWF, par exemple 45000.',
    stopped: 'Vous ne recevrez plus de travaux ici. Vous les voyez toujours sur BII LocalFinder. Pour recommencer, écrivez START.',
    started: 'C’est fait. Nous vous envoyons de nouveau les travaux ici.',
    failed: 'Nous n’avons pas pu envoyer votre réponse. Ouvrez le travail ici :',
  },
  sw: {
    soon: 'siku ya kukubaliana',
    now: 'SASA',
    sms: (service, where, link) => `BII: kazi mpya. ${service}, ${where}. Kubali na utoe bei yako, au kataa: ${link}`,
    askPrice: (service) => `Vizuri. Bei yako ni kiasi gani kwa RWF kwa ${service}? Andika nambari tu, kwa mfano 45000.`,
    sent: (price, service) => `Imetumwa. Mteja anaona bei yako ya ${price} kwa ${service}. Tutakuambia akijibu.`,
    declined: 'Sawa, tumeondoa kazi hii kwenye orodha yako.',
    closed: 'Kazi hii haiko wazi tena.',
    help: 'Bonyeza Kubali au Kataa chini ya kazi. Baada ya Kubali, andika bei yako, kwa mfano 45000. Kuacha ujumbe huu, andika STOP.',
    noPrice: 'Andika bei tu kwa RWF, kwa mfano 45000.',
    stopped: 'Hutapata tena kazi hapa. Bado unaziona kwenye BII LocalFinder. Kuanza tena, andika START.',
    started: 'Tayari. Tunakutumia tena kazi mpya hapa.',
    failed: 'Hatukuweza kutuma jibu lako. Fungua kazi hapa:',
  },
  es: {
    soon: 'día por acordar',
    now: 'AHORA',
    sms: (service, where, link) => `BII: nuevo trabajo. ${service}, ${where}. Acepta con tu precio o rechaza: ${link}`,
    askPrice: (service) => `Bien. ¿Cuál es tu precio en RWF para ${service}? Escribe solo el número, por ejemplo 45000.`,
    sent: (price, service) => `Enviado. El cliente ve tu precio de ${price} para ${service}. Te avisamos cuando responda.`,
    declined: 'De acuerdo, quitamos este trabajo de tu lista.',
    closed: 'Este trabajo ya no está abierto.',
    help: 'Pulsa Aceptar o Rechazar debajo de un trabajo. Después de Aceptar, escribe tu precio, por ejemplo 45000. Para parar estos mensajes, escribe STOP.',
    noPrice: 'Escribe solo el precio en RWF, por ejemplo 45000.',
    stopped: 'Ya no recibirás trabajos aquí. Los sigues viendo en BII LocalFinder. Para empezar de nuevo, escribe START.',
    started: 'Listo. Te enviamos trabajos nuevos aquí otra vez.',
    failed: 'No pudimos enviar tu respuesta. Abre el trabajo aquí:',
  },
};

export const jobAlertText = (locale: string | null | undefined) => TEXT[localeOf(locale)];

/** Without accents and other signs that make an SMS cost double. */
export const plainSms = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[’‘]/g, "'")
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/[`^{}[\]~|\\]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();

/**
 * Only the area. The number may be wrong, so a house or street number stays out:
 * "Remera, KG 11 Ave 5" gives "Remera".
 */
export function areaOnly(place: string | null | undefined): string {
  const parts = (place ?? '').split(',').map((part) => part.trim());
  return parts.filter((part) => part && !/\d/.test(part)).slice(0, 2).join(', ').slice(0, 40) || 'Rwanda';
}

/** "45,000 Frw", "45 000" and "45k" are 45000. Null when it is not clearly one price. */
export function readPrice(text: string): number | null {
  const match = /^(?:rwf|frw)?\s*(\d[\d\s.,]*)\s*(k)?\s*(?:rwf|frw|francs?|amafaranga)?[\s.!]*$/i.exec(text.trim());
  if (!match) return null;
  const number = match[1].trim().replace(/[.,]$/, '');
  // Marks are only allowed between groups of three, so "1.5" is not read as 15.
  if (!/^\d+$/.test(number) && !/^\d{1,3}([\s.,]\d{3})+$/.test(number)) return null;
  const price = Number(number.replace(/\D/g, '')) * (match[2] ? 1000 : 1);
  return isJobPrice(price) ? price : null;
}

export const MIN_JOB_PRICE = 500;
export const MAX_JOB_PRICE = 50_000_000;
export const isJobPrice = (price: number) => Number.isInteger(price) && price >= MIN_JOB_PRICE && price <= MAX_JOB_PRICE;

const YES = /^(yes|accept|ok|yego|emera|ndabyemeye|oui|accepter|ndiyo|kubali|si|sí|aceptar)[\s.!]*$/i;
const NO = /^(no|decline|oya|anga|non|refuser|hapana|kataa|rechazar)[\s.!]*$/i;
export const readAnswer = (text: string): 'yes' | 'no' | null => (YES.test(text.trim()) ? 'yes' : NO.test(text.trim()) ? 'no' : null);
