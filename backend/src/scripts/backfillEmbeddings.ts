import { logger } from '../config/logger';
import { openAiProvider } from '../infrastructure/ai/openai.provider';
import { disconnectPrisma } from '../infrastructure/db/prisma';
import { aiRepository } from '../modules/ai/ai.repository';
import { buildListingEmbeddingText } from '../modules/ai/embedding.utils';

async function main(): Promise<void> {
  if (!openAiProvider.isConfigured()) {
    logger.warn(
      'OPENAI_API_KEY is not configured. Skipping embedding backfill.'
    );
    return;
  }

  const batchSize = 50;
  let totalProcessed = 0;
  let totalFailed = 0;

  while (true) {
    const missing = await aiRepository.findListingsWithoutEmbeddings(batchSize);
    if (missing.length === 0) {
      break;
    }

    let batchSucceeded = 0;

    for (const listing of missing) {
      try {
        const text = buildListingEmbeddingText({
          title: listing.title,
          description: listing.description,
          priceCents: listing.price_cents,
          category: listing.category,
          condition: listing.condition,
        });

        const vector = await openAiProvider.createEmbedding(text);
        await aiRepository.updateListingEmbedding(listing.id, vector);
        totalProcessed += 1;
        batchSucceeded += 1;
      } catch (err: unknown) {
        totalFailed += 1;
        logger.error(
          { err, listingId: listing.id },
          'Failed to backfill embedding for listing'
        );
      }
    }

    // Stop if every item in this batch failed to avoid infinite loop
    if (batchSucceeded === 0) {
      break;
    }
  }

  logger.info(
    { totalProcessed, totalFailed },
    'Finished listing embedding backfill'
  );
}

main()
  .catch((err: unknown) => {
    logger.error({ err }, 'Embedding backfill script failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });