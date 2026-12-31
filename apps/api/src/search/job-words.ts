/**
 * What people type when they look for someone, in five languages, and the
 * categories that answer it. `*` stands for any ending. The longest entry wins,
 * so "web design" is not also read as "design".
 */
const WORDS: [categories: string[], words: string][] = [
  [['home-services-cleaning'], 'laundry and iron*, ironing, water tank clean*, carpet clean*, sofa clean*, kumesa, gufura, lessive, repassage, lavanderia, lavado de ropa, kufua, clean*, laundry, housekeep*, maid, maids, isuku, gusukura, gukubura, menage, nettoy*, limpi*, usafi, msafishaji, kusafisha'],
  [['home-services-plumbing'], 'shower*, bathroom*, water tank*, pump, pumps, dushe, robine, ikigega, ibigega, imiyoboro, douche*, plumb*, plumm*, plumer*, plomb*, umuplomb*, abaplomb*, umupulomb*, abapulomb*, fontaner*, pipe, pipes, leak*, tap, taps, toilet*, sink, sinks, drain*, water, amazi, umusarani, ubwiherero, eau, robinet*, fuite*, tuyau*, agua, fuga, fugas, grifo*, maji, bomba, mabomba, choo'],
  [['home-services-electrical'], 'solar panel*, generator*, inverter*, battery backup*, ceiling fan*, electric cooker*, switches, prize, imirasire, panneau solaire, panneaux solaires, jenereta, sola, electri*, elektri*, wiring, wire, wires, socket*, light, lights, lighting, bulb*, breaker*, solar, power, amashanyarazi, umuriro, amatara, courant, umeme, stima'],
  [['home-services-painting'], 'wallpaper*, varnish*, verini, vernis*, papier peint, paint*, peint*, pintor*, pintur*, irangi, amarangi, gusiga amarangi, rangi'],
  [['events-event-planning'], 'baby shower*, concert plan*, graduation part*, traditional wedding plan*, usher*, event usher*, protocol, abakira abashyitsi, event plan*, wedding plan*, party plan*, conference plan*, launch plan*, planner*, event organi*, organisateur*, organizador*, gutegura ibirori, gutegura ubukwe, mpangaji*'],
  [['events-decoration'], 'baby shower decor*, tent, tents, tent and chair*, tent hire, chair hire, amahema, decor*, balloon*, ballon*, flower*, floral, fleur*, flores, globos, imitako, gutaka, indabo, mapambo, maua'],
  [['events-catering'], 'cake*, gato, keki, gateau*, tarta, tartas, barbecue, bbq, brochette*, amaburusheti, nyama choma, snack*, waiter*, waitress*, serveur*, drinks, bartender*, cater*, food, cook, cooks, cooking, chef, chefs, buffet*, ibiryo, ibiribwa, umutetsi, abatetsi, guteka, traiteur*, cuisin*, nourriture, comida, cociner*, chakula, mpishi, upishi'],
  [['events-dj'], 'karaoke, dj, djs, deejay*, disc jockey*, sound system*, stage light*'],
  [
    ['events-mc-entertainment'],
    'mc, mcs, piano*, violin*, inanga, comedian*, umunyarwenya, emcee*, host, hosts, umushyushyarugamba, abashyushyarugamba, umusangiza w amagambo, maitre de ceremonie*, animateur*, maestro de ceremonia*, presentador*, mshereheshaji, ' +
      'band, bands, live music, singer*, musician*, choir*, orchestra*, orchestre*, dance*, dancing, drummer*, guitar*, saxophon*, pianist*, umuririmbyi, abaririmbyi, abacuranzi, umucuranzi, ababyinnyi, intore, abakaraza, ' +
      'chanteur*, chanteuse*, musicien*, chorale*, danseu*, cantante*, musico, musicos, coro, bailarin*, bendi, mwimbaji, waimbaji, kwaya, wachezaji ngoma',
  ],
  [['events-photography'], 'photo*, foto*, photgr*, portrait*, picture, pictures, umufotozi, abafotozi, gufotora, amafoto, ifoto, picha, mpiga picha, wapiga picha'],
  [['events-photography', 'technology-wifi-and-cctv'], 'camera*, kamera'],
  [['events-dj', 'events-mc-entertainment', 'music-film-music-production'], 'music, musique, musica, umuziki, muziki'],
  [
    ['music-film-music-production'],
    'music production, music producer*, producer*, producteur*, productor*, umuproducer, song record*, record song*, recording, record a song, recording studio*, sound engineer*, beat, beats, beat mak*, beatmaker*, mixing, mastering, jingle*, songwrit*, podcast*, choir record*, radio advert*, online music release*, voice over*, indirimbo, enregistrement, grabacion*, kurekodi, gutunganya umuziki',
  ],
  [['music-film-music-production', 'events-photography'], 'studio, studios, sitidiyo'],
  [['music-film-film-making'], 'film, films, filming, film mak*, filmmak*, movie*, cinema*, sinema, filime, filamu, pelicula*, documentar*, drone, drones, droni, dron, videograph*, music video*, video clip*, videoclip*, advert film*, live stream*'],
  [['technology-video-editing'], 'podcast edit*, photo slideshow*, video edit*, music video edit*, film edit*, editor, editors, montage, monteur*, editar video*, edicion de video*, subtitle*, animation*, motion graphic*, gutunganya videwo, uhariri wa video, mhariri wa video'],
  [['music-film-film-making', 'technology-video-editing'], 'video, videos, videwo, amashusho'],
  [
    ['technology-software-development'],
    'software*, school management*, stock and sales*, booking system*, ussd*, database*, app, apps, application*, mobile app*, phone app*, cross platform app*, developer*, developpeur*, desarrollador*, programmer*, programming, computer program*, programmeur*, programador*, engineer*, ingenieur*, ingenier*, coder*, coding, logiciel*, api, ' +
      'website develop*, website maint*, web develop*, business management system*, management system*, payment setup, online payment*, ai assistant*, chatbot*, porogaramu, porogaramu za mudasobwa, porogaramu ya telefoni, programu, programu ya simu',
  ],
  [['technology-web-design', 'technology-software-development'], 'blog*, one page website*, web, website*, web design*, website design*, website redesign*, webdesign*, web site*, site web, sites web, sitio web, pagina web, online shop*, online store*, ecommerce, e commerce, boutique en ligne, tienda en linea, app screen*, urubuga, imbuga, imbuga za interineti, urubuga rwa interineti, tovuti'],
  [['technology-graphic-design'], 'brand identity*, social media post design*, signboard*, t shirt design*, menu design*, certificate*, book and magazine*, presentation design*, graphi*, grafi*, logo, logos, logo design*, poster*, flyer*, banner*, affiche*, cartel, carteles, business card*, invitation*, invitacion*, packaging, icyapa, ibyapa, ubutumire, nembo, bango, mabango, mwaliko, mialiko'],
  [['technology-graphic-design', 'technology-web-design'], 'design*, disen*'],
  [['technology-digital-marketing'], 'youtube and tiktok*, tiktok, google maps*, whatsapp business*, facebook*, instagram*, marketing, digital market*, marketer*, seo, google search*, advert*, ads, publicite*, publicidad, social media, content writ*, reseaux sociaux, redes sociales, imbuga nkoranyambaga, kwamamaza, iyamamaza, matangazo, mitandao ya kijamii, masoko'],
  [['technology-computer-and-phone-repair'], 'phone screen*, phone battery*, tablet*, virus*, windows and office*, game console*, playstation*, computer*, laptop*, phone*, iphone*, smartphone*, printer*, data recover*, mudasobwa, telefoni, ordinateur*, telephone*, imprimante*, ordenador*, computadora*, telefono*, impresora*, kompyuta, simu'],
  [['technology-wifi-and-cctv'], 'alarm*, doorbell*, video doorbell*, door access*, tv and decoder*, tv install*, decoder*, dekoderi, wifi, wi fi, cctv, security camera*, internet, interineti, router*, network*, camera de surveillance, cameras de surveillance, camera de securite, cameras de securite, camaras de seguridad, camera z umutekano, kamera z umutekano, kamera za usalama'],
  [
    ['business-business-advice'],
    'business, business advi*, business consult*, business plan*, business regist*, company regist*, advisory, advisor*, adviser*, consult*, project proposal*, market research, hr, hr and staff advice, human resources, staff training, loan*, tender*, ngo regist*, cv, cvs, translat*, inguzanyo, traduct*, traducc*, tafsiri, ' +
      'ubujyanama, umujyanama, abajyanama, gutegura umushinga, conseil*, asesor*, consejer*, mshauri, washauri, ushauri',
  ],
  [
    ['business-accounting-and-tax'],
    'account*, bookkeep*, tax, taxes, tax declaration*, tax advi*, audit, audits, auditor, auditors, payroll, financial report*, financial advi*, budget and money advice, cpa, vat, ebm, tva, social security*, year end account*, stock count*, ' +
      'ibaruramari, umucungamari, abacungamari, imisoro, umusoro, comptab*, impot, impots, fiscalite, contador, contadora, contabil*, impuesto*, mhasibu, wahasibu, uhasibu, kodi ya mapato',
  ],
  // Not offered here. Without this line, "interior designer" would find web designers.
  [[], 'interior design*, fashion design*, web host*'],
];

