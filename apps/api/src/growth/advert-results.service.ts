import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const DAY = 24 * 60 * 60 * 1000;
const NOBODY_FOUND = 20;

export interface AdvertRow {
  source: string | null;
  campaign: string | null;
  visitors: number;
  searched: number;
  foundNobody: number;
  askedUs: number;
  clients: number;
  providers: number;
  requests: number;
  priced: number;
  booked: number;
}

/**
 * What each advert brought. A visit carries a random number, not a name. When
 * the visitor logs in, their later requests and bookings count for the advert
 * that first brought them.
 */
@Injectable()
export class AdvertResultsService {
  constructor(private prisma: PrismaService) {}

  async results(days: number) {
    const since = new Date(Date.now() - days * DAY);
    const [rows, missing] = await Promise.all([
      this.prisma.$queryRaw<AdvertRow[]>`
        WITH seen AS (
          SELECT e.*, u.role::text AS role
          FROM analytics_events e LEFT JOIN users u ON u.id = e."userId"
          WHERE e."createdAt" >= ${since} AND e."sessionId" IS NOT NULL
        ),
        visits AS (
          SELECT DISTINCT ON ("sessionId") "sessionId" AS visit, lower("utmSource") AS source, "utmCampaign" AS campaign,
                 min("createdAt") OVER (PARTITION BY "sessionId") AS first
          FROM seen
          -- Our own visits would make every advert look better.
          WHERE "sessionId" NOT IN (SELECT "sessionId" FROM seen WHERE role = 'ADMIN')
          ORDER BY "sessionId", ("utmSource" IS NULL), "createdAt"
        ),
        people AS (
          SELECT DISTINCT ON (s."userId") s."userId", v.visit, v.first
          FROM seen s JOIN visits v ON v.visit = s."sessionId"
          WHERE s."userId" IS NOT NULL
          ORDER BY s."userId", v.first
        ),
        jobs AS (
          SELECT p.visit, r.id,
                 EXISTS (SELECT 1 FROM quotes q WHERE q."requestId" = r.id) AS priced,
                 EXISTS (SELECT 1 FROM bookings b WHERE b."serviceRequestId" = r.id) AS booked
          FROM people p
          JOIN client_profiles c ON c."userId" = p."userId"
          JOIN service_requests r ON r."clientId" = c.id AND r."createdAt" >= p.first
        ),
        accounts AS (
          SELECT p.visit, u.role::text AS role
          -- The account is made a moment before the browser tells us about it.
          FROM people p JOIN users u ON u.id = p."userId" AND u."createdAt" >= p.first
        ),
        per_visit AS (
          SELECT v.source, v.campaign,
                 EXISTS (SELECT 1 FROM seen s WHERE s."sessionId" = v.visit AND s.name = 'service_search') AS searched,
                 EXISTS (SELECT 1 FROM seen s WHERE s."sessionId" = v.visit AND s.name = 'service_search' AND s.meta->>'found' = '0') AS nobody,
                 (SELECT count(*) FROM find_someone_requests f WHERE f."sessionId" = v.visit) AS asked,
                 (SELECT count(*) FROM accounts a WHERE a.visit = v.visit AND a.role = 'CLIENT') AS clients,
                 (SELECT count(*) FROM accounts a WHERE a.visit = v.visit AND a.role = 'PROVIDER') AS providers,
                 (SELECT count(*) FROM jobs j WHERE j.visit = v.visit) AS requests,
                 (SELECT count(*) FROM jobs j WHERE j.visit = v.visit AND j.priced) AS priced,
                 (SELECT count(*) FROM jobs j WHERE j.visit = v.visit AND j.booked) AS booked
          FROM visits v
        )
        SELECT source, campaign, count(*)::int AS visitors,
               count(*) FILTER (WHERE searched)::int AS searched,
               count(*) FILTER (WHERE nobody)::int AS "foundNobody",
               sum(asked)::int AS "askedUs", sum(clients)::int AS clients, sum(providers)::int AS providers,
               sum(requests)::int AS requests, sum(priced)::int AS priced, sum(booked)::int AS booked
        FROM per_visit GROUP BY source, campaign ORDER BY visitors DESC, source, campaign LIMIT 100`,
      this.prisma.$queryRaw<{ words: string; people: number }[]>`
        SELECT lower(meta->>'words') AS words, count(DISTINCT "sessionId")::int AS people
        FROM analytics_events
        WHERE name = 'service_search' AND "createdAt" >= ${since} AND meta->>'found' = '0' AND coalesce(meta->>'words', '') <> ''
        GROUP BY 1 ORDER BY people DESC, words LIMIT ${NOBODY_FOUND}`,
    ]);
    return { since, rows, missing };
  }
}
