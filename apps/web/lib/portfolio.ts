/**
 * Portfolios that fit the trade. The API decides the style and the questions
 * (apps/api/src/portfolio/portfolio-styles.ts); this file has the words and the
 * steps of saving. The mobile app has the same file in src/utils/portfolio.ts.
 */
export type PortfolioStyle = 'BEFORE_AFTER' | 'REPAIR' | 'ALBUM' | 'EVENT' | 'MENU' | 'SHOW' | 'PHOTOS';
export type PortfolioDetails = Record<string, string[]>;

export interface PortfolioGuide {
  style: PortfolioStyle;
  fields: { key: string; max: number; options: string[] }[];
  link: boolean;
}

export interface PortfolioStyles {
  services: (PortfolioGuide & { serviceId: string; name: string; category: string })[];
  other: PortfolioGuide;
}

export interface PortfolioMedia {
  id: string;
  url: string;
  mediaType?: 'IMAGE' | 'VIDEO' | null;
  beforeAfterRole?: 'BEFORE' | 'AFTER' | null;
  beforeAfterGroup?: string | null;
  caption?: string | null;
}

export interface PortfolioProject {
  id: string;
  title: string;
  description?: string | null;
  projectDate?: string | null;
  serviceId?: string | null;
  service?: { id: string; name: string } | null;
  style?: PortfolioStyle;
  details?: PortfolioDetails | null;
  link?: string | null;
  images: PortfolioMedia[];
}

/** What the provider reads for each style. The first name is before, the second after. */
export const STYLE_TEXT: Record<PortfolioStyle, { hint: string; photos: string; pair?: [string, string] }> = {
  BEFORE_AFTER: { hint: 'Show the same place before and after your work.', photos: 'More photos of this job', pair: ['Before', 'After'] },
  REPAIR: { hint: 'Show the problem, then your result.', photos: 'Photos of the work', pair: ['The problem', 'The result'] },
  ALBUM: { hint: 'Choose your best photos. We keep their full shape.', photos: 'Your best photos' },
  EVENT: { hint: 'The first photo is the big one. Choose your best view of the day.', photos: 'Photos of the event' },
  MENU: { hint: 'Add a photo of each dish and write its name.', photos: 'Your dishes' },
  SHOW: { hint: 'Add a link to a mix or a video, then photos of you at work.', photos: 'Photos of your show' },
  PHOTOS: { hint: 'Add photos of a job you are proud of.', photos: 'Photos of this job' },
};

export const FIELD_TEXT: Record<string, string> = {
  place: 'What kind of place?',
  time: 'How long did it take?',
  guests: 'How many guests?',
  event: 'What kind of event?',
  surface: 'What did you paint?',
  water_problem: 'What was the problem?',
  power_problem: 'What was the problem?',
  decor: 'What did you set up?',
  food: 'What kind of food?',
  serving: 'How was it served?',
  music: 'What music do you play?',
  shoot: 'What did you photograph?',
  setting: 'Where did you take them?',
};

