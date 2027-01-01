import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Koresha BII LocalFinder muri Claude',
  intro: 'Saba Claude kugushakira umuplombiye, kugereranya ibiciro cyangwa kureba aho akazi wasabye kageze. Ikoresha abatanga serivisi n’ibiciro nyabyo bya BII LocalFinder.',
  updated: 'Byavuguruwe ku wa',
  date: '1 Mutarama 2027',
  contents: 'Kuri uru rupapuro',
  language: 'Soma mu',
  write: 'Twandikire',
  sections: [
    {
      id: 'can',
      title: 'Ibyo ushobora gukora',
      items: [
        'Gushaka no kugereranya abatanga serivisi mu Rwanda ukurikije serivisi, ahantu, igiciro, amanota n’iminsi bakora. Ntukeneye konti.',
        'Ufite konti ya BII: kureba ibyo wasabye, gusaba igiciro, kubona ibisubizo no guhagarika.',
        'Kubona nimero ya telefoni y’utanga serivisi mu gihe mufitanye akazi katararangira.',
      ],
      after: 'Wandikira Claude mu magambo yawe. Claude ni yo ishakisha.',
    },
    {
      id: 'connect',
      title: 'Uko uhuza Claude',
      items: [
        'Fungura Claude kuri mudasobwa cyangwa kuri claude.ai.',
        'Jya muri Settings, hanyuma Connectors, hanyuma Add custom connector.',
        'Andika izina BII LocalFinder n’iyi aderesi: {address}',
        'Mu kiganiro, kanda +, hanyuma Connectors, ufungure BII LocalFinder.',
        'Nubaza ibyo wasabye, Claude ikwereka buto yo kwinjira. Injira muri BII LocalFinder ukande Huza.',
      ],
      after: 'Claude ishobora guhindura aho ibintu biri. Niba ubona bitandukanye, shaka “Connectors” mu igenamiterere. Kuri konti y’ikigo, nyirayo ashobora kubanza kuyongeramo.',
    },
    {
      id: 'ask',
      title: 'Ibyo wabaza',
      items: [
        '“Nshakira umuplombiye i Kigali. Itiyo yo mu gikoni irava.”',
        '“Gereranya abafotozi babiri ba mbere b’ubukwe.”',
        '“Saba uyu ukora isuku igiciro cyo ku wa gatandatu saa tatu. Ntuye i Remera.”',
        '“Ese yasubije igiciro?”',
        '“Hagarika akazi ko gusiga amarangi. Twarimutse.”',
      ],
      after: 'Claude yumva n’Ikinyarwanda, ariko ishobora kwibeshya. Nibikunanira, gerageza Icyongereza cyangwa Igifaransa.',
    },
    {
      id: 'book',
      title: 'Uko gusaba serivisi bikorwa',
      items: [
        'Claude ikwereka utanga serivisi, serivisi, umunsi n’ahantu. Nta kintu cyoherezwa utaremera.',
        'Utanga serivisi abona ubusabe bwawe akagusubiza igiciro.',
        'Claude ikwereka igiciro n’umuyoboro. Wemerera igiciro ku rubuga rwacu. Ni bwo gusa akazi kaba kemejwe.',
        'Wishyura utanga serivisi ubwe. Claude ntishobora kwemera igiciro cyangwa kwishyura.',
      ],
      after: 'Tukoherereza n’ubutumwa busanzwe, bityo uhora uzi icyoherejwe mu izina ryawe.',
    },
    {
      id: 'data',
      title: 'Amakuru yawe',
      items: [
        'Claude ntibona ijambo banga ryawe. Ihabwa urufunguzo rufungura ibi gusa.',
        'Ibyo Claude isoma muri konti yawe bijya kuri Anthropic, ikigo gikora Claude, kandi gikurikiza amategeko yacyo.',
        'Ushobora kubihagarika muri Konti, hanyuma Abafasha ba AI bahujwe. Bihita bihagarara.',
        'Ijambo banga rishya na ryo rihagarika abahujwe bose.',
      ],
      after: 'Soma byinshi muri Politiki y’Ibanga, ahanditse “Umufasha wa AI”.',
    },
    {
      id: 'problems',
      title: 'Iyo bidakoze',
      items: [
        'Claude ntibona umuntu: gerageza umujyi munini uri hafi cyangwa irindi jambo. Hari aho abatanga serivisi bataragera.',
        'Claude igusaba kongera kwinjira: ni ibisanzwe nyuma y’igihe kirekire, nyuma yo guhindura ijambo banga, cyangwa iyo ishaka gukora birenze ibya mbere.',
        '“Uyu mufasha ntituzi”: kura connector muri Claude wongere uyishyiremo.',
        'Yahamagaye inshuro nyinshi cyane (“Too many calls”): tegereza isaha, cyangwa ukoreshe urubuga.',
      ],
      after: 'AI ishobora kwibeshya. Genzura byose mbere yo kwemera.',
    },
    {
      id: 'others',
      title: 'Abandi bafasha ba AI',
      text: 'Iyo aderesi ikora ku buryo rusange bwitwa MCP. Twayikoze dutekereza kuri Claude. Abandi bafasha bashobora kuyishakishamo, ariko ntitwizeza ko kwinjira bikora.',
    },
    {
      id: 'help',
      title: 'Ubufasha',
      text: 'Andikira {email} cyangwa uhamagare {phone}. Tubwire icyo wabajije n’icyo wabonye. Ntukigere wohereza ijambo banga.',
    },
  ],
};

export default text;
