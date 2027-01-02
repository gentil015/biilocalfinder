import { CATEGORY_TREE, childSlugOf } from '../../prisma/taxonomy';
import { jobsIn, phrasesToTsQuery } from './job-words';

const first = (text: string) => jobsIn(text)?.categories[0];
const CATEGORIES = CATEGORY_TREE.flatMap((parent) => parent.children.map((child) => ({ slug: childSlugOf(parent, child), ...child })));

describe('jobsIn', () => {
  it.each([
    ['plumber', 'home-services-plumbing'],
    ["umufundi w'amazi", 'home-services-plumbing'],
    ['umuplombiye', 'home-services-plumbing'],
    ['ndashaka umupulombiye i Kicukiro', 'home-services-plumbing'],
    ['abaplombiye', 'home-services-plumbing'],
    ['Électricien à Kigali', 'home-services-electrical'],
    ['l’électricité', 'home-services-electrical'],
    ['cleaner', 'home-services-cleaning'],
    ['gukora isuku', 'home-services-cleaning'],
    ['fundi wa rangi', 'home-services-painting'],
    ['wedding photographer', 'events-photography'],
    ['umufotozi', 'events-photography'],
    ['mpiga picha', 'events-photography'],
    ['singer', 'events-mc-entertainment'],
    ['umuririmbyi', 'events-mc-entertainment'],
    ['MC w’ubukwe', 'events-mc-entertainment'],
    ['phone app', 'technology-software-development'],
    ['web designer', 'technology-web-design'],
    ['graphiste', 'technology-graphic-design'],
    ['gusana telefoni', 'technology-computer-and-phone-repair'],
    ['security cameras', 'technology-wifi-and-cctv'],
    ['music producer', 'music-film-music-production'],
    ['business advisory', 'business-business-advice'],
    ['consultant', 'business-business-advice'],
    ['accountant', 'business-accounting-and-tax'],
    ['comptable', 'business-accounting-and-tax'],
    ['imisoro', 'business-accounting-and-tax'],
    ['drone', 'music-film-film-making'],
    ['gato y’isabukuru', 'events-catering'],
    ['kumesa imyenda', 'home-services-cleaning'],
    ['solar panels', 'home-services-electrical'],
    ['baby shower', 'events-event-planning'],
    ['shower is broken', 'home-services-plumbing'],
    ['translator', 'business-business-advice'],
    ['laptop screen', 'technology-computer-and-phone-repair'],
    ['traditional dance', 'events-dance-and-culture'],
    ['intore', 'events-dance-and-culture'],
    ['ababyinnyi', 'events-dance-and-culture'],
    ['umubaji', 'home-services-carpentry'],
    ['amakaro', 'home-services-building'],
    ['welder', 'home-services-building'],
    ['ubusitani', 'home-services-gardening'],
    ['gusuka', 'beauty-hair-and-barber'],
    ['bridal make-up', 'beauty-makeup-and-nails'],
    ['umudozi', 'beauty-tailoring-and-clothes'],
    ['mushanana', 'beauty-tailoring-and-clothes'],
    ['maths teacher', 'lessons-school-tutoring'],
    ['english teacher', 'lessons-languages'],
    ['wash clothes', 'home-services-cleaning'],
    ['computer teacher', 'lessons-school-tutoring'],
    ['umwarimu w’icyongereza', 'lessons-languages'],
    ['door lock', 'home-services-carpentry'],
    ['ubuvuzi bw’amatungo', 'animals-veterinary'],
    ['umuganga w’amatungo', 'animals-veterinary'],
    ['inka irwaye', 'animals-veterinary'],
    ['vet', 'animals-veterinary'],
    ['umushoferi', 'transport-drivers'],
    ['driving lessons', 'transport-drivers'],
    ['imodoka y’ubukwe', 'transport-drivers'],
    ['wedding car', 'transport-drivers'],
    ['guitar lessons', 'lessons-music-and-dance'],
  ])('%s', (text, slug) => expect(first(text)).toBe(slug));

  it('knows the name of every category and service we offer', () => {
    for (const { slug, name, services } of CATEGORIES) {
      expect([name, first(name)]).toEqual([name, slug]);
      expect(new Set(services).size).toBe(services.length);
      for (const service of services) {
        // Some, such as "Wall preparation", have no word people search by; they must only not mislead.
        const found = jobsIn(service);
        if (found) expect([service, found.categories.includes(slug)]).toEqual([service, true]);
      }
    }
  });

  it('only leads to categories we have', () => {
    const known = new Set(CATEGORIES.map(({ slug }) => slug));
    for (const word of ['camera', 'music', 'studio', 'video', 'web', 'design']) {
      for (const slug of jobsIn(word)!.categories) expect(known).toContain(slug);
    }
  });

  it('leaves names and unknown words alone', () => {
    for (const text of ['', '!!!', 'Dushime Gentil', 'Moshe', 'interior designer', 'Kigali', 'taxi']) expect(jobsIn(text)).toBeNull();
  });

  it('builds a safe text query', () => {
    expect(phrasesToTsQuery(jobsIn("web design'); drop & logo")!.phrases)).toBe('(web:* & design:*) | (logo:*)');
  });
});
