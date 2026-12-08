import {
  ListingCategory,
  ListingCondition,
  ListingStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { prisma as defaultPrisma } from '../../infrastructure/db/prisma';
import { formatVectorLiteral } from './embedding.utils';

export interface ConciergeExtractedFilters {
  category?: ListingCategory;
  condition?: ListingCondition;
  minPriceCents?: number;
  maxPriceCents?: number;
  keywords: string[];
}

export interface AiRetrievedListingRow {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  price_cents: number;
  category: ListingCategory;
  condition: ListingCondition;
  status: ListingStatus;
  reserved_until: Date | null;
  images: string[];
  created_at: Date;
  updated_at: Date;
  seller_username: string;
  seller_first_name: string;
  seller_last_name: string;
  seller_avatar_url: string | null;
  similarity: number;
}

export interface AiRetrievedListing {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  priceCents: number;
  category: ListingCategory;
  condition: ListingCondition;
  status: ListingStatus;
  reservedUntil: Date | null;
  images: string[];
  seller: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
  similarity: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface BackfillListingRecord {
  id: string;
  title: string;
  description: string;
  price_cents: number;
  category: ListingCategory;
  condition: ListingCondition;
}

function mapRawRow(row: AiRetrievedListingRow): AiRetrievedListing {
  const effectiveStatus =
    row.status === ListingStatus.RESERVED &&
    row.reserved_until !== null &&
    row.reserved_until.getTime() <= Date.now()
      ? ListingStatus.AVAILABLE
      : row.status;

  return {
    id: row.id,
    sellerId: row.seller_id,
    title: row.title,
    description: row.description,
    priceCents: row.price_cents,
    category: row.category,
    condition: row.condition,
    status: effectiveStatus,
    reservedUntil: effectiveStatus === ListingStatus.AVAILABLE ? null : row.reserved_until,
    images: row.images,
    seller: {
      id: row.seller_id,
      username: row.seller_username,
      firstName: row.seller_first_name,
      lastName: row.seller_last_name,
      avatarUrl: row.seller_avatar_url,
    },
    similarity: Number(row.similarity),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class AiRepository {
  constructor(private db: PrismaClient = defaultPrisma) {}

  setDb(db: PrismaClient): void {
    this.db = db;
  }

  async updateListingEmbedding(
    listingId: string,
    embedding: readonly number[]
  ): Promise<void> {
    const vectorLiteral = formatVectorLiteral(embedding);
    await this.db.$executeRaw`
      UPDATE "listings"
      SET "embedding" = ${vectorLiteral}::vector
      WHERE "id" = ${listingId}::uuid
    `;
  }

  async findListingsWithoutEmbeddings(
    limit = 100
  ): Promise<BackfillListingRecord[]> {
    return this.db.$queryRaw<BackfillListingRecord[]>`
      SELECT
        id,
        title,
        description,
        price_cents,
        category::text AS category,
        condition::text AS condition
      FROM "listings"
      WHERE "embedding" IS NULL
      ORDER BY "created_at" ASC
      LIMIT ${limit}
    `;
  }

  /**
   * Hybrid pgvector search: combines strict SQL hard filters (AVAILABLE or expired RESERVED,
   * price range, category, condition) with cosine similarity ranking and a minimum threshold.
   */
  async searchListingsHybridVector(params: {
    embedding: readonly number[];
    filters: ConciergeExtractedFilters;
    limit: number;
    minSimilarity: number;
  }): Promise<AiRetrievedListing[]> {
    const vectorLiteral = formatVectorLiteral(params.embedding);
    const now = new Date();

    const conditions: Prisma.Sql[] = [
      Prisma.sql`(l.status = 'AVAILABLE' OR (l.status = 'RESERVED' AND l.reserved_until <= ${now}))`,
      Prisma.sql`l.embedding IS NOT NULL`,
      Prisma.sql`(1 - (l.embedding <=> ${vectorLiteral}::vector)) >= ${params.minSimilarity}`,
    ];

    if (params.filters.category) {
      conditions.push(Prisma.sql`l.category::text = ${params.filters.category}`);
    }
    if (params.filters.condition) {
      conditions.push(Prisma.sql`l.condition::text = ${params.filters.condition}`);
    }
    if (params.filters.minPriceCents !== undefined) {
      conditions.push(Prisma.sql`l.price_cents >= ${params.filters.minPriceCents}`);
    }
    if (params.filters.maxPriceCents !== undefined) {
      conditions.push(Prisma.sql`l.price_cents <= ${params.filters.maxPriceCents}`);
    }

    const whereClause = Prisma.join(conditions, ' AND ');

    const rows = await this.db.$queryRaw<AiRetrievedListingRow[]>(Prisma.sql`
      SELECT
        l.id,
        l.seller_id,
        l.title,
        l.description,
        l.price_cents,
        l.category::text AS category,
        l.condition::text AS condition,
        l.status::text AS status,
        l.reserved_until,
        l.images,
        l.created_at,
        l.updated_at,
        u.username AS seller_username,
        u.first_name AS seller_first_name,
        u.last_name AS seller_last_name,
        u.avatar_url AS seller_avatar_url,
        (1 - (l.embedding <=> ${vectorLiteral}::vector)) AS similarity
      FROM "listings" l
      INNER JOIN "users" u ON u.id = l.seller_id
      WHERE ${whereClause}
      ORDER BY l.embedding <=> ${vectorLiteral}::vector ASC
      LIMIT ${params.limit}
    `);

    return rows.map(mapRawRow);
  }

  /**
   * Graceful keyword fallback search using the exact same hard SQL filters
   * when OpenAI embeddings are unavailable, timed out, or listings are not yet embedded.
   */
  async searchListingsKeywordFallback(params: {
    filters: ConciergeExtractedFilters;
    limit: number;
  }): Promise<AiRetrievedListing[]> {
    const now = new Date();
    const andConditions: Prisma.ListingWhereInput[] = [
      {
        OR: [
          { status: ListingStatus.AVAILABLE },
          { status: ListingStatus.RESERVED, reservedUntil: { lte: now } },
        ],
      },
    ];

    if (params.filters.category) {
      andConditions.push({ category: params.filters.category });
    }
    if (params.filters.condition) {
      andConditions.push({ condition: params.filters.condition });
    }
    if (
      params.filters.minPriceCents !== undefined ||
      params.filters.maxPriceCents !== undefined
    ) {
      andConditions.push({
        priceCents: {
          ...(params.filters.minPriceCents !== undefined
            ? { gte: params.filters.minPriceCents }
            : {}),
          ...(params.filters.maxPriceCents !== undefined
            ? { lte: params.filters.maxPriceCents }
            : {}),
        },
      });
    }

    if (params.filters.keywords.length > 0) {
      andConditions.push({
        OR: params.filters.keywords.flatMap((kw) => [
          { title: { contains: kw, mode: 'insensitive' as const } },
          { description: { contains: kw, mode: 'insensitive' as const } },
        ]),
      });
    }

    const items = await this.db.listing.findMany({
      where: { AND: andConditions },
      orderBy: { createdAt: 'desc' },
      take: params.limit,
      select: {
        id: true,
        sellerId: true,
        title: true,
        description: true,
        priceCents: true,
        category: true,
        condition: true,
        status: true,
        reservedUntil: true,
        images: true,
        createdAt: true,
        updatedAt: true,
        seller: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
      },
    });

    return items.map((item) => {
      const effectiveStatus =
        item.status === ListingStatus.RESERVED &&
        item.reservedUntil !== null &&
        item.reservedUntil.getTime() <= now.getTime()
          ? ListingStatus.AVAILABLE
          : item.status;

      return {
        id: item.id,
        sellerId: item.sellerId,
        title: item.title,
        description: item.description,
        priceCents: item.priceCents,
        category: item.category,
        condition: item.condition,
        status: effectiveStatus,
        reservedUntil:
          effectiveStatus === ListingStatus.AVAILABLE
            ? null
            : item.reservedUntil,
        images: item.images,
        seller: item.seller,
        similarity: 0,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      };
    });
  }

  async findFavoritedListingIds(
    userId: string,
    listingIds: string[]
  ): Promise<string[]> {
    if (listingIds.length === 0) return [];
    const rows = await this.db.favorite.findMany({
      where: {
        userId,
        listingId: { in: listingIds },
      },
      select: { listingId: true },
    });
    return rows.map((r) => r.listingId);
  }
}

export const aiRepository = new AiRepository();