export const OPTION_TEXT: Record<string, string> = {
  house: 'House',
  apartment: 'Apartment',
  office: 'Office',
  shop: 'Shop',
  few_hours: 'A few hours',
  one_day: 'One day',
  few_days: 'A few days',
  week_or_more: 'A week or more',
  up_to_50: 'Up to 50 guests',
  '50_to_100': '50 to 100 guests',
  '100_to_300': '100 to 300 guests',
  over_300: 'More than 300 guests',
  wedding: 'Wedding',
  birthday: 'Birthday',
  company: 'Company event',
  conference: 'Conference',
  launch: 'Product launch',
  other_event: 'Other event',
  inside_walls: 'Inside walls',
  outside_walls: 'Outside walls',
  ceiling: 'Ceiling',
  wood: 'Wood',
  metal: 'Metal',
  leak: 'Water leak',
  blocked: 'Blocked pipe',
  no_water: 'No water',
  toilet: 'Toilet',
  water_heater: 'Water heater',
  new_pipes: 'New pipes',
  no_power: 'No power',
  sockets: 'Sockets and switches',
  lights: 'Lights',
  breaker: 'Breaker problem',
  new_wiring: 'New wiring',
  balloons: 'Balloons',
  flowers: 'Flowers',
  stage: 'Event stage',
  tables: 'Table setup',
  local: 'Local food',
  continental: 'Continental food',
  asian: 'Asian food',
  mixed: 'Mixed food',
  buffet: 'Buffet',
  at_the_table: 'Served at the table',
  snacks: 'Snacks',
  afrobeat: 'Afrobeat',
  amapiano: 'Amapiano',
  gospel: 'Gospel',
  hip_hop: 'Hip hop',
  reggae: 'Reggae',
  traditional: 'Traditional music',
  oldies: 'Old hits',
  event: 'Event',
  portrait: 'Portrait',
  product: 'Product',
  family: 'Family',
  outdoors: 'Outdoors',
  indoors: 'Indoors',
  studio: 'Studio',
};

/** The chosen answers, in the order the provider gave them. */
export const factsOf = (details?: PortfolioDetails | null) =>
  Object.values(details ?? {}).flat().filter((key) => OPTION_TEXT[key]);

/** Full pairs, and everything else. Half a pair is an ordinary photo, so clients still see it. */
export function splitMedia<T extends PortfolioMedia>(images: T[]) {
  const groups = new Map<string, { before?: T; after?: T }>();
  for (const image of images) {
    if (!image.beforeAfterGroup || !image.beforeAfterRole) continue;
    const group = groups.get(image.beforeAfterGroup) ?? {};
    group[image.beforeAfterRole === 'BEFORE' ? 'before' : 'after'] = image;
    groups.set(image.beforeAfterGroup, group);
  }
  const pairs = [...groups].flatMap(([key, { before, after }]) => (before && after ? [{ key, before, after }] : []));
  const paired = new Set(pairs.flatMap((pair) => [pair.before.id, pair.after.id]));
  return { pairs, photos: images.filter((image) => !paired.has(image.id)) };
}

/** Projects with something to look at. */
export const hasWork = (project: { images?: unknown[] | null; link?: string | null }) =>
  Boolean(project.images?.length || project.link);

/* Adding and changing a project ------------------------------------------- */

export interface DraftPhoto<File> {
  key: string;
  /** Where to show it from: a file on this device, or our storage. */
  url: string;
  kind: 'IMAGE' | 'VIDEO';
  caption: string;
  file?: File;
  /** Set when the file reached storage, so a second try does not send it again. */
  uploaded?: { key: string; url: string };
  /** Set when it is part of the project. */
  id?: string;
  savedCaption?: string;
}

export interface Draft<File> {
  id?: string;
  serviceId: string;
  title: string;
  description: string;
  date: string;
  details: PortfolioDetails;
  link: string;
  pairs: { key: string; before?: DraftPhoto<File>; after?: DraftPhoto<File> }[];
  photos: DraftPhoto<File>[];
  /** Photos to take out of the project when it is saved. */
  removed: string[];
}

export const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export function toDraft<File>(project: PortfolioProject | null, serviceId = ''): Draft<File> {
  const photo = (image: PortfolioMedia): DraftPhoto<File> => ({
    key: image.id,
    id: image.id,
    url: image.url,
    kind: image.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE',
    caption: image.caption ?? '',
    savedCaption: image.caption ?? '',
  });
  const { pairs, photos } = splitMedia(project?.images ?? []);
  return {
    id: project?.id,
    serviceId: project ? (project.service?.id ?? project.serviceId ?? '') : serviceId,
    title: project?.title ?? '',
    description: project?.description ?? '',
    date: project?.projectDate?.slice(0, 10) ?? '',
    details: project?.details ?? {},
    link: project?.link ?? '',
    pairs: pairs.map(({ key, before, after }) => ({ key, before: photo(before), after: photo(after) })),
    photos: photos.map(photo),
    removed: [],
  };
}

