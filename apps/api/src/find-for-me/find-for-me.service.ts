import { Inject, Injectable } from '@nestjs/common';
import { SearchAssistService, SearchChip, SearchFilters } from '../search-assist/search-assist.service';
import { SearchAssistLanguage } from '../search-assist/search-assist.interface';
import { AvailabilityService } from '../availability/availability.service';
import {
  PROVIDER_SEARCH_SERVICE,
  ProviderSearchResultItem,
  ProviderSearchService,
} from '../search/provider-search.interface';
import { FindForMeDto, MAX_FIND_FOR_ME_TEXT_LENGTH } from './dto/find-for-me.dto';
import { FindForMeProvider, FindForMeResult } from './find-for-me.interface';

type Copy = {
  found: (count: number, service: string, place: string) => string;
  none: string;
  alternatives: string;
  suggestions: {
    widen: string;
    relax: string;
    budget: string;
    otherService: string;
    postRequest: string;
  };
};

const COPY: Record<SearchAssistLanguage, Copy> = {
  en: {
    found: (count, service, place) =>
      `I found ${count} ${service || 'provider'}${count === 1 ? '' : 's'}${place ? ` in ${place}` : ''} matching your request. The best matches are below — compare rating, distance and availability, then contact the one you prefer.`,
    none: 'I could not find a provider that matches every requirement yet.',
    alternatives: 'These are the closest real matches on the marketplace.',
    suggestions: {
      widen: 'Widen the search area or try a nearby city.',
      relax: 'Relax the rating, experience, verification or availability filters.',
      budget: 'Remove or raise the budget limit.',
      otherService: 'Try a related service description.',
      postRequest: 'Post a request so matching providers can send you quotes.',
    },
  },
  fr: {
    found: (count, service, place) =>
      `J’ai trouvé ${count} ${service || 'prestataire'}${count === 1 ? '' : 's'}${place ? ` à ${place}` : ''} correspondant à votre demande. Les meilleurs résultats sont ci-dessous — comparez la note, la distance et la disponibilité, puis contactez celui que vous préférez.`,
    none: 'Je n’ai pas encore trouvé de prestataire qui corresponde à toutes les exigences.',
    alternatives: 'Voici les correspondances réelles les plus proches sur la plateforme.',
    suggestions: {
      widen: 'Élargissez la zone de recherche ou essayez une ville voisine.',
      relax: 'Assouplissez les filtres de note, d’expérience, de vérification ou de disponibilité.',
      budget: 'Supprimez ou augmentez la limite de budget.',
      otherService: 'Essayez une description de service associée.',
      postRequest: 'Publiez une demande pour que les prestataires vous envoient des devis.',
    },
  },
  rw: {
    found: (count, service, place) =>
      `Nabonye ${count} ${service || 'abatanga serivisi'}${count === 1 ? '' : ''}${place ? ` i ${place}` : ''} bahuye n’ibyo usabye. Abeza kurusha abandi ni aba hepfo — gereranya amanota, intera n’uko bahari, hanyuma uhamagare uwo ushaka.`,
    none: 'Ntabwo nabonye utanga serivisi uhuye n’ibisabwa byose muri iki gihe.',
    alternatives: 'Aba ni abatanga serivisi nyabo bo hafi y’ibyo usabye ku isoko.',
    suggestions: {
      widen: 'Uganisha ahantu ushakisha cyangwa ugerageze umujyi uri hafi.',
      relax: 'Rekera ku mipimo y’amanota, uburambe, kwemeza cyangwa uko bahari.',
      budget: 'Kuraho cyangwa wongere ingengo y’amafaranga.',
      otherService: 'Gerageza izindi nyito zisa n’iyo ushaka.',
      postRequest: 'Tanga ubusabe kugira ngo abatanga serivisi baguhe ibiciro.',
    },
  },
  sw: {
    found: (count, service, place) =>
      `Nimepata ${count} ${service || 'mtoa huduma'}${count === 1 ? '' : 's'}${place ? ` ${place}` : ''} wanaolingana na ombi lako. Wapendwa zaidi wapo hapa chini — linganisha ukadiriaji, umbali na upatikanaji, kisha wasiliana na yule unaempenda.`,
    none: 'Sijapata mtoa huduma anayelingana na mahitaji yote kwa sasa.',
    alternatives: 'Hawa ni watoa huduma halisi walio karibu zaidi kwenye soko.',
    suggestions: {
      widen: 'Panua eneo la utafutaji au jaribu mji wa karibu.',
      relax: 'Legeza vichujio vya ukadiriaji, uzoefu, uthibitisho au upatikanaji.',
      budget: 'Ondoa au ongeza kikomo cha bajeti.',
      otherService: 'Jaribu maelezo ya huduma inayohusiana.',
      postRequest: 'Tuma ombi ili watoa huduma wanaofaa wakutumie nukuu.',
    },
  },
  es: {
    found: (count, service, place) =>
      `Encontré ${count} ${service || 'proveedor'}${count === 1 ? '' : 'es'}${place ? ` en ${place}` : ''} que coincide con tu solicitud. Las mejores coincidencias están abajo — compara valoración, distancia y disponibilidad, y contacta con la que prefieras.`,
    none: 'Todavía no encontré un proveedor que cumpla todos los requisitos.',
    alternatives: 'Estos son los proveedores reales más cercanos del mercado.',
    suggestions: {
      widen: 'Amplía la zona de búsqueda o prueba una ciudad cercana.',
      relax: 'Relaja los filtros de valoración, experiencia, verificación o disponibilidad.',
      budget: 'Quita o aumenta el límite de presupuesto.',
      otherService: 'Prueba una descripción de servicio relacionada.',
      postRequest: 'Publica una solicitud para que los proveedores te envíen presupuestos.',
    },
  },
};

