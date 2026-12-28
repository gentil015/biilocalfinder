import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Vigezo na Masharti',
  intro: 'Hizi ni sheria za kutumia BII LocalFinder, kwenye tovuti na kwenye programu. Zimeandikwa kwa maneno rahisi. Tafadhali zisome kabla ya kufungua akaunti.',
  version: 'Toleo',
  updated: 'Ilisasishwa mwisho',
  date: '28 Desemba 2026',
  contents: 'Kwenye ukurasa huu',
  language: 'Soma kwa',
  write: 'Tuandikie',
  sections: [
    { id: 'who', title: 'Sisi ni nani', text: 'BII LocalFinder inaendeshwa na BII Technologies jijini Kigali, Rwanda. Inasaidia watu kupata mtu wa kufanya kazi, kuomba bei, kuweka nafasi na kutoa maoni. Unaweza kutufikia kwa {email} au {phone}.' },
    { id: 'agree', title: 'Kukubali sheria hizi', text: 'Kila mtu anaweza kuangalia, na kutuomba tumtafutie mtu, bila akaunti. Ili kumwomba mtoa huduma bei, kuweka nafasi au kutoa huduma, unahitaji akaunti. Unakubali sheria hizi unapoifungua. Kama hukubaliani nazo, tafadhali usifungue akaunti.' },
    {
      id: 'account',
      title: 'Akaunti yako',
      items: [
        'Lazima uwe na umri wa miaka 18 au zaidi.',
        'Toa jina lako la kweli na nambari ya simu au barua pepe iliyo yako. Zisasishe zinapobadilika.',
        'Weka nenosiri na misimbo yako siri. Timu yetu haiombi kamwe.',
        'Kama mtu mwingine ametumia akaunti yako, badilisha nenosiri na utuambie kwa {email} au {phone}.',
        'Usijifanye mtu mwingine, na usifungue akaunti mpya ili kukwepa kizuizi.',
        'Unawajibika kwa yanayofanywa kwa akaunti yako, isipokuwa sheria ikisema vingine.',
      ],
    },
    { id: 'independent', title: 'Watoa huduma wanajitegemea', text: 'Watoa huduma ni watu na biashara zinazojitegemea. Si wafanyakazi wetu, mawakala wetu wala washirika wetu. Makubaliano ya kazi ni kati ya mteja na mtoa huduma. Sisi si sehemu ya makubaliano hayo.' },
    {
      id: 'clients',
      title: 'Kama wewe ni mteja',
      items: [
        'Omba tu kazi unazohitaji kweli, na ueleze kazi, mahali na wakati kwa usahihi.',
        'Kabla ya kukubali bei, angalia kilichojumuishwa, kisichojumuishwa na siku.',
        'Mpe mtoa huduma njia salama ya kufika mahali pa kazi, na ulipe mlichokubaliana.',
        'Kama huwezi kuwepo kwa wakati, mwambie mtoa huduma mapema iwezekanavyo.',
      ],
    },
    {
      id: 'providers',
      title: 'Kama wewe ni mtoa huduma',
      items: [
        'Toa tu kazi unazoweza kweli, kwa bei, picha na mahali pa kweli.',
        'Sema wazi katika bei yako kilichojumuishwa na kinachogharimu zaidi.',
        'Fika kwa wakati mliokubaliana na ufanye kazi vizuri na kwa usalama.',
        'Lazima uwe na vibali, bima na karatasi za kodi ambazo sheria inataka kwa kazi yako. Kwa kazi fulani, kama umeme, tunakuomba ututumie kibali.',
        'Baadhi ya kurasa za watoa huduma huonekana tu baada ya timu yetu kukubali.',
      ],
    },
    { id: 'checks', title: 'Maana ya “Imethibitishwa”', text: 'Timu yetu inaweza kukagua hati ambazo mtoa huduma anatuma, kama kitambulisho, hati ya biashara au kibali. “Imethibitishwa” maana yake tulikagua hati kama hiyo siku moja. Si ahadi kwamba kazi itakuwa nzuri au salama. Tunaweza kuondoa alama hiyo, na inaweza kuisha muda. Tumia pia uamuzi wako mwenyewe kila wakati.' },
    {
      id: 'booking',
      title: 'Jinsi kuweka nafasi kunavyofanya kazi',
      items: [
        'Kuomba bei ni bure, na si kuweka nafasi.',
        'Mtoa huduma anatuma bei. Mteja akikubali, nafasi imewekwa.',
        'Kila upande unaweza kughairi kwenye programu au tovuti kabla ya kazi kuanza.',
        'Ukitaka kubadilisha siku, kazi au bei, kubalianeni kwenye mazungumzo ya hapa, ili nyote muwe nayo kwa maandishi.',
      ],
    },
    {
      id: 'money',
      title: 'Pesa',
      items: [
        'Wateja huwalipa watoa huduma moja kwa moja. Hatupokei, hatushiki wala hatupitishi pesa hizo, na hatuchukui sehemu yoyote.',
        'Kabla ya kazi kuanza, kubalianeni bei, lini na jinsi ya kulipa, na kinachotokea kwa malipo ya awali mtu akighairi.',
        'Kwa kuwa pesa hizo hazitufikii, hatuwezi kuzirudisha. Tunaweza kuwasaidia kuzungumza (tazama “Jambo likienda vibaya”).',
        'Watoa huduma wanaweza kutumia BII LocalFinder bure, na wanaweza kuchagua mpango wa kulipia. Unaona bei na unachopata kabla ya kuchagua. Ukilipa mtandaoni, kampuni ya malipo hupokea malipo.',
        'Unaweza kughairi mpango wakati wowote kwenye mipangilio yake. Kama unafikiri malipo ya mpango si sahihi, andika kwa {email} nasi tutayakagua.',
      ],
    },
    {
      id: 'not-allowed',
      title: 'Yasiyoruhusiwa',
      items: [
        'Udanganyifu, karatasi bandia, akaunti bandia, picha bandia za kazi au kazi za uongo.',
        'Vitisho, matusi, chuki, unyanyasaji wa kijinsia au vurugu.',
        'Kuomba au kutoa kitu chochote kinachovunja sheria.',
        'Kununua maoni, kuandika ya uongo, au kumshinikiza mtu atoe maoni mazuri.',
        'Kutuma matangazo kwa watu ambao hawakuomba, au kutumia nambari au anwani ya mtu kwa jambo lingine.',
        'Kuvamia jukwaa, kulivuruga, au kunakili data yake kwa roboti.',
      ],
    },
    { id: 'reviews', title: 'Maoni', text: 'Mteja aliye na kazi iliyokamilika pekee ndiye anaweza kuandika maoni, mara moja kwa kila kazi na ndani ya siku 60. Andika kilichotokea kweli. Usiweke taarifa za faragha au matusi. Mtu yeyote anaweza kuripoti maoni. Tunaweza kuficha maoni yanayovunja sheria hizi. Maoni ni ya aliyeyaandika, si yetu.' },
    { id: 'content', title: 'Picha na maneno yako', text: 'Unachoweka hapa kinabaki kuwa chako. Unaturuhusu, bila malipo, kukihifadhi, kukionyesha na kubadilisha ukubwa au lugha yake ili jukwaa lifanye kazi, na kuonyesha kurasa za umma na picha za kazi tunapotambulisha BII LocalFinder. Ukifuta kitu, tunaacha kukionyesha. Weka tu picha na maandishi unayoruhusiwa kutumia. Jina, nembo, muundo na programu zetu ni mali yetu. Tafadhali usizinakili.' },
    { id: 'ai', title: 'Msaidizi wa AI', text: 'Msaidizi wa AI anaweza kukosea. Angalia bei, tarehe na majina kabla ya kukubali jambo. Hawezi kukuwekea nafasi bila idhini yako. Sera ya Faragha inaeleza maneno yako yanakwenda wapi.' },
    {
      id: 'problems',
      title: 'Jambo likienda vibaya',
      items: [
        'Kwanza zungumza na mtu mwingine, kwenye mazungumzo ya hapa ukiweza.',
        'Kama haisaidii, fungua mgogoro kwenye kazi hiyo. Timu yetu inasoma pande zote mbili na kuangalia ushahidi. Tunaweza kupendekeza suluhisho na kuchukua hatua kwa akaunti, lakini sisi si mahakama.',
        'Unaweza kuripoti mtu au ukurasa wakati wowote. Kama mtu yuko hatarini, piga simu polisi kwanza.',
        'Unaweza kwenda mahakamani au kwa mamlaka nyingine wakati wowote.',
      ],
    },
    { id: 'blocking', title: 'Tunapozuia au kufunga akaunti', text: 'Mtu akivunja sheria hizi, akidanganya au akiweka watu hatarini, tunaweza kuficha ukurasa, kusimamisha kuweka nafasi, au kufunga akaunti kwa muda au kabisa. Tunaangalia uzito wa jambo na ushahidi. Kama unafikiri tumekosea, andika kwa {email} au piga {phone}, na mtu ataangalia tena. Unaweza kufuta akaunti yako wakati wowote kwenye “Faragha na data”.' },
    { id: 'responsibility', title: 'Tunachowajibika nacho', text: 'Tunajitahidi jukwaa lifanye kazi na liwe salama, lakini hatuwezi kuahidi kwamba litafanya kazi kila wakati au halina makosa. Sisi hatufanyi kazi hizo, kwa hiyo hatuwajibiki kwa kazi, matendo au ahadi za wateja na watoa huduma, kwa kadiri sheria inavyoruhusu. Hakuna kitu hapa kinachoondoa haki ambazo sheria inakupa, au wajibu ambao sheria haituruhusu kuukataa.' },
    { id: 'privacy', title: 'Data yako', text: 'Sera ya Faragha inaeleza tunachojua kukuhusu, kwa nini, nani anaweza kukiona na jinsi ya kukifuta.' },
    { id: 'law', title: 'Sheria', text: 'Sheria ya Rwanda inatumika kwa masharti haya, na mahakama za Rwanda ndizo zinazoamua. Kama unaishi nchi nyingine, unabaki na haki ambazo sheria yake inakupa kila wakati. Kama lugha mbili za ukurasa huu zinasema mambo tofauti, maandishi ya Kiingereza ndiyo yanayotumika.' },
    { id: 'changes', title: 'Mabadiliko', text: 'Tukibadilisha sheria hizi, tunabadilisha toleo na tarehe iliyo juu. Kama badiliko ni muhimu, tunakuambia kwenye akaunti yako kabla halijaanza. Kama hukubali, unaweza kuacha kutumia jukwaa na kufuta akaunti yako.' },
  ],
};

export default text;
