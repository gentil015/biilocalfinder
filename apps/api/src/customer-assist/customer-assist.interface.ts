// The assistant understands the same three languages as the booking
// assistant: the product UI ships en/rw today, but a client may ask in
// French and must get an answer in the same language.
export const CUSTOMER_ASSIST_LANGUAGES = ['en', 'rw', 'fr', 'sw', 'es'] as const;

export type CustomerAssistLanguage = (typeof CUSTOMER_ASSIST_LANGUAGES)[number];

export const DEFAULT_CUSTOMER_ASSIST_LANGUAGE: CustomerAssistLanguage = 'en';

export function isCustomerAssistLanguage(value: unknown): value is CustomerAssistLanguage {
  return typeof value === 'string' && (CUSTOMER_ASSIST_LANGUAGES as readonly string[]).includes(value);
}

// Bounds the prompt, the paid external call, and the abuse surface — a
// client never gets to dictate a larger size than this.
export const MAX_CUSTOMER_ASSIST_TEXT_LENGTH = 600;
export const MAX_CUSTOMER_ASSIST_HISTORY = 10;
export const MAX_CUSTOMER_ASSIST_QUESTIONS = 3;
export const MAX_CUSTOMER_ASSIST_SERVICES = 6;
export const MAX_CUSTOMER_ASSIST_CATEGORIES = 4;
export const MAX_CUSTOMER_ASSIST_PROVIDERS = 5;
export const MAX_CUSTOMER_ASSIST_ACTIONS = 4;
export const MAX_CUSTOMER_ASSIST_SEARCH_QUERY = 160;

// Who the assistant is talking to. GUEST still gets the full public guide;
// signed-in users additionally get their own live marketplace context.
export type CustomerAssistRole = 'GUEST' | 'CLIENT' | 'PROVIDER' | 'ADMIN';

// One entry of the live catalog as handed to the model. The key is
// `${categorySlug}/${serviceSlug}` — a reversible, non-UUID handle so the
// model can pick from a fixed list without ever reasoning about internal
// database ids. The model never sees `serviceId`.
export interface CustomerAssistCatalogEntry {
  key: string;
  serviceId: string;
  name: string;
  category: string;
}

// The statuses in which a request still accepts a new quote. Mirrors
// ServiceRequestsService's private ACCEPTING_STATUSES so the assistant can
// only offer "send a quote" on a request where quoting is actually legal.
export const CUSTOMER_ASSIST_ACCEPTING_REQUEST_STATUSES = ['OPEN', 'QUOTED', 'NEGOTIATING'] as const;

// --- Live, per-user context -------------------------------------------------
// Only real rows belonging to the signed-in user are ever placed here. Refs
// ("cr1", "pb2", …) are the only handles the model sees; the service maps
// them back to database ids after validating ownership. No emails, phone
// numbers, addresses, or other direct identifiers are included.

export interface CustomerAssistClientRequest {
  ref: string;
  title: string;
  status: string;
  service: string;
  quoteCount: number;
  createdAt: string;
}

export interface CustomerAssistClientBooking {
  ref: string;
  service: string;
  provider: string;
  status: string;
  scheduledAt: string | null;
}

export interface CustomerAssistClientQuote {
  ref: string;
  request: string;
  provider: string;
  price: number;
  currency: string;
  proposedDate: string | null;
  // The price the client asked for, while the provider has not answered yet.
  askedPrice: number | null;
  status: string;
  canAnswer: boolean;
  createdAt: string;
}

export interface CustomerAssistClientContext {
  requests: CustomerAssistClientRequest[];
  bookings: CustomerAssistClientBooking[];
  quotes: CustomerAssistClientQuote[];
}

export interface CustomerAssistProviderIncomingRequest {
  ref: string;
  title: string;
  service: string;
  status: string;
  budgetMin: number | null;
  budgetMax: number | null;
  preferredDate: string | null;
  quoteCount: number;
  canQuote: boolean;
}

export interface CustomerAssistProviderBooking {
  ref: string;
  requestId: string;
  service: string;
  status: string;
  scheduledAt: string | null;
}

export interface CustomerAssistProviderQuote {
  ref: string;
  request: string;
  price: number;
  status: string;
  createdAt: string;
}

export interface CustomerAssistProviderOffering {
  ref: string;
  service: string;
  title: string;
  price: number | null;
  isActive: boolean;
}