const ENTRIES = WORDS.flatMap(([categories, words]) =>
  words.split(', ').map((word) => {
    const text = word.replace('*', '');
    return { categories, length: text.length, pattern: new RegExp(`^${text}${word.endsWith('*') ? '[a-z0-9]*' : ''}(?= |$)`) };
  }),
).sort((a, b) => b.length - a.length);

const fold = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export interface JobSearch {
  /** Category slugs that answer the words. */
  categories: string[];
  /** The words that named the job, for the titles and texts of offers. */
  phrases: string[];
}

/** The jobs named in a search, or null when it names none, such as a person's name. */
export function jobsIn(text: string): JobSearch | null {
  let rest = fold(text.slice(0, 200));
  const categories = new Set<string>();
  const phrases = new Set<string>();
  while (rest) {
    const entry = ENTRIES.find(({ pattern }) => pattern.test(rest));
    const found = entry ? entry.pattern.exec(rest)![0] : rest.split(' ', 1)[0];
    if (entry?.categories.length) {
      entry.categories.forEach((slug) => categories.add(slug));
      phrases.add(found);
    }
    rest = rest.slice(found.length).trimStart();
  }
  return categories.size ? { categories: [...categories], phrases: [...phrases] } : null;
}

/** `web design`, `logo` → `(web:* & design:*) | (logo:*)`. Holds only a-z and 0-9, so it is always a valid query. */
export const phrasesToTsQuery = (phrases: string[]) =>
  phrases.map((phrase) => `(${phrase.split(' ').map((word) => `${word}:*`).join(' & ')})`).join(' | ');
