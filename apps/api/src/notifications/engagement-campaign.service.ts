import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateEngagementCampaignDto } from './dto/update-engagement-campaign.dto';

const DEFAULT_CAMPAIGNS = [
  {
    key: 'saved_search_matches',
    name: 'Saved search matches',
    frequencyDays: 1,
    titleTemplate: { en: 'New providers for {searchName}', rw: 'Abatanga serivisi bashya kuri {searchName}', fr: 'De nouveaux prestataires pour {searchName}' },
    bodyTemplate: { en: '{providerNames} match your saved search.', rw: '{providerNames} bahuye n’ishakisha wabitse.', fr: '{providerNames} correspondent à votre recherche enregistrée.' },
    targetingRules: { maxRecipients: 500 },
  },
  {
    key: 'weekly_discovery',
    name: 'Weekly service discovery',
    frequencyDays: 7,
    titleTemplate: { en: 'New options picked for you', rw: 'Serivisi nshya twaguhitiyemo', fr: 'De nouvelles options pour vous' },
    bodyTemplate: { en: 'We found {count} new services related to your interests: {serviceNames}.', rw: 'Twabonye serivisi nshya {count} zijyanye n’ibyo ukunda: {serviceNames}.', fr: 'Nous avons trouvé {count} nouveaux services liés à vos intérêts : {serviceNames}.' },
    targetingRules: { minInterestScore: 3, maxRecipients: 500 },
  },
  {
    key: 'inactive_7d',
    name: 'Customer re-engagement after 7 days',
    frequencyDays: 7,
    titleTemplate: { en: 'A few new local options', rw: 'Amahitamo mashya hafi yawe', fr: 'Quelques nouvelles options locales' },
    bodyTemplate: { en: 'Since your last visit, {count} new services related to your interests are available.', rw: 'Kuva uheruka gusura, habonetse serivisi nshya {count} zijyanye n’ibyo ukunda.', fr: 'Depuis votre dernière visite, {count} nouveaux services liés à vos intérêts sont disponibles.' },
    targetingRules: { minInterestScore: 3, maxRecipients: 250 },
  },
  {
    key: 'inactive_14d',
    name: 'Customer re-engagement after 14 days',
    frequencyDays: 14,
    titleTemplate: { en: 'More providers for your needs', rw: 'Abatanga serivisi bashya ku byo ukeneye', fr: 'De nouveaux prestataires pour vos besoins' },
    bodyTemplate: { en: 'We found {count} new local services that match what you previously explored.', rw: 'Twabonye serivisi nshya {count} zo hafi zijyanye n’ibyo warebye mbere.', fr: 'Nous avons trouvé {count} nouveaux services locaux correspondant à vos recherches précédentes.' },
    targetingRules: { minInterestScore: 3, maxRecipients: 250 },
  },
  {
    key: 'inactive_30d',
    name: 'Customer welcome back after 30 days',
    frequencyDays: 30,
    titleTemplate: { en: 'Welcome back to BII LocalFinder', rw: 'Ugarutse kuri BII LocalFinder', fr: 'Bon retour sur BII LocalFinder' },
    bodyTemplate: { en: 'There are {count} useful new services matching your interests. Take a look when you are ready.', rw: 'Hari serivisi nshya {count} zijyanye n’ibyo ukunda. Uzirebe igihe ubishakiye.', fr: '{count} nouveaux services utiles correspondent à vos intérêts. Découvrez-les quand vous le souhaitez.' },
    targetingRules: { minInterestScore: 3, maxRecipients: 250 },
  },
  {
    key: 'provider_weekly_performance',
    name: 'Provider weekly performance',
    frequencyDays: 7,
    titleTemplate: { en: 'Your profile activity this week', rw: 'Ibikorwa kuri paji yawe muri iki cyumweru', fr: 'Activité de votre profil cette semaine' },
    bodyTemplate: { en: 'Your profile had {profileViews} views and your services had {serviceViews} views this week.', rw: 'Paji yawe yarebwe inshuro {profileViews}, serivisi zawe zirebwa inshuro {serviceViews} muri iki cyumweru.', fr: 'Votre profil a reçu {profileViews} vues et vos services {serviceViews} vues cette semaine.' },
    targetingRules: { minProfileViews: 1, maxRecipients: 500 },
  },
  {
    key: 'provider_service_refresh',
    name: 'Provider service information refresh',
    frequencyDays: 180,
    titleTemplate: { en: 'Review your service information', rw: 'Ongera usuzume amakuru ya serivisi zawe', fr: 'Vérifiez les informations de vos services' },
    bodyTemplate: { en: '{count} of your service listings have not been updated in a while. Check that pricing and availability are still current.', rw: 'Serivisi zawe {count} zimaze igihe zitavugururwa. Reba niba ibiciro n’igihe uboneka bikiri byo.', fr: '{count} de vos services n’ont pas été mis à jour récemment. Vérifiez que les prix et disponibilités sont toujours exacts.' },
    targetingRules: { staleDays: 180, maxRecipients: 500 },
  },
];

@Injectable()
export class EngagementCampaignService {
  constructor(private prisma: PrismaService) {}

  async ensureDefaults() {
    await this.prisma.engagementCampaign.createMany({
      data: DEFAULT_CAMPAIGNS.map((campaign) => ({
        ...campaign,
        enabled: true,
        scheduleHour: 6,
        titleTemplate: campaign.titleTemplate as any,
        bodyTemplate: campaign.bodyTemplate as any,
        targetingRules: campaign.targetingRules as any,
      })),
      skipDuplicates: true,
    });
  }

  async list() {
    await this.ensureDefaults();
    return this.prisma.engagementCampaign.findMany({ orderBy: { name: 'asc' } });
  }

  async find(key: string) {
    return this.prisma.engagementCampaign.findUnique({ where: { key } });
  }

  async update(key: string, dto: UpdateEngagementCampaignDto) {
    const exists = await this.find(key);
    if (!exists) throw new NotFoundException('Engagement campaign not found');
    return this.prisma.engagementCampaign.update({
      where: { key },
      data: {
        ...dto,
        ...(dto.titleTemplate ? { titleTemplate: dto.titleTemplate as any } : {}),
        ...(dto.bodyTemplate ? { bodyTemplate: dto.bodyTemplate as any } : {}),
        ...(dto.targetingRules ? { targetingRules: dto.targetingRules as any } : {}),
      },
    });
  }

  render(campaign: { titleTemplate: unknown; bodyTemplate: unknown }, locale: string, values: Record<string, string | number>) {
    const title = localized(campaign.titleTemplate, locale);
    const body = localized(campaign.bodyTemplate, locale);
    return { title: interpolate(title, values), body: interpolate(body, values) };
  }
}

function localized(template: unknown, locale: string): string {
  const values = template && typeof template === 'object' ? (template as Record<string, unknown>) : {};
  const value = values[locale] ?? values[locale.split('-')[0]] ?? values.en;
  return typeof value === 'string' ? value : '';
}

function interpolate(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => String(values[key] ?? ''));
}