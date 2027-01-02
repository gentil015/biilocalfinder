// Bounded service retrieval for AI prompts.
//
// The marketplace now has hundreds of services. Sending every service to the
// model on every turn makes the prompt enormous (the measured Gemini request
// was ~25,000 input tokens), which dominates time-to-first-token. Instead we
// send a compact category index plus only the services that plausibly match
// the user's sentence. The model can still fall back to a category or to
// free-text keywords, so a retrieval miss never breaks the search — it just
// sends a smaller, still-relevant list.
//
// This is deliberately lexical and dependency-free: it runs on the already
// cached catalog, costs microseconds, and never calls the database or network.

export interface RetrievableService {
  /** `${categorySlug}/${serviceSlug}` — the handle the model may output. */
  key: string;
  name: string;
  /** Human-readable category name, used for matching and the category index. */
  category?: string | null;
}

export interface ServiceRetrievalOptions {
  /** Maximum number of services sent to the model. */
  limit?: number;
}

// Enough to include every service of a few relevant categories without
// approaching the old full-catalog payload.
export const DEFAULT_SERVICE_CANDIDATE_LIMIT = 60;

const STOPWORDS = new Set([
  'a', 'an', 'and', 'any', 'are', 'as', 'at', 'be', 'been', 'but', 'by',
  'can', 'could', 'do', 'does', 'for', 'from', 'get', 'got', 'have', 'help',
  'her', 'him', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its',
  'just', 'me', 'my', 'need', 'needs', 'of', 'on', 'or', 'our', 'please',
  'some', 'someone', 'something', 'that', 'the', 'their', 'them', 'then',
  'there', 'these', 'they', 'this', 'to', 'today', 'tomorrow', 'us', 'want',
  'was', 'we', 'were', 'what', 'when', 'where', 'which', 'who', 'will',
  'with', 'would', 'you', 'your',
  // Common French / Swahili filler that would otherwise add noise.
  'avec', 'dans', 'des', 'du', 'est', 'et', 'la', 'le', 'les', 'mon', 'pour',
  'une', 'un', 'na', 'kwa', 'ya', 'wa', 'za', 'ni',
]);

