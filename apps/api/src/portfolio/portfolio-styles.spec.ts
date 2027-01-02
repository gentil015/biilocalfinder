import { CATEGORY_TREE, childSlugOf } from '../../prisma/taxonomy';
import { ALLOWED_CATEGORY_SLUGS } from '../categories/allowed-categories';
import { checkDetails, checkLink, fittingDetails, guideFor, onlyCategory, withStyle } from './portfolio-styles';

const dj = guideFor('events-dj');
const painting = guideFor('home-services-painting');

describe('portfolio styles', () => {
  it('has its own style for every category we offer', () => {
    const slugs = CATEGORY_TREE.flatMap((parent) => parent.children.map((child) => childSlugOf(parent, child)));
    expect(Object.fromEntries(slugs.map((slug) => [slug, guideFor(slug).style]))).toEqual({
      'home-services-cleaning': 'BEFORE_AFTER',
      'home-services-plumbing': 'REPAIR',
      'home-services-electrical': 'REPAIR',
      'home-services-painting': 'BEFORE_AFTER',
      'events-event-planning': 'EVENT',
      'events-decoration': 'EVENT',
      'events-catering': 'MENU',
      'events-dj': 'SHOW',
      'events-photography': 'ALBUM',
      'events-mc-entertainment': 'SHOW',
      'technology-software-development': 'PHOTOS',
      'technology-web-design': 'PHOTOS',
      'technology-graphic-design': 'PHOTOS',
      'technology-digital-marketing': 'PHOTOS',
      'technology-computer-and-phone-repair': 'PHOTOS',
      'technology-wifi-and-cctv': 'PHOTOS',
      'technology-video-editing': 'PHOTOS',
      'music-film-music-production': 'SHOW',
      'music-film-film-making': 'PHOTOS',
      'business-business-advice': 'PHOTOS',
      'business-accounting-and-tax': 'PHOTOS',
      'events-dance-and-culture': 'SHOW',
      'home-services-carpentry': 'PHOTOS',
      'home-services-building': 'BEFORE_AFTER',
      'home-services-gardening': 'BEFORE_AFTER',
      'beauty-hair-and-barber': 'PHOTOS',
      'beauty-makeup-and-nails': 'PHOTOS',
      'beauty-tailoring-and-clothes': 'PHOTOS',
      'lessons-school-tutoring': 'PHOTOS',
      'lessons-languages': 'PHOTOS',
      'lessons-music-and-dance': 'PHOTOS',
      'animals-veterinary': 'PHOTOS',
      'transport-drivers': 'PHOTOS',
    });
  });

  it('is allowed everywhere when the catalogue has it', () => {
    const slugs = CATEGORY_TREE.flatMap((parent) => [parent.slug, ...parent.children.map((child) => childSlugOf(parent, child))]);
    expect([...ALLOWED_CATEGORY_SLUGS].sort()).toEqual(slugs.sort());
  });

  it('gives a new category the style of its group', () => {
    expect(guideFor('home-services-gardening').style).toBe('BEFORE_AFTER');
    expect(guideFor('events-lighting').style).toBe('EVENT');
    expect(guideFor('teaching-maths').style).toBe('PHOTOS');
    expect(guideFor(null).style).toBe('PHOTOS');
  });

  it('accepts only the answers of the trade', () => {
    expect(checkDetails(dj, { music: ['gospel', 'gospel', 'reggae'], guests: [] })).toEqual({ music: ['gospel', 'reggae'] });
    for (const details of [{ music: ['jazz'] }, { surface: ['wood'] }, { guests: ['up_to_50', 'over_300'] }, { music: 'gospel' }, []]) {
      expect(() => checkDetails(dj, details)).toThrow();
    }
    expect(() => checkDetails(dj, JSON.parse('{"__proto__": ["x"]}'))).toThrow();
  });

  it('keeps answers that still fit after the service changed', () => {
    expect(fittingDetails(painting, { place: ['house'], music: ['gospel'], surface: ['wood', 'gold'] })).toEqual({
      place: ['house'],
      surface: ['wood'],
    });
    expect(fittingDetails(painting, null)).toEqual({});
  });

  it('accepts links from known music and video sites only', () => {
    expect(checkLink(dj, ' youtu.be/abc ')).toBe('https://youtu.be/abc');
    expect(checkLink(dj, 'http://www.mixcloud.com/x/')).toBe('https://www.mixcloud.com/x/');
    for (const link of [
      'https://youtube.com.evil.example/x',
      'https://evilyoutube.com/x',
      'https://youtube.com@evil.example/x',
      'javascript:alert(1)//youtube.com',
      'https://user:pw@youtube.com/x',
      'https://youtube.com:8443/x',
      'not a link',
    ]) {
      expect(() => checkLink(dj, link)).toThrow();
    }
    expect(() => checkLink(painting, 'https://youtu.be/abc')).toThrow('does not use a link');
  });

  it('hides a link the trade does not use', () => {
    const link = 'https://youtu.be/abc';
    expect(withStyle({ link, service: { category: { slug: 'events-dj' } } })).toMatchObject({ style: 'SHOW', link });
    expect(withStyle({ link, service: null, details: { time: ['one_day'] } })).toMatchObject({ style: 'PHOTOS', link, details: { time: ['one_day'] } });
    expect(withStyle({ link, service: { category: { slug: 'home-services-plumbing' } } }).link).toBeNull();
  });

  it('draws an old project like the only trade of the provider', () => {
    const offers = (...slugs: string[]) => slugs.map((slug) => ({ service: { category: { slug } } }));
    const dj = onlyCategory(offers('events-dj', 'events-dj'));
    expect(withStyle({ service: null, details: null }, dj).style).toBe('SHOW');
    expect(withStyle({ service: null }, onlyCategory(offers('events-dj', 'home-services-plumbing'))).style).toBe('PHOTOS');
    expect(withStyle({ service: null }, onlyCategory([])).style).toBe('PHOTOS');
    expect(withStyle({ service: { category: { slug: 'home-services-plumbing' } } }, dj).style).toBe('REPAIR');
  });

  it('leaves work with its own answers or link as it is', () => {
    const link = 'https://youtu.be/abc';
    expect(withStyle({ service: null, link }, 'home-services-plumbing')).toMatchObject({ style: 'PHOTOS', link });
    expect(withStyle({ service: null, details: { time: ['one_day'] } }, 'events-dj').style).toBe('PHOTOS');
  });
});
