import type { NotificationLocale } from '../notifications/notification-templates';
import type { ProviderStep } from '../notifications/provider-tips';

/** What helps most first: people who wait, then what clients miss, then fresh photos. */
export type GoalStep = 'reply' | ProviderStep | 'photos';

const WORDS: Record<GoalStep, Record<NotificationLocale, string>> = {
  reply: {
    en: 'Requests waiting for your price: {left}. Answer them first.',
    rw: 'Abategereje igiciro cyawe: {left}. Banza ubasubize.',
    fr: 'Demandes qui attendent votre prix : {left}. Répondez-y d’abord.',
    sw: 'Maombi yanayosubiri bei yako: {left}. Yajibu kwanza.',
    es: 'Solicitudes que esperan tu precio: {left}. Respóndelas primero.',
  },
  hours: {
    en: 'Add your working hours to get more clients.',
    rw: 'Ongeraho amasaha ukoreraho ubone abakiriya benshi.',
    fr: 'Ajoutez vos heures de travail pour avoir plus de clients.',
    sw: 'Ongeza saa zako za kazi upate wateja zaidi.',
    es: 'Añade tu horario para tener más clientes.',
  },
  price: {
    en: 'Add a starting price to get more clients.',
    rw: 'Ongeraho igiciro utangiriraho ubone abakiriya benshi.',
    fr: 'Ajoutez un prix de départ pour avoir plus de clients.',
    sw: 'Ongeza bei ya kuanzia upate wateja zaidi.',
    es: 'Añade un precio inicial para tener más clientes.',
  },
  photo: {
    en: 'Add your photo or logo to get more clients.',
    rw: 'Shyiraho ifoto yawe cyangwa ikirango ubone abakiriya benshi.',
    fr: 'Ajoutez votre photo ou logo pour avoir plus de clients.',
    sw: 'Weka picha au nembo yako upate wateja zaidi.',
    es: 'Añade tu foto o logotipo para tener más clientes.',
  },
  work: {
    en: 'Add photos of your work to get more clients.',
    rw: 'Shyiraho amafoto y’akazi kawe ubone abakiriya benshi.',
    fr: 'Ajoutez des photos de vos travaux pour avoir plus de clients.',
    sw: 'Weka picha za kazi zako upate wateja zaidi.',
    es: 'Añade fotos de tus trabajos para tener más clientes.',
  },
  city: {
    en: 'Add the place where you work, so clients near you find you.',
    rw: 'Ongeraho aho ukorera, abakiriya bakwegereye bakubone.',
    fr: 'Ajoutez votre lieu de travail pour que les clients proches vous trouvent.',
    sw: 'Ongeza mahali unapofanya kazi ili wateja wa karibu wakupate.',
    es: 'Añade dónde trabajas para que los clientes cercanos te encuentren.',
  },
  photos: {
    en: 'Photos to add this week: {left}. New work brings more clients.',
    rw: 'Amafoto wakongeraho muri iki cyumweru: {left}. Akazi gashya kazana abakiriya.',
    fr: 'Photos à ajouter cette semaine : {left}. Des travaux récents attirent des clients.',
    sw: 'Picha za kuongeza wiki hii: {left}. Kazi mpya huleta wateja.',
    es: 'Fotos para añadir esta semana: {left}. Los trabajos nuevos atraen clientes.',
  },
};

export function goalLine({ step, left }: { step: GoalStep; left: number }, locale: string): string {
  return (WORDS[step][locale as NotificationLocale] ?? WORDS[step].en).replace('{left}', String(left));
}
