import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Sera ya Faragha',
  intro: 'Ukurasa huu unasema BII LocalFinder inajua nini kukuhusu, kwa nini, nani anaweza kuona, na jinsi ya kufuta. Ni kwa tovuti na programu ya simu.',
  updated: 'Imesasishwa',
  date: '28 Desemba 2026',
  contents: 'Kwenye ukurasa huu',
  language: 'Soma kwa',
  write: 'Tuandikie',
  sections: [
    { id: 'who', title: 'Sisi ni nani', text: 'BII LocalFinder inaendeshwa na BII Technologies, Kigali, Rwanda. Sisi ndio tunaamua jinsi data yako inavyotumika. Kwa swali lolote kuhusu data yako, andika kwa {email} au piga {phone}.' },
    {
      id: 'collect',
      title: 'Tunachokusanya',
      items: [
        'Akaunti yako: jina, namba ya simu, barua pepe ukiitoa, picha, lugha na nenosiri. Nenosiri tunalihifadhi kwa namna ambayo hakuna mtu anayeweza kulisoma.',
        'Ukiingia kwa Google: jina, barua pepe, picha na namba ya akaunti yako ya Google.',
        'Ukiwa mtoa huduma: jina la biashara, huduma, bei, mji, saa za kazi, picha za kazi na timu. Kwa ukaguzi, unaweza kutuma kitambulisho, hati ya biashara au kibali.',
        'Kazi zako: maombi, mahali, picha, bei, nafasi ulizoweka, ujumbe, maoni, ripoti na migogoro.',
        'Ukituomba tukutafutie mtu: unachohitaji, mahali na namba yako ya simu. Huhitaji akaunti.',
        'Mahali ulipo, ukiruhusu tu au ukiandika mahali.',
        'Unachofanya hapa: utafutaji, kurasa unazofungua, unachohifadhi, na tangazo au kiungo kilichokuleta.',
        'Ukiwasha arifa: anwani ya simu au kivinjari chako, ili arifa zikufikie.',
        'Data ya kiufundi, kama anwani yako ya intaneti na aina ya simu au kivinjari. Kampuni inayoendesha seva zetu huirekodi ili huduma iwe salama.',
      ],
    },
    {
      id: 'why',
      title: 'Kwa nini tunaitumia',
      items: [
        'Kukupa huduma uliyoomba: akaunti, maombi, nafasi ulizoweka na ujumbe.',
        'Kukagua watoa huduma, kuzuia udanganyifu na kutatua matatizo. Hii inakulinda wewe, wengine na sisi.',
        'Kukuonyesha matokeo bora na kujua matangazo yapi yanafanya kazi.',
        'Kukutumia arifa na habari. Unazichagua kwenye mipangilio yako.',
        'Kufuata sheria.',
      ],
      after: 'Hatuuzi data yako.',
    },
    {
      id: 'see',
      title: 'Nani anaweza kuiona',
      items: [
        'Kila mtu, hata Google: ukurasa wa wazi wa mtoa huduma, wenye jina, picha, huduma, bei, mji na maoni. Picha za kazi zake zinaweza pia kuonekana kwenye ukurasa wa Mawazo. Maoni yanaonyesha jina la kwanza la mteja.',
        'Watoa huduma: ombi unalowatumia, au kazi unayoitangaza kwa wote.',
        'Mtu uliyekubaliana naye: namba yako ya simu na barua pepe, baada ya kukubaliana kuhusu kazi tu.',
        'Watu wanaofanya kazi kwetu: wanachohitaji kukagua watoa huduma, kukujibu na kutatua migogoro. Wao tu wanaweza kufungua vitambulisho.',
        'Ukituomba tukutafutie mtu: tunaweza kumpa mtu anayeweza kazi hiyo unachohitaji, mahali na namba yako.',
        'Polisi, mahakama au mamlaka nyingine, pale tu sheria inapotulazimisha.',
      ],
    },
    {
      id: 'companies',
      title: 'Kampuni zinazotusaidia',
      text: 'Kampuni hizi zinatufanyia kazi na zinapata tu zinachohitaji:',
      items: [
        'Vercel inaendesha tovuti na kuhesabu wanaotembelea. Kampuni nyingine zinahifadhi data na faili zetu, zinatuma barua pepe zetu na kutuambia kuhusu hitilafu.',
        'Google inatumika kwa kuingia na kwa arifa za Android. Expo inatuma arifa za programu. Kampuni ya kivinjari chako inatuma arifa za kivinjari.',
        'Mapbox inatafuta mahali. Picha za ramani zinatoka OpenStreetMap au ramani ya simu yako. Viwango vya fedha vinatoka kwenye huduma ya viwango. Kampuni hizi zinaweza kuona anwani yako ya intaneti.',
        'Ukilipia mpango mtandaoni, kampuni ya malipo inapokea malipo. Hatuoni wala kuhifadhi namba ya kadi yako.',
      ],
    },
    {
      id: 'ai',
      title: 'Msaidizi wa AI',
      text: 'Unapotumia msaidizi wa AI au utafutaji wa AI, maneno yako, na picha ukiiweka, huenda kwa kampuni ya AI: Google, Anthropic au Groq. Voyage AI inatusaidia kulinganisha utafutaji na kurasa za watoa huduma. Tunaondoa namba za simu, barua pepe na viungo tunavyovitambua, lakini si majina, wala kilichomo kwenye picha. Usiandike siri hapo. AI inaweza kukosea. Kama hutaki hili, tumia utafutaji wa kawaida na fomu ya kawaida.',
    },
    { id: 'abroad', title: 'Data nje ya Rwanda', text: 'Nyingi ya kampuni hizi zinahifadhi data kwenye kompyuta zilizo nje ya Rwanda, kwa mfano Ulaya au Marekani. Tunazitumia tu kinachohitajika kwa kazi iliyotajwa hapo juu.' },
    {
      id: 'time',
      title: 'Tunaihifadhi kwa muda gani',
      items: [
        'Akaunti yako na kurasa zako: mpaka uzifute.',
        'Vitambulisho na vibali: hadi miezi 6 baada ya ukaguzi.',
        'Ushahidi wa mgogoro: hadi miezi 12, na mpaka mgogoro ufungwe.',
        'Ombi la kutafutiwa mtu: hadi miezi 12.',
        'Matembezi, utafutaji na mazungumzo ya AI: hadi miezi 12.',
        'Arifa ulizosoma: hadi miezi 6.',
        'Kumbukumbu za kazi, bei na malipo: kwa muda tunaozihitaji kwa ajili ya mtu mwingine, hesabu na sheria.',
      ],
    },
    {
      id: 'rights',
      title: 'Haki zako',
      text: 'Unaweza:',
      items: [
        'kuona data yako na kupakua nakala (Akaunti, kisha “Faragha na data”);',
        'kuisahihisha kwenye akaunti yako;',
        'kuifuta (tazama sehemu inayofuata);',
        'kutuomba tuache au tupunguze matumizi fulani, au kukataa habari;',
        'kuondoa ruhusa, kama mahali ulipo au arifa, kwenye simu au kivinjari chako.',
      ],
      after: 'Unaweza pia kuandika kwa {email}. Tunajibu ndani ya siku 30, na ni bure. Kama hujaridhika na jibu letu, unaweza kulalamika kwa Ofisi ya Ulinzi wa Data na Faragha ya Rwanda (dpo.gov.rw).',
    },
    {
      id: 'delete-account',
      title: 'Futa akaunti yako',
      items: [
        'Kwenye tovuti au programu: fungua Akaunti, kisha “Faragha na data”, kisha futa akaunti. Kama huna nenosiri, tengeneza kwanza kwa “Umesahau nenosiri”.',
        'Au andika kwa {email} kutoka barua pepe ya akaunti yako, au piga {phone}. Kwanza tunahakikisha kwamba ni wewe.',
        'Kama huna akaunti lakini ulituomba tukutafutie mtu, andika au piga pia, nasi tutafuta namba yako.',
      ],
      after: 'Kisha tunafuta jina, simu, barua pepe, picha, ukurasa wa mtoa huduma, picha za kazi, ujumbe, mazungumzo ya AI, ulivyohifadhi na arifa. Mtu mwingine anabaki na kumbukumbu ya kazi mliyofanya pamoja, bila jina lako: huduma, maandishi ya ombi, picha zake, bei na tarehe. Huwezi kurudisha. Nakala za usalama zinaweza kubaki muda kidogo zaidi.',
    },
    { id: 'browser', title: 'Tunachohifadhi kwenye kivinjari chako', text: 'Tunatumia vidakuzi (cookies) tu ili ubaki umeingia na uwe salama. Kivinjari chako pia kinakumbuka lugha, rangi, fomu ambazo hujamaliza na namba ya nasibu ya tembeleo lako. Namba hiyo hudumu siku 30 na inatuonyesha tangazo lililokuleta. Haina jina lako, lakini ukifungua akaunti tunaweza kuiunganisha nayo. Kivinjari chako kikituma ishara ya “Global Privacy Control”, hatutengenezi namba hii. Hatutumii vidakuzi vya matangazo vya kampuni nyingine.' },
    { id: 'safety', title: 'Jinsi tunavyoilinda', text: 'Data husafiri kwenye muunganisho uliofungwa (encrypted). Vitambulisho vinahifadhiwa mahali pa siri. Hakuna mfumo ulio salama kabisa. Data yako ikipotea au kuibwa, tunaiambia mamlaka kama sheria inavyosema, na tunakuambia wewe kama inaweza kukudhuru.' },
    { id: 'children', title: 'Watoto', text: 'BII LocalFinder ni kwa watu wenye miaka 18 au zaidi. Kama unadhani mtoto amefungua akaunti, tuandikie nasi tutaifuta.' },
    { id: 'changes', title: 'Mabadiliko', text: 'Tukibadilisha ukurasa huu, tunabadilisha tarehe iliyo juu. Kama badiliko ni muhimu, tunakuambia pia kwenye akaunti yako.' },
  ],
};

export default text;