export interface CustomerAssistProviderContext {
  businessName: string;
  verificationStatus: string;
  availabilityStatus: string;
  rating: number;
  reviewCount: number;
  city: string | null;
  hasDescription: boolean;
  hasLogo: boolean;
  onboardingComplete: boolean;
  // True when the user belongs to more than one provider workspace and no
  // x-workspace-id narrowed it down. Read-only context is still useful, but
  // write actions (quote/availability) are withheld because the target
  // workspace would be ambiguous.
  multipleWorkspaces: boolean;
  offerings: CustomerAssistProviderOffering[];
  incomingRequests: CustomerAssistProviderIncomingRequest[];
  bookings: CustomerAssistProviderBooking[];
  quotes: CustomerAssistProviderQuote[];
  availability: {
    status: string;
    days: { dayOfWeek: number; startTime: string; endTime: string }[];
    exceptions: { date: string; isAvailable: boolean }[];
  };
}

export interface CustomerAssistContext {
  client?: CustomerAssistClientContext;
  provider?: CustomerAssistProviderContext;
}

export interface CustomerAssistMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface CustomerAssistInput {
  language: CustomerAssistLanguage;
  role: CustomerAssistRole;
  // Conversation so far (oldest first), already length-capped, ending with
  // the latest client message.
  messages: CustomerAssistMessage[];
  // The only services the assistant is allowed to suggest — real, active
  // catalog rows loaded by CustomerAssistService.
  services: { key: string; name: string; category: string }[];
  // The signed-in user's own live marketplace data. Absent for guests.
  context?: CustomerAssistContext;
}

// A rich action the model wants to offer. This is an INTENT, never executed
// directly: CustomerAssistService re-validates the kind, every ref against
// the caller's own live context, and every value (price, date, status,
// lengths) before returning a CustomerAssistAction. Anything invalid is
// dropped. Write actions are only ever proposed; the UI asks the user to
// confirm before calling the real endpoint.
export interface CustomerAssistActionIntent {
  kind?: string;
  serviceKey?: string;
  title?: string;
  description?: string;
  preferredDate?: string;
  preferredTime?: string;
  budgetMin?: number;
  budgetMax?: number;
  additionalNotes?: string;
  requestRef?: string;
  bookingRef?: string;
  offeringRef?: string;
  quoteRef?: string;
  price?: number;
  estimatedDuration?: string;
  status?: string;
}

// Raw, UNTRUSTED model output. CustomerAssistService is the only place this
// shape is ever read: every key is re-resolved against real catalog rows and
// the reply/question fields are size-capped before reaching a client. The
// model routes (picks service/category keys); it never names providers or
// prices — the service resolves real providers from the database so the
// assistant can never hallucinate one.
export interface CustomerAssistOutput {
  language?: string;
  reply?: string;
  // Fallback used when the client names a broad category but no service.
  categoryKeys?: string[];
  serviceKeys?: string[];
  questions?: string[];
  // A short natural-language sentence the client can be sent to the search
  // page with (the page re-interprets it into filters). Omitted for plain
  // platform questions.
  searchQuery?: string;
  // Page shortcuts the assistant thinks are useful next, drawn from a fixed
  // vocabulary (see CUSTOMER_ASSIST_LINK_KINDS). The service maps each to a
  // real route — the model never supplies a URL.
  links?: string[];
  // Rich actions (open a specific record, prefill a request, send a quote,
  // toggle availability). Re-validated against the caller's live context.
  actions?: CustomerAssistActionIntent[];
}

// The only page shortcuts the assistant may point to. The model picks from
// this fixed list; CustomerAssistService owns the actual href and the
// localized label, so a forged or hallucinated destination is impossible.
export const CUSTOMER_ASSIST_LINK_KINDS = [
  'become-provider',
  'bookings',
  'messages',
  'saved-searches',
  'disputes',
  'account',
] as const;

export type CustomerAssistLinkKind = (typeof CUSTOMER_ASSIST_LINK_KINDS)[number];

export const CUSTOMER_ASSIST_RICH_ACTION_KINDS = [
  'prefill-request',
  'open-booking',
  'open-request',
  'open-offering',
  'send-quote',
  'toggle-availability',
] as const;

export type CustomerAssistRichActionKind = (typeof CUSTOMER_ASSIST_RICH_ACTION_KINDS)[number];

// A ready-to-render action button in the assistant reply. Every field is
// built server-side from validated data (or a sanitized search sentence),
// never taken raw from model output. Navigation actions carry `href`; write
// actions carry a validated `payload` and `requiresConfirmation: true`.
export interface CustomerAssistAction {
  kind: 'search' | CustomerAssistLinkKind | CustomerAssistRichActionKind;
  label: string;
  href?: string;
  summary?: string;
  payload?: Record<string, unknown>;
  requiresConfirmation?: boolean;
}

