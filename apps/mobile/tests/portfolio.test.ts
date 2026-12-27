import { answersFor, draftProblem, optionText, saveDraft, splitMedia, toDraft, type PortfolioGuide, type PortfolioProject } from '@/src/utils/portfolio';

const guide: PortfolioGuide = { style: 'BEFORE_AFTER', link: false, fields: [{ key: 'place', max: 1, options: ['house', 'office'] }] };
const image = (id: string, role?: 'BEFORE' | 'AFTER', group?: string) => ({ id, url: `${id}.jpg`, beforeAfterRole: role ?? null, beforeAfterGroup: group ?? null, caption: null });
const project: PortfolioProject = {
  id: 'p1', title: 'Kitchen', link: 'https://youtu.be/x', details: { place: ['house'], music: ['gospel'] }, service: { id: 's1', name: 'Painting' },
  images: [image('c'), image('a', 'AFTER', 'g'), image('b', 'BEFORE', 'g'), image('half', 'AFTER', 'gone')],
};
const steps = () => ({
  upload: jest.fn(async (file: string) => ({ key: file, url: file })), create: jest.fn(async () => ({ id: 'new' })), update: jest.fn(async () => ({})),
  addImage: jest.fn(async () => ({ id: 'i' })), nameImage: jest.fn(async () => ({})), removeImage: jest.fn(async () => ({})),
});

describe('portfolio', () => {
  it('keeps half a pair visible as an ordinary photo', () => {
    const { pairs, photos } = splitMedia(project.images);
    expect(pairs.map((pair) => [pair.before.id, pair.after.id])).toEqual([['b', 'a']]);
    expect(photos.map((photo) => photo.id)).toEqual(['c', 'half']);
  });

  it('keeps only answers of the chosen service', () => {
    expect(answersFor(guide, project.details!)).toEqual({ place: ['house'] });
    expect(optionText('house')).toBe('work.option.house');
    expect(optionText('from_a_newer_api')).toBeNull();
  });

  it('accepts a link instead of photos only where the trade uses one', () => {
    const draft = { ...toDraft<string>(null), link: 'youtu.be/x' };
    expect(draftProblem(draft, guide)).toBe('empty');
    expect(draftProblem(draft, { ...guide, link: true })).toBeNull();
  });

  it('changes a saved job without sending its photos again', async () => {
    const draft = toDraft<string>(project);
    draft.photos[0].caption = 'Best view';
    draft.photos.push({ key: 'n', url: 'n', kind: 'IMAGE', caption: '', file: 'new-file' });
    draft.removed.push('half');
    const calls = steps();
    await saveDraft(draft, guide, 'Painting', calls);
    expect(calls.create).not.toHaveBeenCalled();
    expect(calls.update).toHaveBeenCalledWith('p1', expect.objectContaining({ title: 'Kitchen', link: '', details: { place: ['house'] } }));
    expect(calls.upload).toHaveBeenCalledTimes(1);
    expect(calls.removeImage).toHaveBeenCalledWith('half');
    expect(calls.nameImage).toHaveBeenCalledWith('c', 'Best view');
    expect(calls.addImage).toHaveBeenCalledTimes(1);
  });
});