// Multilingual concept expansion. Kinyarwanda/French/Spanish/Swahili words are
// mapped to the English words used in service names and slugs, so a client who
// writes "umufundi w'amazi" or "plombier" still retrieves plumbing candidates.
// Only the expansion terms are matched; the original words are kept too.
const CONCEPTS: Array<{ triggers: string[]; expand: string[] }> = [
  { triggers: ['plumb', 'plumber', 'plomberie', 'plombier', 'umuplomb', 'abaplomb', 'umupulomb', 'abapulomb', 'leak', 'pipe', 'tap', 'sink', 'toilet', 'drain', 'drainage', 'water', 'amazi', 'umuyoboro', 'robinet', 'fuite', 'agua', 'fontanero', 'bomba', 'maji'], expand: ['plumbing', 'pipe', 'leak', 'water', 'drain'] },
  { triggers: ['electric', 'electrical', 'electricity', 'wiring', 'wire', 'socket', 'light', 'umuriro', 'courant', 'electricite', 'electricidad', 'umeme', 'stima'], expand: ['electrical', 'electric', 'wiring', 'light'] },
  { triggers: ['clean', 'cleaning', 'cleaner', 'housekeeping', 'maid', 'isuku', 'menage', 'limpieza', 'usafi'], expand: ['cleaning', 'clean'] },
  { triggers: ['carpenter', 'carpentry', 'wood', 'woodwork', 'furniture', 'imbaho', 'menuiserie', 'menuisier', 'carpintero', 'useremala'], expand: ['carpentry', 'wood', 'furniture'] },
  { triggers: ['paint', 'painting', 'painter', 'peinture', 'peintre', 'pintura', 'pintor', 'amarangi'], expand: ['painting', 'paint'] },
  { triggers: ['car', 'vehicle', 'auto', 'automotive', 'mechanic', 'garage', 'imodoka', 'voiture', 'coche', 'auto', 'gari'], expand: ['automotive', 'car', 'repair'] },
  { triggers: ['build', 'building', 'construction', 'mason', 'masonry', 'builder', 'amakaro', 'ubwubatsi', 'construction', 'albanileria', 'ujenzi'], expand: ['construction', 'building', 'bricklaying'] },
  { triggers: ['vet', 'veterinary', 'veterinarian', 'veterineri', 'animal', 'livestock', 'cow', 'goat', 'pig', 'chicken', 'dog', 'cat', 'amatungo', 'inka', 'ihene', 'ingurube', 'inkoko', 'imbwa', 'veterinaire', 'vache', 'veterinario', 'vaca', 'mifugo', 'kuku'], expand: ['veterinary', 'treatment', 'animal'] },
  { triggers: ['driver', 'driving', 'chauffeur', 'umushoferi', 'abashoferi', 'shoferi', 'gutwara', 'dereva', 'madereva', 'conductor', 'chofer'], expand: ['driver', 'driving'] },
  { triggers: ['makeup', 'manicure', 'pedicure', 'nail', 'nails', 'maquillage', 'maquillaje', 'ibirungo', 'inzara', 'vipodozi', 'kucha'], expand: ['make', 'up', 'nails'] },
  { triggers: ['hair', 'haircut', 'barber', 'salon', 'beauty', 'umusatsi', 'coiffure', 'coiffeur', 'peluqueria', 'nywele'], expand: ['beauty', 'hair', 'barber'] },
  { triggers: ['food', 'catering', 'cook', 'chef', 'caterer', 'ibiryo', 'nourriture', 'comida', 'chakula'], expand: ['catering', 'food', 'cook'] },
  { triggers: ['photo', 'photography', 'photographer', 'camera', 'amafoto', 'photographie', 'fotografia', 'picha'], expand: ['photography', 'photo'] },
  { triggers: ['tutor', 'tutoring', 'teacher', 'lesson', 'school', 'umwarimu', 'professeur', 'profesor', 'mwalimu'], expand: ['tutoring', 'teacher', 'lesson'] },
  { triggers: ['security', 'guard', 'cctv', 'surveillance', 'umutekano', 'securite', 'seguridad', 'usalama'], expand: ['security', 'guard', 'cctv'] },
  { triggers: ['garden', 'gardening', 'lawn', 'plant', 'ubusitani', 'jardin', 'jardineria', 'bustani'], expand: ['gardening', 'garden'] },
  { triggers: ['move', 'moving', 'relocation', 'transport', 'demenagement', 'mudanza', 'usafirishaji'], expand: ['moving', 'transport'] },
  { triggers: ['weld', 'welding', 'metal', 'gate', 'soudure', 'soldadura', 'kuchomelea'], expand: ['welding', 'metal'] },
  { triggers: ['child', 'childcare', 'babysit', 'babysitter', 'nanny', 'umwana', 'enfant', 'nino', 'mtoto'], expand: ['childcare', 'babysitting'] },
  { triggers: ['doctor', 'nurse', 'health', 'clinic', 'ubuzima', 'sante', 'salud', 'afya'], expand: ['health', 'medical'] },
  { triggers: ['band', 'live', 'singer', 'musician', 'orchestra', 'choir', 'abaririmbyi', 'umuririmbyi', 'abacuranzi', 'orchestre', 'chanteur', 'musicien', 'cantante', 'musico', 'bendi', 'mwimbaji'], expand: ['live', 'band', 'singer'] },
  { triggers: ['mc', 'host', 'emcee', 'umushyushyarugamba', 'animateur', 'presentador', 'mshereheshaji'], expand: ['mc'] },
  { triggers: ['dancer', 'dancers', 'dance', 'intore', 'ababyinnyi', 'imbyino', 'abakaraza', 'drummers', 'danse', 'danseurs', 'baile', 'ngoma'], expand: ['dance', 'dancers'] },
  { triggers: ['video', 'videos', 'editor', 'videwo', 'amashusho', 'montage'], expand: ['video', 'editing'] },
  { triggers: ['designer', 'graphic', 'logo', 'poster', 'flyer', 'graphiste', 'disenador', 'mbunifu'], expand: ['design', 'graphic', 'logo'] },
  { triggers: ['marketing', 'seo', 'advert', 'adverts', 'publicite', 'publicidad', 'kwamamaza', 'matangazo'], expand: ['marketing', 'social', 'adverts'] },
  { triggers: ['wifi', 'internet', 'router', 'cctv', 'camera', 'interineti'], expand: ['wi', 'fi', 'network', 'cctv'] },
  { triggers: ['studio', 'producer', 'beat', 'recording', 'enregistrement', 'grabacion'], expand: ['recording', 'music', 'production'] },
  { triggers: ['film', 'filming', 'movie', 'videographer', 'drone', 'sinema', 'pelicula', 'filamu'], expand: ['filming', 'film', 'video'] },
  { triggers: ['business', 'advisor', 'advisory', 'consult', 'consultant', 'proposal', 'ubujyanama', 'umujyanama', 'conseil', 'asesor', 'ushauri'], expand: ['business', 'advice'] },
  { triggers: ['accountant', 'accounting', 'bookkeeping', 'tax', 'taxes', 'audit', 'payroll', 'ibaruramari', 'imisoro', 'umusoro', 'comptable', 'impots', 'contador', 'impuestos', 'mhasibu'], expand: ['accounting', 'tax', 'bookkeeping'] },
  { triggers: ['software', 'website', 'web', 'app', 'apps', 'developer', 'programmer', 'engineer', 'porogaramu', 'urubuga', 'logiciel', 'developpeur', 'desarrollador', 'programa', 'programu', 'tovuti'], expand: ['software', 'website', 'app', 'development'] },
  { triggers: ['computer', 'laptop', 'phone', 'software', 'network', 'it', 'ordinateur', 'computadora', 'kompyuta'], expand: ['technology', 'computer', 'repair'] },
  { triggers: ['tailor', 'tailoring', 'sewing', 'clothes', 'umudozi', 'couture', 'costura', 'cherehani'], expand: ['tailoring', 'sewing'] },
  { triggers: ['laundry', 'ironing', 'kumesa', 'gufura', 'lessive', 'repassage', 'lavanderia', 'kufua'], expand: ['laundry', 'ironing'] },
  { triggers: ['solar', 'generator', 'inverter', 'imirasire', 'moteri', 'solaire', 'jenereta'], expand: ['solar', 'generator', 'battery', 'electrical'] },
  { triggers: ['cake', 'gato', 'keki', 'gateau', 'tarta'], expand: ['cakes'] },
  { triggers: ['translate', 'translation', 'translator', 'traduction', 'traducteur', 'traduccion', 'tafsiri', 'umusemuzi'], expand: ['translation', 'document'] },
  { triggers: ['loan', 'inguzanyo', 'pret', 'prestamo', 'mkopo'], expand: ['loan'] },
  { triggers: ['refrigerator', 'fridge', 'appliance', 'tv', 'television', 'frigo', 'refrigerador', 'friji'], expand: ['appliance', 'repair'] },
];

