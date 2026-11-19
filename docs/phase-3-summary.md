# Phase 3 — Catalog backend

Status: complete. `pnpm typecheck`, `pnpm lint` and `pnpm build` pass, and the catalog
API suites pass against a running server.

## What was built

### Storefront catalog reads
- `GET /api/catalog/products` — paginated listing (24/page by default) with category
  (including descendants), brand, size, colour, tag, price, in-stock and featured
  filters, plus `relevance | price-asc | price-desc | newest | rating | popular` sorting.
- `GET /api/catalog/products/[slug]` — published product with variants, per-variant
  availability, images (3 widths), breadcrumbs, specs, tags and related products.
- `GET /api/catalog/categories` — nested nav tree with published product counts.
- `GET /api/catalog/brands` — brand and tag lists with counts for filter facets.
- `GET /api/search/suggestions?q=` — products, categories and brands, rate-limited per IP.

### Search adapter
- `src/lib/catalog/search.ts` exposes a `SearchAdapter` interface; the Postgres
  implementation combines `tsvector` full-text ranking, trigram similarity and ILIKE
  fallbacks. Relevance paging uses up to 500 ranked ids so pagination stays exact for
  the filtered set. Swapping in Meilisearch only means implementing this interface.

### Admin catalog management
- Categories: list, create, rename/re-slug, move, activate, delete (blocked while
  children or products exist). Slug changes cascade the descendant `path` prefix.
- Brands: list, create, update, delete (blocked while products reference the brand).
- Products: list with search/status/category filters, create with nested variants,
  inventory rows and tags, edit, publish/archive, delete only when no order or cart
  history exists.
- Variants: create, edit (SKU, size, colour, price, MRP, active), delete (blocked on
  order history, active carts or the last remaining variant). SKUs are generated and
  collision-checked when not supplied.
- Inventory: `DELTA`/`SET` adjustments with a `StockMovement` ledger entry and audit log.
- Images: add (primary handling, optional variant link), edit alt/position/primary,
  delete (promotes the next image), and best-effort Cloudinary removal.
- Uploads: `POST /api/admin/uploads/sign` returns Cloudinary signed-upload fields, so the
  browser uploads directly and the API secret stays on the server.

### Denormalisation
`src/lib/catalog/aggregates.ts` recomputes `minPricePaise`, `maxPricePaise`, `maxMrpPaise`,
`totalStock`, `inStock` and `searchText` after every variant, inventory or product change;
the database trigger then refreshes `searchVector`. Rating and sold-count recalculators
are ready for the reviews/orders phases.

### Validation and safety
- Zod schemas for every catalog write, including MRP ≥ price, positive quantities,
  hex colours and pagination bounds.
- All mutating admin routes enforce `catalog.manage` or `inventory.manage`, same-origin
  checks, Zod validation and audit logging.
- Public routes expose only `PUBLISHED` products; drafts 404.

## Files
- `src/lib/catalog/{queries,search,admin,aggregates,serializers,slug,media}.ts`
- `src/lib/validation/catalog.ts`
- `src/lib/admin/actor.ts`
- `src/app/api/catalog/**`, `src/app/api/search/suggestions/route.ts`
- `src/app/api/admin/{categories,brands,products,variants,images,uploads}/**`
- `tests/e2e/slice1-catalog.test.ts`

## Data
The seed already provides 12 categories (5 roots / 7 children), 8 brands, 6 banners,
8 offers and 1,000 published products with 2–3 variants, inventory and 3 images each.
Without Cloudinary credentials, image URLs fall back to the bundled placeholders.

## How to run
```bash
pnpm db:deploy && pnpm db:seed
pnpm dev
pnpm test:unit        # seed + auth + pricing invariants, no server needed
pnpm test             # same unit suite (CI entry point)
pnpm test:e2e         # builds nothing, starts `next start` on :3100, runs
                      # slice0-foundation + slice1-catalog, then shuts down
```

`pnpm test:e2e` needs a prior `pnpm build`. To run the suites against an already
running server instead: `TEST_APP_URL=http://localhost:3000 npx tsx --test tests/e2e/slice1-catalog.test.ts`.

## Query plans (EXPLAIN ANALYZE)
- Category + price listing: `Product_categoryId_status_minPricePaise_idx` bitmap scan,
  334 rows scanned in ~3 ms.
- FTS "shirt": GIN `Product_search_vector_idx` bitmap scan when the planner is not
  favouring a sequential scan (156 matches, ~32 ms cold with `enable_seqscan=off`).
- Both are well inside budget at 1,000 products; re-check at 10k+ with `ANALYZE`.

## Risks and limitations
- **Image uploads need Cloudinary credentials.** Until they are set, the signing
  endpoint returns `503 UPLOADS_UNAVAILABLE` and storefront images use placeholders.
- **Relevance search caps at 500 ranked matches.** Fine for launch, but very broad
  single-word queries will page through at most 500 results; replace the Postgres
  adapter when that matters.
- **Facet counts are not computed yet.** The listing supports every filter the UI needs;
  per-facet counts arrive with the Phase 4 filter UI (scoped aggregate queries).
- **No tag-based cache invalidation yet.** Pages are dynamic until Phase 4 introduces
  cached storefront reads and `revalidateTag` on admin writes.
- **No bulk import/export.** The plan schedules it with the admin modules.
- **A parallel Slice 0 test suite and expanded seed already exist in the repo**; its
  type errors were fixed here without changing behaviour, and all 26 tests pass.
