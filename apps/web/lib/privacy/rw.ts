import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Politiki y’ubuzima bwite',
  intro: 'Uru rupapuro ruvuga amakuru BII LocalFinder ikumenyaho, impamvu iyakoresha, abashobora kuyabona n’uko wayasiba. Rureba urubuga na porogaramu yo kuri telefoni.',
  updated: 'Ryavuguruwe ku wa',
  date: '28 Ukuboza 2026',
  contents: 'Ibiri kuri uru rupapuro',
  language: 'Soma mu',
  write: 'Twandikire',
  sections: [
    { id: 'who', title: 'Abo turi bo', text: 'BII LocalFinder iyoborwa na BII Technologies i Kigali mu Rwanda. Ni twe tugena uko amakuru yawe akoreshwa. Ugize ikibazo ku makuru yawe, andikira {email} cyangwa uhamagare {phone}.' },
    {
      id: 'collect',
      title: 'Amakuru dufata',
      items: [
        'Konti yawe: izina, nimero ya telefoni, imeyili iyo uyitanze, ifoto, ururimi n’ijambobanga. Ijambobanga turibika mu buryo ntawe ushobora kurisoma.',
        'Iyo winjiye ukoresheje Google: izina, imeyili, ifoto na nimero ya konti yawe ya Google.',
        'Iyo utanga serivisi: izina ry’ubucuruzi, serivisi, ibiciro, umujyi, amasaha ukora, amafoto y’akazi n’itsinda ryawe. Kugira ngo tukugenzure, ushobora kohereza indangamuntu, icyangombwa cy’ubucuruzi cyangwa uruhushya.',
        'Akazi kawe: ibyo wasabye, ahantu, amafoto, ibiciro, ibyo wemeje, ubutumwa, ibitekerezo, ibibazo waregeye n’impaka.',
        'Iyo udusabye kugushakira umuntu: icyo ukeneye, ahantu na nimero yawe ya telefoni. Ntukeneye konti.',
        'Aho uri, iyo ubyemeye cyangwa wanditse ahantu gusa.',
        'Ibyo ukora hano: ibyo ushakisha, impapuro ufungura, ibyo ubika, n’iyamamaza cyangwa umuyoboro wakuzanye.',
        'Iyo wemeye imenyesha: aderesi ya telefoni cyangwa ya mushakisha yawe, kugira ngo rikugereho.',
        'Amakuru ya tekiniki, nka aderesi ya interineti n’ubwoko bwa telefoni cyangwa mushakisha. Ikigo kitubikira urubuga kiyandika kugira ngo serivisi ibe itekanye.',
      ],
    },
    {
      id: 'why',
      title: 'Impamvu tuyakoresha',
      items: [
        'Kuguha serivisi wasabye: konti, ibyo wasabye, ibyo wemeje n’ubutumwa.',
        'Kugenzura abatanga serivisi, gukumira uburiganya no gukemura ibibazo. Bikurinda, bikarinda abandi natwe.',
        'Kukwereka ibisubizo byiza no kumenya iyamamaza rikora neza.',
        'Kukoherereza imenyesha n’amakuru mashya. Ubihitamo mu igenamiterere ryawe.',
        'Kubahiriza amategeko.',
      ],
      after: 'Ntitugurisha amakuru yawe.',
    },
    {
      id: 'see',
      title: 'Abashobora kuyabona',
      items: [
        'Buri wese, na Google: urupapuro rusange rw’utanga serivisi, ruriho izina, amafoto, serivisi, ibiciro, umujyi n’ibitekerezo. Amafoto y’akazi ke ashobora no kugaragara ku rupapuro rw’ibitekerezo by’akazi (Ideas). Igitekerezo cy’umukiriya kigaragaza izina rye rya mbere.',
        'Abatanga serivisi: ibyo uboherereje, cyangwa akazi washyiriye bose.',
        'Uwo mwemeranyije: nimero yawe ya telefoni na imeyili, nyuma yo kwemeranya ku kazi gusa.',
        'Abakozi bacu: ibyo bakeneye kugira ngo bagenzure abatanga serivisi, bagusubize kandi bakemure impaka. Ni bo bonyine bafungura ibyangombwa.',
        'Iyo udusabye kugushakira umuntu: dushobora guha icyo ukeneye, ahantu na nimero yawe umuntu wabikora.',
        'Polisi, urukiko cyangwa urundi rwego, iyo itegeko ribidutegeka gusa.',
      ],
    },
    {
      id: 'companies',
      title: 'Ibigo bidufasha',
      text: 'Ibi bigo bidukorera kandi bihabwa gusa ibyo bikeneye:',
      items: [
        'Vercel ikoresha urubuga ikanabara abarusura. Ibindi bigo bibika ububiko bw’amakuru n’amafayilo, byohereza imeyili zacu kandi bitumenyesha amakosa.',
        'Google ikoreshwa mu kwinjira no mu imenyesha rya Android. Expo yohereza imenyesha rya porogaramu. Ikigo cya mushakisha yawe cyohereza imenyesha ryayo.',
        'Mapbox ishaka ahantu. Amashusho y’ikarita ava kuri OpenStreetMap cyangwa ku ikarita ya telefoni yawe. Ibiciro by’amafaranga y’amahanga biva kuri serivisi ibitanga. Ibi bigo bishobora kubona aderesi yawe ya interineti.',
        'Iyo wishyuye ifatabuguzi kuri interineti, ikigo cy’ubwishyu ni cyo cyakira amafaranga. Ntitubona kandi ntitubika nimero y’ikarita yawe.',
      ],
    },
    {
      id: 'ai',
      title: 'Umufasha wa AI',
      text: 'Iyo ukoresheje umufasha wa AI cyangwa gushakisha na AI, amagambo yawe, n’ifoto iyo uyishyizeho, bijya ku kigo cya AI: Google, Anthropic cyangwa Groq. Voyage AI idufasha guhuza ibyo ushakisha n’impapuro z’abatanga serivisi. Dukuramo nimero za telefoni, imeyili n’imiyoboro tumenye, ariko ntidukuramo amazina cyangwa ibiri ku ifoto. Ntukahandike amabanga. AI ishobora kwibeshya. Niba utabishaka, koresha gushakisha bisanzwe n’ifishi isanzwe yo gusaba.',
    },
    { id: 'abroad', title: 'Amakuru ari hanze y’u Rwanda', text: 'Byinshi muri ibi bigo bibika amakuru kuri mudasobwa ziri hanze y’u Rwanda, urugero mu Burayi cyangwa muri Amerika. Tubiha gusa ibyo bikeneye ku mirimo yavuzwe haruguru.' },
    {
      id: 'time',
      title: 'Igihe tuyabika',
      items: [
        'Konti yawe n’impapuro zawe: kugeza ubisibye.',
        'Indangamuntu n’impushya: kugeza ku mezi 6 nyuma yo kugenzura.',
        'Ibimenyetso byo mu mpaka: kugeza ku mezi 12, kandi kugeza impaka zirangiye.',
        'Gusaba gushakirwa umuntu: kugeza ku mezi 12.',
        'Abasuye, ibyashakishijwe n’ibiganiro na AI: kugeza ku mezi 12.',
        'Imenyesha wasomye: kugeza ku mezi 6.',
        'Inyandiko z’akazi, ibiciro n’ubwishyu: igihe cyose tuzikeneye ku bw’undi muntu, ibaruramari n’itegeko.',
      ],
    },
    {
      id: 'rights',
      title: 'Uburenganzira bwawe',
      text: 'Ushobora:',
      items: [
        'kureba amakuru yawe no gukuramo kopi (Konti, hanyuma “Ubuzima bwite n’amakuru”);',
        'kuyakosora muri konti yawe;',
        'kuyasiba (reba igice gikurikira);',
        'kudusaba guhagarika cyangwa kugabanya uko akoreshwa, cyangwa kwanga amakuru mashya;',
        'kwisubiraho ku ruhushya watanze, nk’aho uri cyangwa imenyesha, muri telefoni cyangwa mushakisha.',
      ],
      after: 'Ushobora no kwandikira {email}. Dusubiza mu minsi 30, kandi ni ubuntu. Niba utanyuzwe n’igisubizo, ushobora kurega mu Biro bishinzwe kurinda amakuru bwite n’imibereho bwite mu Rwanda (dpo.gov.rw).',
    },
    {
      id: 'delete-account',
      title: 'Siba konti yawe',
      items: [
        'Ku rubuga cyangwa muri porogaramu: fungura Konti, hanyuma “Ubuzima bwite n’amakuru”, hanyuma usibe konti. Niba nta jambobanga ufite, banza urikore ukoresheje “Wibagiwe ijambobanga”.',
        'Cyangwa wandikire {email} ukoresheje imeyili ya konti yawe, cyangwa uhamagare {phone}. Tubanza kugenzura ko ari wowe.',
        'Niba nta konti ufite ariko waradusabye kugushakira umuntu, na we andika cyangwa uhamagare, dusibe nimero yawe.',
      ],
      after: 'Dusiba izina, telefoni, imeyili, ifoto, urupapuro rw’utanga serivisi, amafoto y’akazi, ubutumwa, ibiganiro na AI, ibyo wabitse n’imenyesha. Undi muntu agumana inyandiko y’akazi mwakoranye, itariho izina ryawe: serivisi, ibyo wasabye mu nyandiko, amafoto yabyo, igiciro n’amatariki. Ntibishobora kugarurwa. Kopi z’umutekano zishobora kumara igihe gito kirenzeho.',
    },
    { id: 'browser', title: 'Ibyo tubika muri mushakisha yawe', text: 'Dukoresha kuki (cookies) gusa kugira ngo ugume winjiye kandi utekanye. Mushakisha yawe inibuka ururimi, amabara, amafishi utarangije na nimero y’impurirane y’uruzinduko rwawe. Iyo nimero imara iminsi 30, ikatwereka iyamamaza ryakuzanye. Nta zina ryawe ririmo, ariko iyo ukoze konti dushobora guhuza urwo ruzinduko na yo. Iyo mushakisha yawe yohereza ikimenyetso cya “Global Privacy Control”, ntidukora iyo nimero. Ntidukoresha kuki z’iyamamaza z’ibindi bigo.' },
    { id: 'safety', title: 'Uko tuyarinda', text: 'Amakuru anyura mu muyoboro ufunze (encrypted). Ibyangombwa bibikwa ahantu hihariye. Nta buryo butekanye 100%. Iyo amakuru yawe atakaye cyangwa yibwe, tubimenyesha urwego rubishinzwe uko itegeko ribivuga, kandi nawe tukakubwira iyo bishobora kukugiraho ingaruka.' },
    { id: 'children', title: 'Abana', text: 'BII LocalFinder ni iy’abantu bafite imyaka 18 cyangwa irenga. Niba utekereza ko umwana yakoze konti, twandikire tuyisibe.' },
    { id: 'changes', title: 'Impinduka', text: 'Iyo duhinduye uru rupapuro, duhindura itariki iri hejuru. Iyo impinduka ikomeye, tunabikumenyesha muri konti yawe.' },
  ],
};

export default text;