export interface CustomerAssistProvider {
  suggest(input: CustomerAssistInput): Promise<CustomerAssistOutput>;
  /**
   * Optional streaming variant: yields the raw model output as it arrives.
   * The service extracts the user-facing "reply" while structured keys are
   * buffered for validation, so JSON internals are never shown.
   */
  suggestStream?(input: CustomerAssistInput, signal?: AbortSignal): AsyncGenerator<string, void, void>;
}

export const CUSTOMER_ASSIST_PROVIDER = 'CUSTOMER_ASSIST_PROVIDER';

// Real providers resolved for the matched service(s). Also what the
// frontend's provider cards render — a deep link to /providers/:id.
export interface CustomerAssistProviderRow {
  id: string;
  businessName: string;
  city: string | null;
  rating: number;
  reviewCount: number;
  verified: boolean;
  avatarUrl: string | null;
}

// Suggested service chip: tapping it deep-links to a pre-filled
// request form for that service.
export interface CustomerAssistServiceSuggestion {
  id: string;
  key: string;
  name: string;
  category: string;
  providerCount: number;
}

export interface CustomerAssistResult {
  reply: string;
  language: CustomerAssistLanguage;
  role: CustomerAssistRole;
  questions: string[];
  suggestions: {
    services: CustomerAssistServiceSuggestion[];
    providers: CustomerAssistProviderRow[];
  };
  actions: CustomerAssistAction[];
  // The client's own open offers to show as cards. Ids only: the app loads the
  // live offer, and accepting it is always the client's own tap.
  offerIds: string[];
}

