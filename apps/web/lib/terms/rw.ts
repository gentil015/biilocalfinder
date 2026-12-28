import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Amabwiriza n’Amategeko',
  intro: 'Aya ni amabwiriza yo gukoresha BII LocalFinder, ku rubuga no muri porogaramu yo kuri telefoni. Yanditswe mu magambo yoroshye. Yasome mbere yo gukora konti.',
  version: 'Verisiyo',
  updated: 'Ryavuguruwe ku wa',
  date: '28 Ukuboza 2026',
  contents: 'Ibiri kuri uru rupapuro',
  language: 'Soma mu',
  write: 'Twandikire',
  sections: [
    { id: 'who', title: 'Abo turi bo', text: 'BII LocalFinder iyoborwa na BII Technologies i Kigali mu Rwanda. Ifasha abantu kubona ubakorera akazi, gusaba ibiciro, kwemeza akazi no gutanga igitekerezo. Watwandikira kuri {email} cyangwa ukaduhamagara kuri {phone}.' },
    { id: 'agree', title: 'Kwemera aya mabwiriza', text: 'Buri wese ashobora kureba ibiri hano, no kudusaba kumushakira umuntu, adafite konti. Kugira ngo usabe utanga serivisi igiciro, wemeze akazi cyangwa utange serivisi, ukeneye konti. Wemera aya mabwiriza igihe uyikora. Niba utayemera, ntukore konti.' },
    {
      id: 'account',
      title: 'Konti yawe',
      items: [
        'Ugomba kuba ufite imyaka 18 cyangwa irenga.',
        'Tanga izina ryawe ry’ukuri na nimero ya telefoni cyangwa imeyili byawe. Bihindure igihe bihindutse.',
        'Ijambobanga ryawe na kode zawe bigire ibanga. Abakozi bacu ntibigera babikubaza.',
        'Niba undi muntu yakoresheje konti yawe, hindura ijambobanga kandi utubwire kuri {email} cyangwa {phone}.',
        'Ntukiyitirire undi muntu, kandi ntukore konti nshya ugira ngo uhunge ko wahagaritswe.',
        'Ni wowe ubazwa ibikorewe kuri konti yawe, keretse itegeko ribivuze ukundi.',
      ],
    },
    { id: 'independent', title: 'Abatanga serivisi barikorera', text: 'Abatanga serivisi ni abantu n’ibigo byigenga. Si abakozi bacu, si abaduhagarariye kandi si abafatanyabikorwa bacu. Amasezerano y’akazi ni ay’umukiriya n’utanga serivisi. Twe ntituri uruhande muri ayo masezerano.' },
    {
      id: 'clients',
      title: 'Niba uri umukiriya',
      items: [
        'Saba akazi ukeneye koko gusa, kandi usobanure neza akazi, ahantu n’igihe.',
        'Mbere yo kwemera igiciro, reba ibirimo, ibitarimo n’umunsi.',
        'Reka utanga serivisi agere ahakorerwa akazi hatekanye, kandi wishyure ibyo mwumvikanye.',
        'Niba utazaboneka ku gihe, bibwire utanga serivisi hakiri kare.',
      ],
    },
    {
      id: 'providers',
      title: 'Niba utanga serivisi',
      items: [
        'Shyiraho gusa akazi ushoboye koko, n’ibiciro, amafoto n’ahantu by’ukuri.',
        'Mu giciro cyawe, vuga neza ibirimo n’ibyishyurwa ukwabyo.',
        'Gera ku kazi ku gihe mwumvikanye, ugakore neza kandi mu buryo butekanye.',
        'Ugomba kugira impushya, ubwishingizi n’impapuro z’imisoro itegeko risaba ku kazi kawe. Ku kazi kamwe na kamwe, nk’amashanyarazi, tugusaba kutwoherereza uruhushya.',
        'Impapuro zimwe z’abatanga serivisi zigaragara ari uko abakozi bacu babyemeje.',
      ],
    },
    { id: 'checks', title: 'Icyo “Byemejwe” bivuze', text: 'Abakozi bacu bashobora kugenzura ibyangombwa utanga serivisi yohereje, nk’indangamuntu, icyangombwa cy’ubucuruzi cyangwa uruhushya. “Byemejwe” bivuze ko twagenzuye icyo cyangombwa umunsi umwe. Si isezerano ko akazi kazaba keza cyangwa gatekanye. Dushobora gukuraho icyo kimenyetso, kandi gishobora kurangira. Nawe buri gihe jya ushishoza.' },
    {
      id: 'booking',
      title: 'Uko kwemeza akazi bikorwa',
      items: [
        'Gusaba igiciro ni ubuntu, kandi si ukwemeza akazi.',
        'Utanga serivisi yohereza igiciro. Iyo umukiriya acyemeye, akazi kaba kemejwe.',
        'Buri ruhande rushobora guhagarika akazi muri porogaramu cyangwa ku rubuga mbere y’uko gatangira.',
        'Niba ushaka guhindura umunsi, akazi cyangwa igiciro, mubyumvikaneho mu butumwa bwo hano, kugira ngo mwembi mubigire byanditse.',
      ],
    },
    {
      id: 'money',
      title: 'Amafaranga',
      items: [
        'Abakiriya bishyura abatanga serivisi ubwabo. Ayo mafaranga ntituyakira, ntituyabika, ntituyohereza kandi nta mugabane tuyafataho.',
        'Mbere y’uko akazi gatangira, mwumvikane ku giciro, igihe n’uburyo bwo kwishyura, n’uko bigenda ku mafaranga yatanzwe mbere iyo umwe ahagaritse.',
        'Kubera ko ayo mafaranga atatugeraho, ntidushobora kuyasubiza. Dushobora kubafasha kuvugana (reba “Iyo havutse ikibazo”).',
        'Abatanga serivisi bakoresha BII LocalFinder ku buntu, kandi bashobora guhitamo ifatabuguzi ryishyurwa. Ubona igiciro n’ibyo uhabwa mbere yo guhitamo. Iyo wishyuye kuri interineti, ikigo cy’ubwishyu ni cyo cyakira amafaranga.',
        'Ushobora guhagarika ifatabuguzi igihe icyo ari cyo cyose mu igenamiterere ryaryo. Niba utekereza ko ubwishyu bw’ifatabuguzi burimo ikosa, andikira {email} tubigenzure.',
      ],
    },
    {
      id: 'not-allowed',
      title: 'Ibitemewe',
      items: [
        'Uburiganya, impapuro z’impimbano, konti z’ibinyoma, amafoto y’akazi atari ayawe cyangwa akazi k’ibinyoma.',
        'Iterabwoba, ibitutsi, urwango, ihohotera rishingiye ku gitsina cyangwa urugomo.',
        'Gusaba cyangwa gutanga ikintu cyose kinyuranyije n’amategeko.',
        'Kugura ibitekerezo, kwandika iby’ibinyoma cyangwa guhatira umuntu kwandika icyiza.',
        'Koherereza abantu iyamamaza batasabye, cyangwa gukoresha nimero cyangwa aderesi y’umuntu mu bindi.',
        'Kwinjira mu rubuga ku ngufu, kurubangamira, cyangwa gukoporora amakuru yarwo ukoresheje porogaramu.',
      ],
    },
    { id: 'reviews', title: 'Ibitekerezo n’amanota', text: 'Umukiriya ufite akazi karangiye ni we wenyine wandika igitekerezo, inshuro imwe kuri buri kazi kandi mu minsi 60. Andika ibyabaye koko. Ntushyiremo amakuru bwite cyangwa ibitutsi. Buri wese ashobora kuturegera igitekerezo. Dushobora guhisha igitekerezo kinyuranyije n’aya mabwiriza. Igitekerezo ni icy’uwacyanditse, si icyacu.' },
    { id: 'content', title: 'Amafoto n’amagambo byawe', text: 'Ibyo ushyize hano biguma ari ibyawe. Uduha uburenganzira, ku buntu, bwo kubibika, kubyerekana no guhindura ingano cyangwa ururimi kugira ngo urubuga rukore, no kwerekana impapuro rusange n’amafoto y’akazi igihe tumenyekanisha BII LocalFinder. Iyo usibye ikintu, tureka kucyerekana. Shyiraho gusa amafoto n’amagambo wemerewe gukoresha. Izina, ikirango, imiterere na porogaramu byacu ni ibyacu. Ntubikoporore.' },
    { id: 'ai', title: 'Umufasha wa AI', text: 'Umufasha wa AI ashobora kwibeshya. Genzura ibiciro, amatariki n’amazina mbere yo kwemera ikintu. Ntashobora kukwemereza akazi utabyemeye. Politiki y’ubuzima bwite ivuga aho amagambo yawe ajya.' },
    {
      id: 'problems',
      title: 'Iyo havutse ikibazo',
      items: [
        'Banza uvugane n’undi muntu, bibaye byiza mu butumwa bwo hano.',
        'Niba bidakemutse, fungura impaka kuri ako kazi. Abakozi bacu basoma impande zombi bakareba n’ibimenyetso. Dushobora gutanga igitekerezo cy’igisubizo no gufata icyemezo kuri konti, ariko ntituri urukiko.',
        'Ushobora kurega umuntu cyangwa urupapuro igihe icyo ari cyo cyose. Niba umuntu ari mu kaga, banza uhamagare polisi.',
        'Buri gihe ushobora kujya mu rukiko cyangwa mu rundi rwego.',
      ],
    },
    { id: 'blocking', title: 'Igihe tugabanya cyangwa dufunga konti', text: 'Iyo umuntu arenze kuri aya mabwiriza, akora uburiganya cyangwa ashyira abantu mu kaga, dushobora guhisha urupapuro rwe, guhagarika kwemeza akazi, cyangwa gufunga konti igihe runaka cyangwa burundu. Tureba uburemere bwabyo n’ibimenyetso. Niba utekereza ko twibeshye, andikira {email} cyangwa uhamagare {phone}, umuntu azongera abisuzume. Ushobora gusiba konti yawe igihe icyo ari cyo cyose muri “Ubuzima bwite n’amakuru”.' },
    { id: 'responsibility', title: 'Ibyo tubazwa', text: 'Dukora uko dushoboye ngo urubuga rukore kandi rutekane, ariko ntidushobora gusezeranya ko ruhora rukora cyangwa ko nta makosa arimo. Si twe dukora akazi, bityo ntitubazwa akazi, ibikorwa cyangwa amasezerano by’abakiriya n’abatanga serivisi, uko itegeko ribyemera. Nta kiri hano gikuraho uburenganzira itegeko riguha, cyangwa inshingano itegeko ritatwemerera guhakana.' },
    { id: 'privacy', title: 'Amakuru yawe', text: 'Politiki y’ubuzima bwite ivuga ibyo tukuziho, impamvu, ababibona n’uko wabisiba.' },
    { id: 'law', title: 'Itegeko', text: 'Aya mabwiriza agengwa n’amategeko y’u Rwanda, kandi inkiko z’u Rwanda ni zo zica imanza. Niba uba mu kindi gihugu, ugumana uburenganzira itegeko ryacyo riguha buri gihe. Niba indimi ebyiri z’uru rupapuro zivuga ibitandukanye, inyandiko y’Icyongereza ni yo ikurikizwa.' },
    { id: 'changes', title: 'Impinduka', text: 'Iyo duhinduye aya mabwiriza, duhindura verisiyo n’itariki biri hejuru. Iyo impinduka ikomeye, tubikubwira muri konti yawe mbere y’uko itangira. Niba utayemera, ushobora kureka gukoresha urubuga ugasiba konti yawe.' },
  ],
};

export default text;
