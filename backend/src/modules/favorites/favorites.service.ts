import { AppError } from '../../shared/errors/AppError';
import { ListingItemDto, PaginationMeta } from '../listings/listings.service';
import { ListFavoritesQuery } from './favorites.schema';
import { favoritesRepository, FavoritesRepository } from './favorites.repository';

export class FavoritesService {
  constructor(private readonly repository: FavoritesRepository = favoritesRepository) {}

  async listFavorites(
    userId: string,
    query: ListFavoritesQuery
  ): Promise<{ items: ListingItemDto[]; meta: PaginationMeta }> {
    const { items, total } = await this.repository.findByUserPaginated(
      userId,
      query.page,
      query.limit
    );

    const mapped: ListingItemDto[] = items.map((fav) => ({
      ...fav.listing,
      isFavorited: true,
    }));

    return {
      items: mapped,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  async addFavorite(
    userId: string,
    listingId: string
  ): Promise<{ listingId: string; isFavorited: true }> {
    const exists = await this.repository.listingExists(listingId);
    if (!exists) {
      throw AppError.notFound('Listing not found');
    }

    await this.repository.addIdempotent(userId, listingId);
    return { listingId, isFavorited: true };
  }

  async removeFavorite(
    userId: string,
    listingId: string
  ): Promise<{ listingId: string; isFavorited: false }> {
    await this.repository.removeIdempotent(userId, listingId);
    return { listingId, isFavorited: false };
  }
}

export const favoritesService = new FavoritesService();