@Injectable()
export class FindForMeService {
  constructor(
    private searchAssist: SearchAssistService,
    private availability: AvailabilityService,
    @Inject(PROVIDER_SEARCH_SERVICE) private providerSearch: ProviderSearchService,
  ) {}

  async search(dto: FindForMeDto): Promise<FindForMeResult> {
    const message = dto.message?.trim() ?? '';
    const language = dto.language ?? 'en';
    const limit = dto.limit ?? 6;
    const page = dto.page ?? 1;

    // The interpreter understands one sentence at a time, so the original
    // request and the latest refinement are combined into a compact turn.
    // This is what makes "cheaper", "only verified ones" and "near me" work
    // after the first results.
    const interpreted = await this.searchAssist.parse({
      consentToProcess: dto.consentToProcess,
      message: this.composeMessage(message, dto.history),
      language,
      lat: dto.lat,
      lng: dto.lng,
      radiusKm: dto.radiusKm,
    });

    const exact = await this.runSearch(interpreted.filters, interpreted.attributes, page, limit);

    const criteria = interpreted.chips;
    const service = criteria.find((chip) => chip.key === 'service')?.value ?? '';
    const place = criteria.find((chip) => chip.key === 'location')?.value ?? '';
    const copy = COPY[language] ?? COPY.en;

    if (exact.total > 0) {
      return {
        reply: copy.found(exact.total, service.toLowerCase(), place),
        language,
        criteria,
        filters: interpreted.filters,
        ...(interpreted.attributes ? { attributes: interpreted.attributes } : {}),
        total: exact.total,
        page,
        limit,
        providers: exact.items,
        alternatives: [],
        suggestions: [],
        ...(interpreted.filters.serviceId ? { serviceId: interpreted.filters.serviceId } : {}),
        ...(service ? { serviceLabel: service } : {}),
        exact: true,
      };
    }

    // No exact match: retry with only the essential criteria, so the client
    // still sees real, relevant providers instead of a dead end. Nothing is
    // invented and the reply labels these as broader matches.
    const relaxed = await this.relaxedSearch(interpreted.filters, interpreted.attributes, limit);
    const suggestions = this.buildSuggestions(interpreted.filters, interpreted.attributes, copy);

    return {
      reply: `${copy.none}${relaxed.items.length ? ` ${copy.alternatives}` : ''}${
        suggestions.length ? ` ${suggestions[0]}` : ''
      }`,
      language,
      criteria,
      filters: interpreted.filters,
      ...(interpreted.attributes ? { attributes: interpreted.attributes } : {}),
      total: 0,
      page,
      limit,
      providers: [],
      alternatives: relaxed.items,
      suggestions,
      ...(interpreted.filters.serviceId ? { serviceId: interpreted.filters.serviceId } : {}),
      ...(service ? { serviceLabel: service } : {}),
      exact: false,
    };
  }

