-- This is an empty migration.

-- pgvector HNSW index for fast approximate nearest-neighbor cosine similarity search
CREATE INDEX IF NOT EXISTS "listings_embedding_hnsw_idx"
ON "listings"
USING hnsw ("embedding" vector_cosine_ops);