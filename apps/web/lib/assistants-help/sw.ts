import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Tumia BII LocalFinder ndani ya Claude',
  intro: 'Mwombe Claude akutafutie fundi bomba, alinganishe bei au aangalie nafasi uliyoweka. Anatumia watoa huduma na bei halisi za BII LocalFinder.',
  updated: 'Ilisasishwa',
  date: '1 Januari 2027',
  contents: 'Kwenye ukurasa huu',
  language: 'Soma kwa',
  write: 'Tuandikie',
  sections: [
    {
      id: 'can',
      title: 'Unachoweza kufanya',
      items: [
        'Kutafuta na kulinganisha watoa huduma Rwanda kwa huduma, mahali, bei, alama na siku za kazi. Huhitaji akaunti.',
        'Ukiwa na akaunti ya BII: kuona nafasi zako, kuomba bei, kuona majibu na kughairi.',
        'Kupata namba ya simu ya mtoa huduma wakati mna kazi ambayo haijaisha.',
      ],
      after: 'Unamwandikia Claude kwa maneno yako. Claude ndiye anayetafuta.',
    },
    {
      id: 'connect',
      title: 'Unganisha Claude',
      items: [
        'Fungua Claude kwenye kompyuta au claude.ai.',
        'Nenda Settings, kisha Connectors, kisha Add custom connector.',
        'Andika jina BII LocalFinder na anwani hii: {address}',
        'Kwenye mazungumzo, bonyeza +, kisha Connectors, uwashe BII LocalFinder.',
        'Ukiuliza kuhusu nafasi zako, Claude anaonyesha kitufe cha kuingia. Ingia BII LocalFinder na ubonyeze Unganisha.',
      ],
      after: 'Claude anaweza kubadilisha menyu zake. Kama yako ni tofauti, tafuta “Connectors” kwenye mipangilio. Kwenye akaunti ya kampuni, mmiliki anaweza kuhitaji kuiongeza kwanza.',
    },
    {
      id: 'ask',
      title: 'Mambo ya kuuliza',
      items: [
        '“Nitafutie fundi bomba Kigali. Bomba la jikoni linavuja.”',
        '“Linganisha wapiga picha wawili wa kwanza wa harusi.”',
        '“Mwombe huyu msafishaji bei ya Jumamosi saa tatu asubuhi. Ninaishi Remera.”',
        '“Je, amejibu na bei?”',
        '“Ghairi kazi yangu ya kupaka rangi. Tumehama.”',
      ],
    },
    {
      id: 'book',
      title: 'Jinsi kuweka nafasi kunavyofanya kazi',
      items: [
        'Claude anakuonyesha mtoa huduma, huduma, siku na mahali. Hakuna kinachotumwa kabla hujakubali.',
        'Mtoa huduma anapata ombi lako na kujibu na bei.',
        'Claude anaonyesha bei na kiungo. Unaikubali kwenye tovuti yetu. Hapo tu ndipo inakuwa nafasi.',
        'Unamlipa mtoa huduma moja kwa moja. Claude hawezi kukubali bei wala kulipa.',
      ],
      after: 'Tunakutumia pia ujumbe wa kawaida, ili ujue daima kilichotumwa kwa jina lako.',
    },
    {
      id: 'data',
      title: 'Taarifa zako',
      items: [
        'Claude hapati nenosiri lako kamwe. Anapata ufunguo unaofungua mambo haya tu.',
        'Anachosoma Claude kwenye akaunti yako huenda kwa Anthropic, kampuni inayotengeneza Claude, kwa sheria zake.',
        'Unaweza kusitisha katika Akaunti, kisha Wasaidizi wa AI waliounganishwa. Inasimama mara moja.',
        'Nenosiri jipya pia linasitisha miunganisho yote.',
      ],
      after: 'Soma zaidi kwenye Sera yetu ya Faragha, chini ya “Msaidizi wa AI”.',
    },
    {
      id: 'problems',
      title: 'Isipofanya kazi',
      items: [
        'Claude hapati mtu: jaribu mji mkubwa ulio karibu au neno jingine. Sehemu nyingine bado hakuna aliyejiunga.',
        'Claude anaomba uingie tena: ni kawaida baada ya muda mrefu, baada ya nenosiri jipya, au anapohitaji kufanya zaidi ya awali.',
        '“Msaidizi huyu hajulikani”: ondoa connector kwenye Claude na uiongeze tena.',
        'Miito mingi mno (“Too many calls”): subiri saa moja, au tumia tovuti.',
      ],
      after: 'AI inaweza kukosea. Angalia maelezo kabla ya kukubali.',
    },
    {
      id: 'others',
      title: 'Wasaidizi wengine wa AI',
      text: 'Anwani hiyo hiyo inafuata kiwango huria cha MCP. Tuliitengeneza tukimfikiria Claude. Wasaidizi wengine wanaweza kutafuta nayo, lakini hatuahidi kuwa kuingia kutafanya kazi huko.',
    },
    {
      id: 'help',
      title: 'Msaada',
      text: 'Andika kwa {email} au piga {phone}. Tuambie ulichouliza na ulichoona. Usitume nenosiri lako kamwe.',
    },
  ],
};

export default text;
