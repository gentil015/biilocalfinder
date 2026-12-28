import type { ProviderOnboardingStep } from '@prisma/client';
import { localeOf, type NotificationLocale } from './notification-templates';

/** Where a provider stopped while making the page. */
export type SetupStep = 'type' | 'details' | 'service' | 'finish';

interface Words {
  title: string;
  body: string;
}

const WORDS: Record<SetupStep, Record<NotificationLocale, Words>> = {
  type: {
    en: { title: 'Your page is not started yet', body: 'Choose whether you work alone or with others. It takes a few minutes, then clients can find you.' },
    rw: { title: 'Urupapuro rwawe ntiruratangira', body: 'Hitamo niba ukora wenyine cyangwa n’abandi. Bitwara iminota mike, abakiriya bagatangira kukubona.' },
    fr: { title: 'Votre page n’est pas encore commencée', body: 'Dites si vous travaillez seul ou avec d’autres. Cela prend quelques minutes, puis les clients vous trouvent.' },
    sw: { title: 'Ukurasa wako bado haujaanza', body: 'Chagua kama unafanya kazi peke yako au na wengine. Inachukua dakika chache, kisha wateja wanakupata.' },
    es: { title: 'Tu página aún no ha empezado', body: 'Elige si trabajas solo o con otros. Son unos minutos, y luego los clientes te encuentran.' },
  },
  details: {
    en: { title: 'Clients cannot find you yet', body: 'Add where you work and a few words about you. Then you can add your services.' },
    rw: { title: 'Abakiriya ntibarakubona', body: 'Ongeraho aho ukorera n’amagambo make akuvuga. Hanyuma wongereho serivisi zawe.' },
    fr: { title: 'Les clients ne vous trouvent pas encore', body: 'Ajoutez où vous travaillez et quelques mots sur vous. Ensuite, ajoutez vos services.' },
    sw: { title: 'Wateja bado hawawezi kukupata', body: 'Ongeza unapofanya kazi na maneno machache kukuhusu. Kisha unaweza kuongeza huduma zako.' },
    es: { title: 'Los clientes aún no te encuentran', body: 'Añade dónde trabajas y unas palabras sobre ti. Después podrás añadir tus servicios.' },
  },
  service: {
    en: { title: 'Add your first service', body: 'Tell clients what you do. One service is enough to start, and you can add more later.' },
    rw: { title: 'Ongeraho serivisi ya mbere', body: 'Bwira abakiriya icyo ukora. Serivisi imwe irahagije gutangira, izindi uzongeraho nyuma.' },
    fr: { title: 'Ajoutez votre premier service', body: 'Dites aux clients ce que vous faites. Un service suffit pour commencer, vous en ajouterez d’autres plus tard.' },
    sw: { title: 'Ongeza huduma yako ya kwanza', body: 'Waambie wateja unachofanya. Huduma moja inatosha kuanza, unaweza kuongeza zaidi baadaye.' },
    es: { title: 'Añade tu primer servicio', body: 'Di a los clientes qué haces. Un servicio basta para empezar, y puedes añadir más después.' },
  },
  finish: {
    en: { title: 'You are almost done', body: 'Your service is saved, but clients cannot see you yet. Open your page and do the last step.' },
    rw: { title: 'Uri hafi kurangiza', body: 'Serivisi yawe yabitswe, ariko abakiriya ntibarakubona. Fungura urupapuro rwawe ukore intambwe ya nyuma.' },
    fr: { title: 'Vous avez presque fini', body: 'Votre service est enregistré, mais les clients ne vous voient pas encore. Ouvrez votre page et faites la dernière étape.' },
    sw: { title: 'Umekaribia kumaliza', body: 'Huduma yako imehifadhiwa, lakini wateja bado hawakuoni. Fungua ukurasa wako ufanye hatua ya mwisho.' },
    es: { title: 'Ya casi terminas', body: 'Tu servicio está guardado, pero los clientes aún no te ven. Abre tu página y haz el último paso.' },
  },
};

/** Undefined when there is nothing left for the provider to do. */
export function setupStep(step: ProviderOnboardingStep, hasService: boolean): SetupStep | undefined {
  if (step === 'TYPE_SELECTION') return 'type';
  if (step === 'PROFILE_DETAILS') return 'details';
  if (step === 'SERVICES_SETUP') return hasService ? 'finish' : 'service';
  return undefined;
}

export const setupWords = (step: SetupStep, locale: string) => WORDS[step][localeOf(locale)];
