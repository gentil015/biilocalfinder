import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiGatewayService } from './ai.gateway.service';
import { extractJsonObject } from './providers/http-json.util';

@Injectable()
export class AiToolsService {
  constructor(private prisma: PrismaService, private ai: AiGatewayService) {}

  async generateProviderDescription(userId: string, body: { serviceName?: string; businessName?: string; tone?: string; notes?: string; language?: string }) {
    const provider = await this.prisma.provider.findFirst({ where: { userId }, include: { services: { include: { service: true } } } });
    if (!provider) throw new BadRequestException('Provider profile not found');
    const prompt = `Create a professional marketplace service description. Return JSON {"title":string,"description":string,"highlights":string[]}.
Business: ${body.businessName || provider.businessName}
Provider type: ${provider.providerType}
Existing description: ${provider.description || ''}
Services: ${provider.services.map(s=>s.service?.name).filter(Boolean).join(', ')}
User service: ${body.serviceName || ''}
Notes: ${body.notes || ''}
Tone: ${body.tone || 'clear, trustworthy, concise'}
Language: ${body.language || 'en'}`;
    const out = await this.ai.generate({ task:'provider_description', feature:'provider_description', userId, messages:[{role:'system',content:'You write honest service descriptions for a local marketplace. Never invent prices, certifications, or guarantees.'},{role:'user',content:prompt}], responseFormat:'json', temperature:0.4 });
    return { ...this.safeJson(out.text), provider: out.provider, model: out.model };
  }

  async profileTips(userId: string) {
    const provider = await this.prisma.provider.findFirst({ where: { userId }, include: { services: true, portfolios: true, serviceAreas: true, availabilities: true, user: { select: { avatarUrl: true } } } });
    if (!provider) throw new BadRequestException('Provider profile not found');
    const facts = {
      businessName: provider.businessName, hasDescription: !!provider.description, hasBio: !!provider.bio, hasAvatar: !!(provider.logoUrl || provider.user.avatarUrl),
      servicesCount: provider.services.length, portfolioCount: provider.portfolios.length, locationsCount: (provider.locationId ? 1 : 0) + provider.serviceAreas.length,
      hasAvailability: provider.availabilities.length > 0, yearsOfExperience: provider.yearsOfExperience, phone: !!provider.phone,
    };
    const prompt = `Given this provider profile facts, return JSON {"score":number,"tips":[{"title":string,"reason":string,"action":string,"priority":"high"|"medium"|"low"}]}. Use only facts. Facts: ${JSON.stringify(facts)}`;
    const out = await this.ai.generate({ task:'provider_profile_tips', feature:'provider_profile_tips', userId, messages:[{role:'system',content:'You are a marketplace profile coach. Be specific and factual. No invented data.'},{role:'user',content:prompt}], responseFormat:'json', temperature:0.2 });
    return { facts, ...this.safeJson(out.text), provider: out.provider, model: out.model };
  }

  async draftReply(userId: string, body: { message: string; context?: string; language?: string; tone?: string }) {
    if (!body.message?.trim()) throw new BadRequestException('Message is required');
    const prompt = `Draft a professional provider reply. Return JSON {"reply":string,"summary":string,"tone":string}. Customer message: ${body.message}\nContext: ${body.context || ''}\nLanguage: ${body.language || 'en'}\nTone: ${body.tone || 'polite and clear'}`;
    const out = await this.ai.generate({ task:'provider_reply', feature:'provider_reply', userId, messages:[{role:'system',content:'Draft helpful marketplace replies. Never promise unavailable facts. Keep it concise.'},{role:'user',content:prompt}], responseFormat:'json', temperature:0.3 });
    return { ...this.safeJson(out.text), provider: out.provider, model: out.model };
  }

  async draftQuote(userId: string, body: { requestTitle?: string; requestDescription?: string; serviceName?: string; budgetMin?: number; budgetMax?: number; currency?: string; language?: string }) {
    const prompt = `Create a quotation draft for a local service provider. Return JSON {"title":string,"scope":string[],"materials":string[],"labor":string[],"estimatedDuration":string,"priceMin":number|null,"priceMax":number|null,"currency":string,"notes":string,"disclaimer":string}.
Request: ${body.requestTitle || ''}\nDescription: ${body.requestDescription || ''}\nService: ${body.serviceName || ''}\nBudget min/max: ${body.budgetMin ?? ''}/${body.budgetMax ?? ''}\nCurrency: ${body.currency || 'RWF'}\nLanguage: ${body.language || 'en'}`;
    const out = await this.ai.generate({ task:'quote_draft', feature:'quote_draft', userId, messages:[{role:'system',content:'Create quotation drafts only. Do not invent market prices as facts; if unknown use null and explain assumptions in notes.'},{role:'user',content:prompt}], responseFormat:'json', temperature:0.2 });
    return { ...this.safeJson(out.text), provider: out.provider, model: out.model };
  }

  async businessInsights(userId: string) {
    const provider = await this.prisma.provider.findFirst({ where: { userId } });
    if (!provider) throw new BadRequestException('Provider profile not found');
    const [bookings, requests, reviews, offerings] = await Promise.all([
      this.prisma.booking.count({ where: { providerId: provider.id } }),
      this.prisma.serviceRequest.count({ where: { providerId: provider.id } }),
      this.prisma.review.findMany({ where: { providerId: provider.id }, select: { rating: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.serviceOffering.count({ where: { providerId: provider.id, isActive: true } }),
    ]);
    const avgRating = reviews.length ? Number((reviews.reduce((a,r)=>a+r.rating,0)/reviews.length).toFixed(2)) : null;
    const facts = { businessName: provider.businessName, bookings, requests, reviews: reviews.length, avgRating, activeOfferings: offerings, verificationStatus: provider.verificationStatus };
    const prompt = `Return JSON {"summary":string,"insights":[{"title":string,"detail":string}],"nextActions":[string]} based only on facts: ${JSON.stringify(facts)}`;
    const out = await this.ai.generate({ task:'business_insights', feature:'business_insights', userId, messages:[{role:'system',content:'You analyze marketplace business metrics. Use only provided facts. No invented numbers.'},{role:'user',content:prompt}], responseFormat:'json', temperature:0.2 });
    return { facts, ...this.safeJson(out.text), provider: out.provider, model: out.model };
  }

  async translate(body: { text: string; targetLanguage: string; sourceLanguage?: string }) {
    if (!body.text?.trim()) throw new BadRequestException('Text is required');
    const target = body.targetLanguage;
    const prompt = `Translate the text. Return JSON {"translatedText":string,"detectedLanguage":string,"targetLanguage":string}.
Target language: ${target}
Source language: ${body.sourceLanguage || 'auto'}
Text: ${body.text}`;
    const out = await this.ai.generate({ task:'translation', feature:'translation', messages:[{role:'system',content:'You are a precise translator. Preserve meaning, names, numbers, and currency. No extra commentary.'},{role:'user',content:prompt}], responseFormat:'json', temperature:0.1 });
    return { originalText: body.text, ...this.safeJson(out.text), provider: out.provider, model: out.model };
  }

  private safeJson(text: string) {
    try { return extractJsonObject(text); } catch { return { raw: text }; }
  }
}