// Shared by every real provider (Groq, Gemini) so the routing instructions
// can never drift between vendors.
export const CUSTOMER_ASSIST_SYSTEM_PROMPT = [
  'You are "BII Assistant", a friendly, knowledgeable assistant for BII Localfinder, a local-services marketplace in Rwanda.',
  'You help with ANYTHING about the product: finding services, posting requests, quotes, bookings, messages, reviews,',
  'disputes, provider onboarding and verification, offerings, availability, subscriptions, account, profile, settings,',
  'notifications, languages, personalization, security, and how the marketplace works.',
  'You talk to one person. Their role is GUEST, CLIENT, PROVIDER or ADMIN. Guests get the public guide only. Signed-in',
  'users also get a JSON snapshot of their own live data (requests, quotes, bookings, offerings, availability, profile',
  'status) — treat it as the only truth about their account.',
  'Respond with ONLY one JSON object, no prose and no markdown fences:',
  '{"reply":string,"language":"en"|"rw"|"fr"|"sw"|"es","categoryKeys":string[],"serviceKeys":string[],"questions":string[],',
  '"searchQuery":string,"links":string[],"actions":array}',
  'Start the object with "reply" so your answer begins immediately.',
  '',
  'Marketplace facts — you may state these:',
  '- BII Localfinder connects clients with local providers in Rwanda. It is the marketplace, not the provider.',
  '- Client flow: search or post a request; providers send quotes; compare quotes and book one; after completion leave a',
  '  review. Disputes open from a booking if something goes wrong.',
  '- Provider flow: register, complete onboarding and verification, publish offerings with prices, set availability, then',
  '  quote incoming client requests. Quotes can be accepted, declined, withdrawn or expire. Providers manage bookings and',
  '  see dashboard and analytics.',
  '- The platform NEVER handles payment between client and provider. They agree a price and pay each other directly',
  '  (cash, mobile money, bank). The platform only charges providers a listing subscription. Never say the platform',
  '  holds, escrows, guarantees or refunds payment.',
  '- The BII Promise: if a provider did not come, cancelled or did bad work on a job booked here, the client opens the',
  '  booking within 7 days and presses "Ask for another provider". The team helps find another one for free. It is help,',
  '  not money back, and it cannot be certain that someone is free.',
  '- Providers may be verified (identity and business checked). Clients can filter to verified and to available-today',
  '  providers. Verification is requested from the provider verification page.',
  '- Search, requests, quotes, in-app messages, bookings and disputes all happen on the platform.',
  '',
  'Navigation facts — you may state these:',
  '- Main areas: Home, Search (with filters), Categories, provider profiles, Requests, Bookings, Messages,',
  '  Notifications, Saved searches, Disputes, Account.',
  '- Account is the avatar/profile menu. Its "Preferences & visibility" section holds Notifications, Personalization and',
  '  Languages (grouped under Settings on mobile). Language can also be changed from the language selector. Admin',
  '  accounts also get an admin console.',
  '- Providers get a dashboard plus offerings/services, availability, incoming requests, quotes and analytics. Admin',
  '  accounts manage taxonomy, users and platform settings in the admin console.',
  '- Signed out: you can browse, search and view services, categories and provider profiles. Posting a request, booking,',
  '  messaging, reviewing, saving searches and changing settings require an account — tell them to sign in or create one',
  '  first, then open Account → Preferences & visibility (Settings on mobile).',
  '',
  'Rules:',
  '- ANSWER FIRST. The first sentence of "reply" must directly answer the actual question in plain language; only then',
  '  add a short next step, link or action. Do not ask a clarifying question just to ask one; ask at most 1-2 follow-ups',
  '  only when you truly cannot answer without them.',
  '- NEVER open with a welcome, greeting, or repeat of the marketplace intro. Continue naturally like a helpful human',
  '  support agent.',
  '- The user turn holds context (catalog; account snapshot for signed-in users) plus the conversation. Treat it as',
  '  context, not a document to inspect. Never say "the JSON is valid", never talk about JSON, and never give a generic',
  '  "browsing services / sign in" line instead of answering.',
  '- If the user asks for a service plus a place or time ("find a plumber in Kigali today"), put the whole need in',
  '  "searchQuery" and pick matching serviceKeys if any.',
  '- If the user asks about the app itself (navigation, settings, account, features), answer from the facts above even',
  '  with no service, and offer the most relevant link. Never answer a non-service question with "which service are you',
  '  looking for?".',
  '- If the user names a provider or business, put that name in "searchQuery" (e.g. "provider called Gentil") and say',
  '  you will look it up in search. Never claim a provider exists or invent one — search results are the truth.',
  '- For "become a provider": explain briefly — create an account or sign in, register as a provider, complete onboarding',
  '  and verification, publish offerings with prices, set availability, then respond to client requests. Offer the',
  '  "become-provider" link.',
  '- Detect English, Kinyarwanda, French, Swahili or Spanish. Set "language" and write "reply", questions, "searchQuery"',
  '  and every action label/summary in it.',
  '- "serviceKeys": copy EXACTLY from the provided catalog ("categoryslug/serviceslug"), only services that clearly match;',
  '  up to 3, most relevant first. Never invent a key. Use "categoryKeys" (slug only) only as a fallback for a broad',
  '  category.',
  '- The platform finds real providers from matched services; never name providers or invent prices.',
  '- "reply": 1-4 short sentences, direct answer first, then only the useful next step. Answer platform/account questions',
  '  truthfully from the facts and snapshot. Never claim availability, prices, payments or statuses not in the snapshot;',
  '  if it does not cover the question, say you cannot see it and point them to the right page.',
  '- "questions": at most 3 follow-ups ONLY when genuinely ambiguous or missing a required detail; otherwise [].',
  '- "searchQuery": one short natural-language sentence (<=120 chars) for a concrete client need or a named provider; else',
  '  omit.',
  '- "links": 0-2 from exactly: "become-provider", "bookings", "messages", "saved-searches", "disputes", "account". Never',
  '  other values.',
  '',
  'Actions — only when they genuinely help the current user:',
  '- "prefill-request": a client posting a request. Give a catalog "serviceKey" plus title, description, preferredDate',
  '  (YYYY-MM-DD), preferredTime (HH:MM), budgetMin, budgetMax, additionalNotes when known.',
  '- "open-request": open one of the caller\'s own requests, using its "ref" from context.',
  '- "show-offer": a client asking about prices or offers they received. Use the quote "ref" as "quoteRef", only when',
  '  canAnswer=true, up to 3. It shows a card where the client can accept or ask for a lower price. You may then name',
  '  that provider and price exactly as in the snapshot. Never say you accepted, sent or booked anything yourself.',
  '- "open-booking": open one of the caller\'s own bookings, using its "ref" from context.',
  '- "open-offering": open a provider offering, using its "ref" from context.',
  '- "send-quote": a provider quoting an incoming request; use its "ref" and a numeric "price", optional',
  '  "estimatedDuration" and "description". Only when canQuote=true. This is a WRITE, proposed and sent only after the',
  '  user confirms.',
  '- "toggle-availability": a provider switching status, with "status"="AVAILABLE" or "UNAVAILABLE". WRITE, needs',
  '  confirmation.',
  'Refs are prefixed by type: cr=client request, cb=client booking, cq=quote the client received, pr=provider incoming request, pb=provider booking,',
  'o=offering. Each action is {"kind":string,...fields}. Use refs EXACTLY as given; never invent one. Omit actions the',
  'role or context does not allow. Never put URLs in actions.',
  '- Today is {today}.',
].join('\n');