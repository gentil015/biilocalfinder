import { localeOf, type NotificationLocale } from './notification-templates';

/** What a client looks for first comes first. */
export const PROVIDER_STEPS = ['hours', 'price', 'photo', 'work', 'city'] as const;
export type ProviderStep = (typeof PROVIDER_STEPS)[number];

/**
 * Everything that puts a provider higher, most useful first. Search counts
 * distance, being available, experience, the check of the ID and ratings (see
 * `rule-based-ranking.service.ts`); the rest is what clients look at.
 */
export const TIP_STEPS = ['hours', 'available', 'price', 'photo', 'city', 'verify', 'experience', 'work', 'review'] as const;
export type TipStep = (typeof TIP_STEPS)[number];

interface Tip {
  title: string;
  body: string;
}

const TIPS: Record<TipStep, Record<NotificationLocale, Tip>> = {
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
  available: {
    en: { title: 'Can you take work now?', body: 'Your page says that you are busy or not available, so you show lower in search. Change it when you can work.' },
    rw: { title: 'Waboneka ngo ukore?', body: 'Paji yawe ivuga ko uhuze cyangwa utaboneka, bigatuma ugaragara hasi mu gushakisha. Bihindure igihe ubonetse.' },
    fr: { title: 'Pouvez-vous travailler en ce moment ?', body: 'Votre page dit que vous êtes occupé ou indisponible : vous apparaissez plus bas dans la recherche. Changez-le quand vous pouvez travailler.' },
    sw: { title: 'Unaweza kufanya kazi sasa?', body: 'Ukurasa wako unasema una shughuli au hupatikani, kwa hiyo unaonekana chini kwenye utafutaji. Badilisha ukiweza kufanya kazi.' },
    es: { title: '¿Puedes trabajar ahora?', body: 'Tu página dice que estás ocupado o no disponible, así que sales más abajo en la búsqueda. Cámbialo cuando puedas trabajar.' },
  },
  verify: {
    en: { title: 'Get the “Verified” badge', body: 'Send your ID or your business papers. Verified people show higher in search, and clients trust them more.' },
    rw: { title: 'Bona ikimenyetso cy’uko wagenzuwe', body: 'Ohereza indangamuntu cyangwa ibyangombwa by’ubucuruzi. Abagenzuwe bagaragara hejuru mu gushakisha, kandi abakiriya barabizera kurushaho.' },
    fr: { title: 'Obtenez le badge « Vérifié »', body: 'Envoyez votre pièce d’identité ou les papiers de votre entreprise. Les personnes vérifiées apparaissent plus haut et inspirent plus confiance.' },
    sw: { title: 'Pata alama ya “Amethibitishwa”', body: 'Tuma kitambulisho chako au karatasi za biashara. Waliothibitishwa huonekana juu zaidi, na wateja huwaamini zaidi.' },
    es: { title: 'Consigue la insignia «Verificado»', body: 'Envía tu documento de identidad o los papeles de tu negocio. Las personas verificadas salen más arriba y dan más confianza.' },
  },
  experience: {
    en: { title: 'How many years have you done this work?', body: 'Your page shows no years of experience. If you have some, add them: they help you show higher in search.' },
    rw: { title: 'Umaze imyaka ingahe ukora aka kazi?', body: 'Paji yawe ntigaragaza imyaka y’uburambe. Niba uyifite, yongereho: ituma ugaragara hejuru mu gushakisha.' },
    fr: { title: 'Depuis combien d’années faites-vous ce travail ?', body: 'Votre page n’indique aucune année d’expérience. Si vous en avez, ajoutez-les : elles vous font apparaître plus haut.' },
    sw: { title: 'Umefanya kazi hii kwa miaka mingapi?', body: 'Ukurasa wako hauonyeshi miaka ya uzoefu. Kama unayo, iongeze: inakusaidia kuonekana juu zaidi.' },
    es: { title: '¿Cuántos años llevas en este trabajo?', body: 'Tu página no muestra años de experiencia. Si los tienes, añádelos: te ayudan a salir más arriba.' },
  },
  review: {
    en: { title: 'Get your first review', body: 'Good ratings count a lot in search. Ask people you already worked for to say how it went.' },
    rw: { title: 'Bona igitekerezo cya mbere', body: 'Amanota meza afite agaciro kanini mu gushakisha. Saba abo wakoreye kuvuga uko byagenze.' },
    fr: { title: 'Obtenez votre premier avis', body: 'Les bonnes notes comptent beaucoup dans la recherche. Demandez à vos anciens clients de dire comment cela s’est passé.' },
    sw: { title: 'Pata maoni yako ya kwanza', body: 'Alama nzuri zina uzito mkubwa kwenye utafutaji. Waombe watu uliowafanyia kazi waseme ilivyokuwa.' },
    es: { title: 'Consigue tu primera opinión', body: 'Las buenas notas cuentan mucho en la búsqueda. Pide a tus clientes anteriores que digan cómo fue.' },
  },
};

export function providerTip(step: TipStep, locale: string): Tip {
  return TIPS[step][locale as NotificationLocale] ?? TIPS[step].en;
}

const LIST: Record<NotificationLocale, { subject: string; intro: string }> = {
  en: { subject: 'Left to do on your page: {count}', intro: 'We looked at your page. Do these to show higher in search and help clients choose you. The most useful one is first.' },
  rw: { subject: 'Ibisigaye gukora kuri paji yawe: {count}', intro: 'Twarebye paji yawe. Kora ibi kugira ngo ugaragare hejuru mu gushakisha kandi abakiriya baguhitemo. Ikigufasha cyane ni cyo kibanza.' },
  fr: { subject: 'À faire sur votre page : {count}', intro: 'Nous avons regardé votre page. Faites ceci pour apparaître plus haut et aider les clients à vous choisir. Le plus utile est en premier.' },
  sw: { subject: 'Yaliyobaki kwenye ukurasa wako: {count}', intro: 'Tumeangalia ukurasa wako. Fanya haya ili uonekane juu zaidi na wateja wakuchague. La muhimu zaidi ni la kwanza.' },
  es: { subject: 'Pendiente en tu página: {count}', intro: 'Hemos mirado tu página. Haz esto para salir más arriba y ayudar a los clientes a elegirte. Lo más útil va primero.' },
};

/** The steps that a message carries, for its email. */
export const stepsOf = (data?: Record<string, unknown>): TipStep[] =>
  Array.isArray(data?.steps) ? TIP_STEPS.filter((step) => (data.steps as unknown[]).includes(step)) : [];

/** The words of the email with everything that is left. */
export function tipList(steps: TipStep[], locale: string) {
  const { subject, intro } = LIST[localeOf(locale)];
  return { subject: subject.replace('{count}', String(steps.length)), intro, steps: steps.map((step) => ({ step, ...providerTip(step, locale) })) };
}

/** The missing step told least often, or none when each was told enough. */
export function nextStep(missing: TipStep[], told: TipStep[], maxPerStep: number): TipStep | undefined {
  const times = (step: TipStep) => told.filter((value) => value === step).length;
  return TIP_STEPS.filter((step) => missing.includes(step) && times(step) < maxPerStep).sort(
    (a, b) => times(a) - times(b),
  )[0];
}
