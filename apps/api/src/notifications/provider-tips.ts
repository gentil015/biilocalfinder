import type { NotificationLocale } from './notification-templates';

/** What a client looks for first comes first. */
export const PROVIDER_STEPS = ['hours', 'price', 'photo', 'work', 'city'] as const;
export type ProviderStep = (typeof PROVIDER_STEPS)[number];

interface Tip {
  title: string;
  body: string;
}

const TIPS: Record<ProviderStep, Record<NotificationLocale, Tip>> = {
  hours: {
    en: { title: 'When do you work?', body: 'Clients cannot see your working hours yet. Add them, so they know when to book you.' },
    rw: { title: 'Ukora ryari?', body: 'Abakiriya ntibarabona amasaha ukoreraho. Yongereho, bamenye igihe baguha akazi.' },
    fr: { title: 'Quand travaillez-vous ?', body: 'Les clients ne voient pas encore vos heures. Ajoutez-les pour qu’ils sachent quand réserver.' },
    sw: { title: 'Unafanya kazi lini?', body: 'Wateja hawaoni saa zako za kazi bado. Ziongeze ili wajue wakati wa kukuweka.' },
    es: { title: '¿Cuándo trabajas?', body: 'Los clientes aún no ven tu horario. Añádelo para que sepan cuándo reservarte.' },
  },
  price: {
    en: { title: 'Show a starting price', body: 'Your services have no price yet. A “from” price helps clients decide to ask you.' },
    rw: { title: 'Erekana igiciro utangiriraho', body: 'Serivisi zawe nta giciro zifite. Igiciro utangiriraho gifasha umukiriya kugusaba akazi.' },
    fr: { title: 'Affichez un prix de départ', body: 'Vos services n’ont pas encore de prix. Un prix « à partir de » aide les clients à vous choisir.' },
    sw: { title: 'Onyesha bei ya kuanzia', body: 'Huduma zako hazina bei bado. Bei ya kuanzia humsaidia mteja kuamua kukuomba.' },
    es: { title: 'Muestra un precio inicial', body: 'Tus servicios aún no tienen precio. Un precio «desde» ayuda a los clientes a decidirse.' },
  },
  photo: {
    en: { title: 'Add your photo or logo', body: 'People like to see who will come. Add a clear photo or your logo.' },
    rw: { title: 'Shyiraho ifoto yawe cyangwa ikirango', body: 'Abantu bakunda kubona uzaza. Shyiraho ifoto igaragara neza cyangwa ikirango cyawe.' },
    fr: { title: 'Ajoutez votre photo ou votre logo', body: 'Les clients aiment voir qui viendra. Ajoutez une photo nette ou votre logo.' },
    sw: { title: 'Weka picha au nembo yako', body: 'Watu hupenda kuona nani atakuja. Weka picha wazi au nembo yako.' },
    es: { title: 'Añade tu foto o logotipo', body: 'A la gente le gusta ver quién vendrá. Añade una foto clara o tu logotipo.' },
  },
  work: {
    en: { title: 'Show a job you are proud of', body: 'Your page has no photos of your work. One good job with photos says more than words.' },
    rw: { title: 'Erekana akazi wakoze neza', body: 'Paji yawe nta mafoto y’akazi ifite. Akazi kamwe gafite amafoto kavuga byinshi kurusha amagambo.' },
    fr: { title: 'Montrez un travail dont vous êtes fier', body: 'Votre page n’a pas de photos de vos travaux. Un bon travail en photos en dit plus que des mots.' },
    sw: { title: 'Onyesha kazi unayojivunia', body: 'Ukurasa wako hauna picha za kazi zako. Kazi moja nzuri yenye picha husema zaidi ya maneno.' },
    es: { title: 'Muestra un trabajo del que estés orgulloso', body: 'Tu página no tiene fotos de tus trabajos. Un buen trabajo con fotos dice más que las palabras.' },
  },
  city: {
    en: { title: 'Where do you work?', body: 'Add your place, so clients near you can find you.' },
    rw: { title: 'Ukorera he?', body: 'Ongeraho aho ukorera, abakiriya bakwegereye bakubone.' },
    fr: { title: 'Où travaillez-vous ?', body: 'Ajoutez votre lieu pour que les clients proches vous trouvent.' },
    sw: { title: 'Unafanya kazi wapi?', body: 'Ongeza mahali pako ili wateja walio karibu wakupate.' },
    es: { title: '¿Dónde trabajas?', body: 'Añade tu lugar para que los clientes cercanos te encuentren.' },
  },
};

export function providerTip(step: ProviderStep, locale: string): Tip {
  return TIPS[step][locale as NotificationLocale] ?? TIPS[step].en;
}

/** The missing step told least often, or none when each was told enough. */
export function nextStep(missing: ProviderStep[], told: ProviderStep[], maxPerStep: number): ProviderStep | undefined {
  const times = (step: ProviderStep) => told.filter((value) => value === step).length;
  return PROVIDER_STEPS.filter((step) => missing.includes(step) && times(step) < maxPerStep).sort(
    (a, b) => times(a) - times(b),
  )[0];
}