  private composeMessage(message: string, history: FindForMeDto['history']): string {
    const earlier = (history ?? [])
      .filter((turn) => turn.role === 'user')
      .map((turn) => turn.text.trim())
      .filter((text) => text && text !== message)
      .slice(-3);
    if (earlier.length === 0) return message;

    // The refinement comes first so the 500-char cap can only ever trim the
    // older context, never the instruction the client just typed.
    const suffix = ` Earlier, the client asked: ${earlier.join(' | ')}.`;
    return `${message}${suffix}`.slice(0, MAX_FIND_FOR_ME_TEXT_LENGTH);
  }

  private async runSearch(
    filters: SearchFilters,
    attributes: Record<string, string> | undefined,
    page: number,
    limit: number,
  ): Promise<{ items: FindForMeProvider[]; total: number }> {
    const result = await this.providerSearch.search({
      ...filters,
      sort: 'recommended',
      ...(attributes ? { attributes } : {}),
      page,
      limit,
      countryCode: 'RW',
    });
    return { items: await this.withAvailability(result.items), total: result.total };
  }

  private async relaxedSearch(
    filters: SearchFilters,
    attributes: Record<string, string> | undefined,
    limit: number,
  ): Promise<{ items: FindForMeProvider[] }> {
    const relaxed: SearchFilters = { ...filters };
    delete relaxed.minRating;
    delete relaxed.minPrice;
    delete relaxed.maxPrice;
    delete relaxed.minExperience;
    delete relaxed.availableNow;
    delete relaxed.verifiedOnly;

    let result = await this.runSearch(relaxed, attributes, 1, Math.min(limit, 4));
    if (result.total > 0) return { items: result.items };

    // Still nothing: drop the service constraint but keep any provider-name /
    // expertise keywords and the location the client named.
    const broad: SearchFilters = { ...relaxed };
    delete broad.serviceId;
    delete broad.categoryId;
    result = await this.runSearch(broad, undefined, 1, Math.min(limit, 4));
    return { items: result.items };
  }

  private async withAvailability(items: ProviderSearchResultItem[]): Promise<FindForMeProvider[]> {
    const summaries = await this.availability.summariesForProviders(items.map((item) => item.id));
    return items.map((item) => ({
      ...item,
      availability: summaries.get(item.id) ?? null,
    }));
  }

  private buildSuggestions(
    filters: SearchFilters,
    attributes: Record<string, string> | undefined,
    copy: Copy,
  ): string[] {
    const suggestions: string[] = [];
    if (filters.lat != null) suggestions.push(copy.suggestions.widen);
    if (
      filters.minRating != null ||
      filters.minExperience != null ||
      filters.availableNow ||
      filters.verifiedOnly
    ) {
      suggestions.push(copy.suggestions.relax);
    }
    if (filters.minPrice != null || filters.maxPrice != null) suggestions.push(copy.suggestions.budget);
    if (filters.serviceId || attributes) suggestions.push(copy.suggestions.otherService);
    suggestions.push(copy.suggestions.postRequest);
    return suggestions;
  }
}
