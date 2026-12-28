import type { SmsMessage } from '../notifications/channels/sms-sender';
import { localeOf, type NotificationLocale } from '../notifications/notification-templates';

const MINUTES = Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES ?? 10);

// Only letters of the basic SMS alphabet: one other sign, such as an apostrophe ’, halves the length of an SMS and doubles its price.
const TEXT: Record<NotificationLocale, (code: string) => string> = {
  en: (code) => `BII LocalFinder: ${code} is your code for a new password. It works for ${MINUTES} minutes. Do not give it to anyone.`,
  rw: (code) => `BII LocalFinder: ${code} ni kode yo gushyiraho ijambobanga rishya. Imara iminota ${MINUTES}. Ntuyihe undi muntu.`,
  fr: (code) => `BII LocalFinder : ${code} est votre code pour un nouveau mot de passe. Il marche ${MINUTES} minutes. Ne le donnez pas.`,
  sw: (code) => `BII LocalFinder: ${code} ni msimbo wako wa nenosiri jipya. Unafanya kazi kwa dakika ${MINUTES}. Usimpe mtu yeyote.`,
  es: (code) => `BII LocalFinder: ${code} es tu codigo para una contraseña nueva. Vale ${MINUTES} minutos. No lo compartas.`,
};

export function passwordResetCodeSms(to: string, locale: string, code: string): SmsMessage {
  return { to, body: TEXT[localeOf(locale)](code) };
}
