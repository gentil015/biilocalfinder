import { EngagementCampaignService } from './engagement-campaign.service';

describe('EngagementCampaignService', () => {
  it('renders the requested locale and interpolates campaign values', () => {
    const service = new EngagementCampaignService({} as any);
    expect(service.render(
      {
        titleTemplate: { en: 'New options for {serviceNames}', rw: 'Amahitamo ya {serviceNames}' },
        bodyTemplate: { en: '{count} local providers', rw: 'Abatanga {count}' },
      },
      'rw-RW',
      { serviceNames: 'plumbing', count: 3 },
    )).toEqual({ title: 'Amahitamo ya plumbing', body: 'Abatanga 3' });
  });
});