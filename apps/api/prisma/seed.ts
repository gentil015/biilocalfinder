import { Prisma, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { seedTaxonomy } from './taxonomy';

const prisma = new PrismaClient();

// Phase 1 seed: categories/services/attributes (via the shared taxonomy), the
// subscription plans, and one admin account. Providers/clients/bookings/reviews
// seed data (spec §53) lands once those flows are exercised in a real dev
// environment.
async function main() {
  await seedTaxonomy(prisma);

  // Type-specific plans (spec §7): FREE/STANDARD/PRO per workspace type,
  // matching the brief's illustrative structure. Prices, limits and
  // features here are seed defaults, not final business rules — all of
  // it is editable afterwards through the admin plan endpoints
  // (POST/PATCH /admin/subscription-plans), never hardcoded elsewhere.
  const plans: Array<{
    workspaceType: 'INDIVIDUAL' | 'TEAM' | 'BUSINESS' | 'AGENCY';
    name: string;
    price: number;
    maxServices: number | null;
    maxPortfolioImages: number | null;
    maxPortfolioVideos: number | null;
    maxMonthlyRequests: number | null;
    maxTeamMembers: number | null;
    maxManagedProviders: number | null;
    features: Prisma.InputJsonValue;
  }> = [
    // INDIVIDUAL
    { workspaceType: 'INDIVIDUAL', name: 'FREE', price: 0, maxServices: 3, maxPortfolioImages: 3, maxPortfolioVideos: 0, maxMonthlyRequests: null, maxTeamMembers: null, maxManagedProviders: null, features: { visibility: 'standard', search_visibility_multiplier: 1.0, analytics: 'none', subscription_badge: null } },
    { workspaceType: 'INDIVIDUAL', name: 'STANDARD', price: 4890, maxServices: 10, maxPortfolioImages: 10, maxPortfolioVideos: 3, maxMonthlyRequests: null, maxTeamMembers: null, maxManagedProviders: null, features: { visibility: 'standard', search_visibility_multiplier: 1.2, analytics: 'basic', enhanced_profile: true, subscription_badge: 'Standard' } },
    { workspaceType: 'INDIVIDUAL', name: 'PRO', price: 14960, maxServices: 30, maxPortfolioImages: 30, maxPortfolioVideos: 10, maxMonthlyRequests: null, maxTeamMembers: null, maxManagedProviders: null, features: { visibility: 'priority', search_visibility_multiplier: 1.5, analytics: 'advanced', enhanced_profile: true, featured_provider: true, subscription_badge: 'Pro' } },
    // TEAM
    { workspaceType: 'TEAM', name: 'FREE', price: 0, maxServices: 3, maxPortfolioImages: 5, maxPortfolioVideos: 0, maxMonthlyRequests: 10, maxTeamMembers: 2, maxManagedProviders: null, features: { visibility: 'standard', analytics: 'none', scheduling: 'basic' } },
    { workspaceType: 'TEAM', name: 'STANDARD', price: 10000, maxServices: 8, maxPortfolioImages: 15, maxPortfolioVideos: 3, maxMonthlyRequests: 40, maxTeamMembers: 6, maxManagedProviders: null, features: { visibility: 'standard', analytics: 'basic', scheduling: 'calendar', jobAssignment: true } },
    { workspaceType: 'TEAM', name: 'PRO', price: 18000, maxServices: 15, maxPortfolioImages: 30, maxPortfolioVideos: 10, maxMonthlyRequests: 100, maxTeamMembers: 15, maxManagedProviders: null, features: { visibility: 'boosted', analytics: 'advanced', scheduling: 'calendar', jobAssignment: true } },
    // BUSINESS
    { workspaceType: 'BUSINESS', name: 'FREE', price: 0, maxServices: 3, maxPortfolioImages: 5, maxPortfolioVideos: 0, maxMonthlyRequests: 10, maxTeamMembers: 2, maxManagedProviders: null, features: { visibility: 'standard', analytics: 'none', branches: 1 } },
    { workspaceType: 'BUSINESS', name: 'STANDARD', price: 15000, maxServices: 12, maxPortfolioImages: 20, maxPortfolioVideos: 3, maxMonthlyRequests: 60, maxTeamMembers: 10, maxManagedProviders: null, features: { visibility: 'standard', analytics: 'business', branches: 3 } },
    { workspaceType: 'BUSINESS', name: 'PRO', price: 30000, maxServices: 25, maxPortfolioImages: 40, maxPortfolioVideos: 10, maxMonthlyRequests: null, maxTeamMembers: 30, maxManagedProviders: null, features: { visibility: 'priority', analytics: 'advanced', branches: null } },
    // AGENCY
    { workspaceType: 'AGENCY', name: 'FREE', price: 0, maxServices: null, maxPortfolioImages: null, maxPortfolioVideos: 0, maxMonthlyRequests: 10, maxTeamMembers: 2, maxManagedProviders: 3, features: { visibility: 'standard', analytics: 'none' } },
    { workspaceType: 'AGENCY', name: 'STANDARD', price: 20000, maxServices: null, maxPortfolioImages: null, maxPortfolioVideos: 3, maxMonthlyRequests: 60, maxTeamMembers: 8, maxManagedProviders: 15, features: { visibility: 'standard', analytics: 'agency', matching: 'basic' } },
    { workspaceType: 'AGENCY', name: 'PRO', price: 40000, maxServices: null, maxPortfolioImages: null, maxPortfolioVideos: 10, maxMonthlyRequests: null, maxTeamMembers: 20, maxManagedProviders: 50, features: { visibility: 'priority', analytics: 'advanced', matching: 'priority' } },
  ];

  for (const plan of plans) {
    const created = await prisma.subscriptionPlan.upsert({
      where: { workspaceType_name: { workspaceType: plan.workspaceType, name: plan.name } },
      update: {
        slug: plan.name.toLowerCase(),
        price: plan.price,
        currency: 'RWF',
        billingInterval: 'MONTHLY',
        maxServices: plan.maxServices,
        maxPortfolioImages: plan.maxPortfolioImages,
        maxPortfolioVideos: plan.maxPortfolioVideos,
        maxMonthlyRequests: plan.maxMonthlyRequests,
        maxTeamMembers: plan.maxTeamMembers,
        maxManagedProviders: plan.maxManagedProviders,
        features: plan.features,
        isActive: true,
        isDefault: plan.name === 'FREE',
        displayOrder: plan.name === 'FREE' ? 0 : plan.name === 'STANDARD' ? 1 : plan.name === 'PRO' ? 2 : 99,
      },
      create: {
        ...plan,
        slug: plan.name.toLowerCase(),
        isDefault: plan.name === 'FREE',
        displayOrder: plan.name === 'FREE' ? 0 : plan.name === 'STANDARD' ? 1 : plan.name === 'PRO' ? 2 : 99,
        currency: 'RWF',
        billingInterval: 'MONTHLY',
      },
    });
    await prisma.planEntitlement.upsert({
      where: { planId_featureKey: { planId: created.id, featureKey: 'max_active_services' } },
      update: { numericValue: plan.maxServices, enabled: plan.maxServices != null },
      create: { planId: created.id, featureKey: 'max_active_services', numericValue: plan.maxServices, enabled: plan.maxServices != null },
    });
    await prisma.planEntitlement.upsert({
      where: { planId_featureKey: { planId: created.id, featureKey: 'max_portfolio_images' } },
      update: { numericValue: plan.maxPortfolioImages, enabled: plan.maxPortfolioImages != null },
      create: { planId: created.id, featureKey: 'max_portfolio_images', numericValue: plan.maxPortfolioImages, enabled: plan.maxPortfolioImages != null },
    });
    await prisma.planEntitlement.upsert({
      where: { planId_featureKey: { planId: created.id, featureKey: 'max_portfolio_videos' } },
      update: { numericValue: plan.maxPortfolioVideos, enabled: plan.maxPortfolioVideos != null },
      create: { planId: created.id, featureKey: 'max_portfolio_videos', numericValue: plan.maxPortfolioVideos, enabled: plan.maxPortfolioVideos != null },
    });
  }

  // Only a database on this machine may use the documented demo password.
  // Anywhere else the first admin gets SEED_ADMIN_PASSWORD, or a random one that
  // is printed once, so a real site never starts with a publicly known login.
  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? '');
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || (isLocal ? 'ChangeMe123!' : randomBytes(18).toString('base64url'));
  const existingAdmin = await prisma.user.findUnique({ where: { email: 'admin@biilocalfinder.dev' } });
  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: 'admin@biilocalfinder.dev' },
    update: {},
    create: {
      email: 'admin@biilocalfinder.dev',
      passwordHash: adminPasswordHash,
      firstName: 'Bii',
      lastName: 'Admin',
      role: 'ADMIN',
      emailVerified: true,
    },
  });

  // eslint-disable-next-line no-console
  console.log(
    existingAdmin
      ? 'Seed complete. Existing admin account left unchanged.'
      : `Seed complete. Admin: admin@biilocalfinder.dev / ${adminPassword}`,
  );
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