export const draftPhotos = <File>(draft: Draft<File>) => [
  ...draft.pairs.flatMap((pair) => [pair.before, pair.after]).filter((photo) => photo !== undefined),
  ...draft.photos,
];

export type DraftProblem = 'empty' | 'half_pair';

export function draftProblem<File>(draft: Draft<File>, guide: PortfolioGuide): DraftProblem | null {
  if (draft.pairs.some((pair) => !pair.before !== !pair.after)) return 'half_pair';
  if (draftPhotos(draft).length === 0 && !(guide.link && draft.link.trim())) return 'empty';
  return null;
}

/** Answers that belong to the chosen service; the rest came from another one. */
export function answersFor(guide: PortfolioGuide, details: PortfolioDetails): PortfolioDetails {
  return Object.fromEntries(
    guide.fields
      .map(({ key, options, max }) => [key, (details[key] ?? []).filter((answer) => options.includes(answer)).slice(0, max)] as const)
      .filter(([, answers]) => answers.length > 0),
  );
}

interface SaveSteps<File> {
  upload: (file: File, kind: 'IMAGE' | 'VIDEO') => Promise<{ key: string; url: string }>;
  create: (data: Record<string, unknown>) => Promise<{ id: string }>;
  update: (id: string, data: Record<string, unknown>) => Promise<unknown>;
  addImage: (id: string, data: Record<string, unknown>) => Promise<{ id: string }>;
  nameImage: (imageId: string, caption: string) => Promise<unknown>;
  removeImage: (imageId: string) => Promise<unknown>;
}

/**
 * Sends the photos, then the project. What is finished is written into the
 * draft, so pressing the button again after a bad connection goes on from there.
 */
export async function saveDraft<File>(
  draft: Draft<File>,
  guide: PortfolioGuide,
  fallbackTitle: string,
  steps: SaveSteps<File>,
  onProgress?: (done: number, total: number) => void,
) {
  const toSend = draftPhotos(draft).filter((photo) => !photo.id && !photo.uploaded && photo.file);
  for (const [index, photo] of toSend.entries()) {
    onProgress?.(index + 1, toSend.length);
    photo.uploaded = await steps.upload(photo.file as File, photo.kind);
  }

  const data = {
    title: draft.title.trim() || fallbackTitle,
    description: draft.description.trim(),
    serviceId: draft.serviceId,
    details: answersFor(guide, draft.details),
    ...(guide.link || draft.id ? { link: guide.link ? draft.link.trim() : '' } : {}),
  };
  if (draft.id) await steps.update(draft.id, { ...data, projectDate: draft.date || null });
  else draft.id = (await steps.create({ ...data, projectDate: draft.date || undefined })).id;

  while (draft.removed.length) {
    await steps.removeImage(draft.removed[0]);
    draft.removed.shift();
  }

  const add = async (photo: DraftPhoto<File> | undefined, pair?: { role: 'BEFORE' | 'AFTER'; group: string }) => {
    if (!photo) return;
    const caption = photo.caption.trim();
    if (!photo.id) {
      const { id } = await steps.addImage(draft.id!, {
        url: photo.uploaded!.url,
        storageKey: photo.uploaded!.key,
        mediaType: photo.kind,
        beforeAfterRole: pair?.role,
        beforeAfterGroup: pair?.group,
        caption: caption || undefined,
      });
      photo.id = id;
    } else if (caption !== (photo.savedCaption ?? '')) {
      await steps.nameImage(photo.id, caption);
    }
    photo.savedCaption = caption;
  };
  for (const pair of draft.pairs) {
    await add(pair.before, { role: 'BEFORE', group: pair.key });
    await add(pair.after, { role: 'AFTER', group: pair.key });
  }
  for (const photo of draft.photos) await add(photo);
}
