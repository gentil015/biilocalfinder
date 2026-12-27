import { Inject, Injectable } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AvailabilityService } from '../../availability/availability.service';
import { FindForMeService } from '../../find-for-me/find-for-me.service';
import { ProvidersService } from '../../providers/providers.service';
import { PROVIDER_SEARCH_SERVICE, ProviderSearchService } from '../../search/provider-search.interface';
import { SearchProvidersDto } from '../../search/dto/search-providers.dto';
import { ServicesService } from '../../services/services.service';
import { ToolDefinition } from '../ai.types';
import { AiSafetyService } from '../safety/ai-safety.service';
import {
  CheckAvailabilityToolDto,
  FindForMeToolDto,
  GetProviderToolDto,
  ListServicesToolDto,
  SearchProvidersToolDto,
} from './dto/ai-tool-args.dto';

export interface AiUiBlock {
  type: 'providers' | 'services' | 'provider' | 'availability' | 'text' | 'draft';
  [key: string]: unknown;
}

export interface AiToolResult {
  ok: boolean;
  tool: string;
  summary: string;
  data?: Record<string, unknown>;
  blocks: AiUiBlock[];
  error?: string;
}

type Handler = (args: Record<string, unknown>, userId?: string) => Promise<AiToolResult>;

const STRING = { type: 'string' } as const;
const BOOLEAN = { type: 'boolean' } as const;
const NUMBER = { type: 'number' } as const;

/**
 * Every tool is a thin, read-only wrapper over an existing marketplace
 * service. The model can request a call; it never writes to the database and
 * never sees raw provider internals. Returned marketplace text is treated as
 * untrusted and redacted before it reaches the model or the UI.
 */
@Injectable()
export class AiToolRegistryService {
  private readonly handlers = new Map<string, { definition: ToolDefinition; handler: Handler }>();

  constructor(
    @Inject(PROVIDER_SEARCH_SERVICE) private readonly providerSearch: ProviderSearchService,
    private readonly services: ServicesService,
    private readonly providers: ProvidersService,
    private readonly availability: AvailabilityService,
    private readonly findForMeService: FindForMeService,
    private readonly safety: AiSafetyService,
  ) {
    this.register(
      {
        name: 'search_providers',
        description:
          'Search the real BII LocalFinder provider marketplace. Use for "who can fix X", "find a plumber near me", price/verification/availability filters. Never invent providers.',
        parameters: {
          type: 'object',
          properties: {
            q: { ...STRING, description: 'Free-text service or business search' },
            service: { ...STRING, description: 'Service name hint, e.g. "plumbing"' },
            category: { ...STRING, description: 'Category name hint' },
            serviceId: { ...STRING, format: 'uuid' },
            categoryId: { ...STRING, format: 'uuid' },
            lat: NUMBER,
            lng: NUMBER,
            radiusKm: { ...NUMBER, minimum: 1, maximum: 200 },
            verifiedOnly: BOOLEAN,
            availableNow: BOOLEAN,
            limit: { ...NUMBER, minimum: 1, maximum: 20 },
          },
          additionalProperties: false,
        },
      },
      (args) => this.searchProviders(args),
    );

    this.register(
      {
        name: 'list_services',
        description: 'List real BII service catalogue entries. Use to identify which service a request belongs to.',
        parameters: {
          type: 'object',
          properties: {
            q: STRING,
            categoryId: { ...STRING, format: 'uuid' },
            limit: { ...NUMBER, minimum: 1, maximum: 30 },
          },
          additionalProperties: false,
        },
      },
      (args) => this.listServices(args),
    );

    this.register(
      {
        name: 'get_provider',
        description: 'Read the public profile of a real provider returned by search. Use before discussing a specific professional.',
        parameters: {
          type: 'object',
          properties: { providerId: { ...STRING, format: 'uuid' } },
          required: ['providerId'],
          additionalProperties: false,
        },
      },
      (args, userId) => this.getProvider(args, userId),
    );

    this.register(
      {
        name: 'check_availability',
        description: 'Read a provider’s real schedule summary (today, tomorrow, next available). Does not reserve time.',
        parameters: {
          type: 'object',
          properties: { providerId: { ...STRING, format: 'uuid' } },
          required: ['providerId'],
          additionalProperties: false,
        },
      },
      (args) => this.checkAvailability(args),
    );

    this.register(
      {
        name: 'find_for_me',
        description:
          'Conversational discovery: interprets a sentence and runs the real marketplace search with relaxed fallbacks. Best for vague requests or refinements.',
        parameters: {
          type: 'object',
          properties: {
            message: STRING,
            language: { type: 'string', enum: ['en', 'rw', 'fr', 'sw', 'es'] },
            lat: NUMBER,
            lng: NUMBER,
            limit: { ...NUMBER, minimum: 1, maximum: 20 },
          },
          required: ['message'],
          additionalProperties: false,
        },
      },
      (args, userId) => this.findForMe(args, userId),
    );
  }