function fold(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function tokenize(value: string): string[] {
  return fold(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .map((word) => word.trim())
    .filter((word) => word.length > 1 && !STOPWORDS.has(word));
}

// "leaking" triggers "leak", but "carpenter" must not trigger "car" and
// "house" must not trigger "housekeeping".
function triggers(trigger: string, token: string): boolean {
  if (trigger.length <= 3) return token === trigger || token === `${trigger}s`;
  return token.startsWith(trigger);
}

function expandQuery(tokens: string[]): Set<string> {
  const out = new Set(tokens);
  for (const concept of CONCEPTS) {
    const hit = concept.triggers.some((trigger) => tokens.some((token) => triggers(trigger, token)));
    if (hit) for (const term of concept.expand) out.add(term);
  }
  return out;
}

function scoreService(service: RetrievableService, query: Set<string>): number {
  const nameTokens = tokenize(service.name);
  const slugTokens = tokenize(service.key.replace(/[/-]+/g, ' '));
  const categoryTokens = tokenize(service.category ?? '');
  const all = new Set([...nameTokens, ...slugTokens, ...categoryTokens]);
  if (all.size === 0) return 0;

  let score = 0;
  let matched = 0;
  for (const token of query) {
    let hit = 0;
    if (all.has(token)) {
      hit = 14;
    } else {
      for (const candidate of all) {
        if (candidate.length >= 3 && token.length >= 3 && (candidate.startsWith(token) || token.startsWith(candidate))) {
          hit = Math.max(hit, 8);
        } else if (candidate.length >= 4 && token.length >= 4 && (candidate.includes(token) || token.includes(candidate))) {
          hit = Math.max(hit, 4);
        }
      }
    }
    if (hit > 0) {
      score += hit;
      matched += 1;
    }
  }
  if (matched === 0) return 0;

  // Reward covering several query words, and an exact service-name word
  // (which is a stronger signal than a category/slug overlap).
  score += matched * 6;
  if (nameTokens.some((token) => query.has(token))) score += 10;
  return score;
}

/**
 * Returns the services to put in the model prompt. A small catalog is passed
 * through unchanged (so behaviour is identical for tests and new installs);
 * a large one is narrowed to the best lexical matches, capped at `limit`.
 */
export function rankServiceCandidates<T extends RetrievableService>(
  services: T[],
  message: string,
  options: ServiceRetrievalOptions = {},
): T[] {
  const limit = Math.max(1, options.limit ?? DEFAULT_SERVICE_CANDIDATE_LIMIT);
  if (services.length <= limit) return services;

  const query = expandQuery(tokenize(message));
  if (query.size === 0) return [];

  return services
    .map((service) => ({ service, score: scoreService(service, query) }))
    .filter((scored) => scored.score > 0)
    .sort((a, b) => b.score - a.score || a.service.name.localeCompare(b.service.name))
    .slice(0, limit)
    .map((scored) => scored.service);
}

/**
 * The single best service for a sentence, or undefined when nothing matches.
 * Used when no AI model is available to choose.
 */
export function bestServiceMatch<T extends RetrievableService>(services: T[], message: string): T | undefined {
  const query = expandQuery(tokenize(message));
  let best: { service: T; score: number } | undefined;
  for (const service of services) {
    const score = scoreService(service, query);
    if (score > 0 && (!best || score > best.score)) best = { service, score };
  }
  return best?.service;
}

/** How well a service's own name answers the words, in any of the languages we know. */
export function nameCloseness(text: string): (name: string) => number {
  const query = expandQuery(tokenize(text));
  return (name) => scoreService({ key: '', name }, query);
}

/** Distinct categories present in the catalog, as `{ key, name }` pairs. */
export function buildCategoryIndex<T extends RetrievableService>(
  services: T[],
): Array<{ key: string; name: string }> {
  const seen = new Map<string, string>();
  for (const service of services) {
    const key = service.key.split('/')[0];
    if (!seen.has(key) && service.category) seen.set(key, service.category);
  }
  return [...seen.entries()]
    .map(([key, name]) => ({ key, name }))
    .sort((a, b) => a.key.localeCompare(b.key));
}