  private register(definition: ToolDefinition, handler: Handler) {
    this.handlers.set(definition.name, { definition, handler });
  }

  definitions(): ToolDefinition[] {
    return [...this.handlers.values()].map((entry) => entry.definition);
  }

  has(name: string): boolean {
    return this.handlers.has(name);
  }

  async execute(name: string, args: Record<string, unknown>, userId?: string): Promise<AiToolResult> {
    const entry = this.handlers.get(name);
    if (!entry) {
      return { ok: false, tool: name, summary: 'Unknown tool', blocks: [], error: 'Unknown tool' };
    }
    try {
      return await entry.handler(args ?? {}, userId);
    } catch (err) {
      return {
        ok: false,
        tool: name,
        summary: 'Tool failed',
        blocks: [],
        error: (err as Error).message?.slice(0, 300) ?? 'Tool failed',
      };
    }
  }

  private validate<T>(dto: new () => T, args: Record<string, unknown>): { value?: T; error?: string } {
    const value = plainToInstance(dto, args, { enableImplicitConversion: true });
    const errors = validateSync(value as object, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length === 0) return { value };
    const messages = errors.flatMap((error) => Object.values(error.constraints ?? {}));
    return { error: messages.join('; ').slice(0, 300) || 'Invalid tool arguments' };
  }

  private async searchProviders(args: Record<string, unknown>): Promise<AiToolResult> {
    const parsed = this.validate(SearchProvidersToolDto, args);
    if (!parsed.value) return this.failure('search_providers', parsed.error!);
    const a = parsed.value;
    const params: SearchProvidersDto = {
      ...(a.q || a.service || a.category
        ? { q: this.safety.sanitizeMarketplaceText([a.q, a.service, a.category].filter(Boolean).join(' '), 200) }
        : {}),
      ...(a.serviceId ? { serviceId: a.serviceId } : {}),
      ...(a.categoryId ? { categoryId: a.categoryId } : {}),
      ...(a.lat != null ? { lat: a.lat } : {}),
      ...(a.lng != null ? { lng: a.lng } : {}),
      ...(a.radiusKm != null ? { radiusKm: a.radiusKm } : {}),
      ...(a.verifiedOnly != null ? { verifiedOnly: a.verifiedOnly } : {}),
      ...(a.availableNow != null ? { availableNow: a.availableNow } : {}),
      sort: 'recommended',
      page: 1,
      limit: a.limit ?? 8,
    };
    const result = await this.providerSearch.search(params);
    const items = result.items.slice(0, 8).map((p) => ({
      id: p.id,
      businessName: this.safety.sanitizeMarketplaceText(p.businessName, 120),
      rating: p.rating,
      reviewCount: p.reviewCount,
      verified: p.businessVerified || p.adminVerified,
      availabilityStatus: p.availabilityStatus,
      distanceKm: p.distanceKm,
      startingPrice: p.startingPrice,
      currency: p.currency,
      servesArea: p.servesArea,
    }));
    return {
      ok: true,
      tool: 'search_providers',
      summary: `Found ${result.total} real providers; showing ${items.length}.`,
      data: { total: result.total, providers: items },
      blocks: items.length ? [{ type: 'providers', items }] : [{ type: 'text', text: 'No matching providers were found.' }],
    };
  }

  private async listServices(args: Record<string, unknown>): Promise<AiToolResult> {
    const parsed = this.validate(ListServicesToolDto, args);
    if (!parsed.value) return this.failure('list_services', parsed.error!);
    const a = parsed.value;
    const rows = await this.services.search({ q: a.q, categoryId: a.categoryId, limit: a.limit ?? 12 });
    const items = (Array.isArray(rows) ? rows : (rows as any).items ?? []).slice(0, 12).map((s: any) => ({
      id: s.id,
      name: this.safety.sanitizeMarketplaceText(s.name, 120),
      description: this.safety.sanitizeMarketplaceText(s.description, 200),
      category: s.category ? this.safety.sanitizeMarketplaceText(s.category.name ?? s.category, 120) : null,
    }));
    return {
      ok: true,
      tool: 'list_services',
      summary: `Found ${items.length} real service catalogue entries.`,
      data: { services: items },
      blocks: items.length ? [{ type: 'services', items }] : [{ type: 'text', text: 'No services matched.' }],
    };
  }

  private async getProvider(args: Record<string, unknown>, userId?: string): Promise<AiToolResult> {
    const parsed = this.validate(GetProviderToolDto, args);
    if (!parsed.value) return this.failure('get_provider', parsed.error!);
    const profile = await this.providers.getPublicProfile(parsed.value.providerId, userId);
    const item = {
      id: profile.id,
      businessName: this.safety.sanitizeMarketplaceText((profile as any).businessName, 120),
      description: this.safety.sanitizeMarketplaceText((profile as any).description ?? (profile as any).bio, 500),
      rating: profile.rating,
      reviewCount: profile.reviewCount,
      verificationStatus: profile.verificationStatus,
      availabilityStatus: profile.availabilityStatus,
    };
    return {
      ok: true,
      tool: 'get_provider',
      summary: `Public profile for ${item.businessName}.`,
      data: { provider: item },
      blocks: [{ type: 'provider', provider: item }],
    };
  }

  private async checkAvailability(args: Record<string, unknown>): Promise<AiToolResult> {
    const parsed = this.validate(CheckAvailabilityToolDto, args);
    if (!parsed.value) return this.failure('check_availability', parsed.error!);
    const summary = await this.availability.summaryForProvider(parsed.value.providerId);
    const data = {
      paused: summary.paused,
      availableToday: summary.availableToday,
      availableTomorrow: summary.availableTomorrow,
      nextAvailableDate: summary.nextAvailableDate,
      nextAvailableLabel: summary.nextAvailableLabel,
      hoursShared: summary.hoursShared,
      todayHours: summary.todayHours,
    };
    return {
      ok: true,
      tool: 'check_availability',
      summary: summary.paused
        ? 'This provider has paused their availability.'
        : summary.hoursShared
          ? `Next available: ${summary.nextAvailableLabel}.`
          : 'This provider takes work but has not shared working hours. The client should ask them.',
      data,
      blocks: [{ type: 'availability', providerId: parsed.value.providerId, ...data }],
    };
  }

  private async findForMe(args: Record<string, unknown>, userId?: string): Promise<AiToolResult> {
    const parsed = this.validate(FindForMeToolDto, args);
    if (!parsed.value) return this.failure('find_for_me', parsed.error!);
    const a = parsed.value;
    const result = await this.findForMeService.search({
      consentToProcess: true,
      message: this.safety.sanitizeUserText(a.message, 500),
      language: a.language as any,
      lat: a.lat,
      lng: a.lng,
      limit: a.limit ?? 8,
    });
    const items = result.providers.slice(0, 8).map((p) => ({
      id: p.id,
      businessName: this.safety.sanitizeMarketplaceText(p.businessName, 120),
      rating: p.rating,
      distanceKm: p.distanceKm,
      verified: p.businessVerified || p.adminVerified,
      availability: p.availability,
    }));
    return {
      ok: true,
      tool: 'find_for_me',
      summary: result.reply,
      data: {
        total: result.total,
        exact: result.exact,
        serviceId: result.serviceId,
        serviceLabel: result.serviceLabel,
        criteria: result.criteria,
        providers: items,
        alternatives: result.alternatives.slice(0, 4).map((p) => ({
          id: p.id,
          businessName: this.safety.sanitizeMarketplaceText(p.businessName, 120),
        })),
        suggestions: result.suggestions,
      },
      blocks: items.length
        ? [{ type: 'providers', items, title: result.serviceLabel ? `Providers for ${result.serviceLabel}` : 'Matching providers' }]
        : [{ type: 'text', text: result.reply }],
    };
  }

  private failure(tool: string, error: string): AiToolResult {
    return { ok: false, tool, summary: 'Invalid tool arguments', blocks: [], error };
  }
}
