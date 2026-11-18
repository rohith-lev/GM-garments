# Phase 1 — Architecture & Design Plan

Project: GM Garments multi-category commerce store
Store: clothing, shoes, bags, accessories, yoga mats and related lifestyle products
Currency: INR, GST-inclusive, online payment only

---

## 1. Status and assumptions

Phase 1 is planning only. No application code has been generated yet.

Assumptions used throughout:

1. **Catalog model:** every sellable combination is a `ProductVariant` (size/colour). Price and stock live on the variant; a product exposes a price range.
2. **Offers:** automatic offers are evaluated per line, best eligible offer wins; one coupon may apply per order and can stack only when the offer is marked stackable. Every price is recalculated on the server at cart and checkout.
3. **Checkout auth:** customers may build a guest cart, but must complete OTP login before placing an order. Admin users use email + password with role-based access.
4. **Search:** PostgreSQL full-text search + `pg_trgm` initially. The search layer will be behind an adapter so Meilisearch can be added without changing UI/domain code.
5. **Images:** Cloudinary signed uploads, WebP delivery at three widths, blur placeholders stored with the image.
6. **Runtime:** Node runtime for Prisma, Razorpay webhooks, PDFs and cron endpoints. No edge-only database access.
7. **Deployment target:** one Next.js app + PostgreSQL. Background work is handled by protected cron route handlers until volume warrants a queue.

No questions are blocking Phase 2. Client-provided credentials and legal/GST data are listed in the delivery section at the end.

---

## 2. Architecture decisions

| Area | Decision |
| --- | --- |
| Framework | Next.js App Router, TypeScript strict, React Server Components |
| Mutations | Route handlers under `/api`, shared Zod schemas, typed service layer |
| Reads | Server components + Prisma queries; no client-side price authority |
| Validation | Zod at every request boundary and in service inputs |
| Auth | Custom opaque-session auth: customer OTP, admin email/password (Argon2id) |
| Roles | `CUSTOMER`, `STAFF`, `MANAGER`, `OWNER`; permission checks in layouts and every admin API |
| Database | PostgreSQL 16 + Prisma; integer paise for money |
| Search | PostgreSQL FTS + trigram typo tolerance + exact SKU lookup |
| Caching | ISR / `unstable_cache` with tags; admin mutations call `revalidateTag` |
| Payments | Razorpay server-side orders, signature verification, idempotent webhooks |
| Stock | `Inventory` (on hand + reserved), `StockReservation` with 15-minute expiry |
| Offers | One `Offer` table for automatic promotions and coupons; typed targets via join tables |
| Media | Cloudinary public IDs, generated WebP URLs, signed admin uploads |
| CSS | Tailwind + CSS custom-property design tokens only |
| UI primitives | Radix + custom styling; one icon set (Lucide); Embla carousel |
| Money | `Int` paise; never floating point for prices |
| Error model | Typed `{ ok, data | error }` responses; stable error codes |
| Observability | Structured server logs, audit log; add Sentry only if client supplies DSN |

### Pricing authority

- Card, product page, cart, checkout and payment all call the same server-side quote engine.
- The client never submits a price, discount, shipping amount or total.
- The server validates variant active state, stock, offer eligibility, coupon limits and pincode serviceability.
- Checkout re-quotes the cart and places the order in one serializable transaction with stock reservation.
- Money is always rounded to paise; line-level discount remainders are allocated deterministically.

### Offer evaluation

- Automatic offer eligibility: active flag, date window, target match, minimum cart/quantity, usage limits.
- One best automatic offer is applied per line. Tie-break: priority, then larger discount, then newest offer.
- BXGY: eligible units are sorted by effective unit price; discount is applied to the cheapest qualifying units and represented as a line discount.
- Coupon: validated after line discounts; one coupon per order. Coupons may stack only if `stackable = true`.
- Free shipping: applied as an order-level discount and never allowed to make shipping negative.
- `OrderDiscount` stores every applied amount for audit, invoices, refunds and usage counts.
- Active offer metadata is cached and invalidated by admin changes; final eligibility is always checked at checkout.

### Stock reservation

1. `place-order` transaction checks inventory availability.
2. Rows are locked with `SELECT ... FOR UPDATE`; `reserved` is incremented.
3. `StockReservation` expires after 15 minutes.
4. Payment success consumes the reservation: `onHand -= qty`, `reserved -= qty`, movement recorded.
5. Failed/expired order releases the reservation: `reserved -= qty`.
6. A protected cron endpoint and order lookup both repair expired reservations idempotently.
7. Last-unit contention is resolved by the database transaction, not application timing.

### Security baseline

- Opaque session token stored hashed (SHA-256); cookie is `HttpOnly`, `Secure`, `SameSite=Lax`.
- OTP: 6 digits, hashed at rest, 5-minute expiry, 5 attempts, 30-second resend cooldown, per-identifier and per-IP limits.
- Admin passwords Argon2id. Admin sessions shorter-lived than customer sessions.
- Same-origin check on mutating route handlers; no state-changing GET.
- Rate-limit table for auth, OTP, coupon validation, checkout and payment endpoints.
- Every admin API independently checks role + permission; UI hiding is not authorization.
- No card data stored. Razorpay payment metadata only: payment ID, order ID, method, amount, status.
- Webhooks verified with raw body signature and deduplicated by provider event ID.
- Audit log for price, stock, order, refund, offer, role and settings changes.
- Output escaping through React; no `dangerouslySetInnerHTML` for user content. CSP/XSS headers configured in Next config.

---

## 3. Folder structure

```text
.
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   │   ├── 0001_init/
│   │   │   └── migration.sql
│   │   ├── 0002_search_indexes/
│   │   │   └── migration.sql       # pg_trgm, unaccent, tsvector, GIN indexes
│   │   ├── 0003_constraints/
│   │   │   └── migration.sql       # inventory checks, target checks, sequences
│   │   └── ...
│   └── seed.ts                     # 1,000 realistic products + categories/brands/offers
├── public/
│   ├── icons/
│   ├── payment/
│   └── favicon/
├── scripts/
│   ├── generate-seed-images.ts
│   ├── create-invoice-sequence.ts
│   └── check-env.ts
├── src/
│   ├── app/
│   │   ├── (storefront)/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                       # Home
│   │   │   ├── c/[slug]/page.tsx              # Category listing
│   │   │   ├── search/page.tsx                # Search results
│   │   │   ├── product/[slug]/page.tsx        # Product detail
│   │   │   ├── offers/[slug]/page.tsx         # Offer landing
│   │   │   ├── offers/page.tsx                # All current offers
│   │   │   ├── cart/page.tsx
│   │   │   ├── checkout/
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── address/page.tsx
│   │   │   │   ├── summary/page.tsx
│   │   │   │   └── payment/page.tsx
│   │   │   ├── order/
│   │   │   │   ├── success/[number]/page.tsx
│   │   │   │   ├── failed/[number]/page.tsx
│   │   │   │   └── pending/[number]/page.tsx
│   │   │   ├── account/
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── page.tsx
│   │   │   │   ├── addresses/page.tsx
│   │   │   │   ├── wishlist/page.tsx
│   │   │   │   └── orders/
│   │   │   │       ├── page.tsx
│   │   │   │       └── [number]/page.tsx
│   │   │   ├── policies/[slug]/page.tsx
│   │   │   ├── contact/page.tsx
│   │   │   └── wishlist/page.tsx
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── login/verify/page.tsx
│   │   ├── admin/
│   │   │   ├── layout.tsx                    # guard + AdminShell
│   │   │   ├── page.tsx                      # dashboard
│   │   │   ├── products/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── new/page.tsx
│   │   │   │   └── [id]/edit/page.tsx
│   │   │   ├── categories/page.tsx
│   │   │   ├── brands/page.tsx
│   │   │   ├── banners/page.tsx
│   │   │   ├── offers/page.tsx
│   │   │   ├── coupons/page.tsx
│   │   │   ├── orders/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [number]/page.tsx
│   │   │   ├── payments/page.tsx
│   │   │   ├── customers/page.tsx
│   │   │   ├── inventory/page.tsx
│   │   │   ├── reviews/page.tsx
│   │   │   ├── imports/page.tsx
│   │   │   ├── settings/page.tsx
│   │   │   ├── roles/page.tsx
│   │   │   └── audit-log/page.tsx
│   │   ├── design-system/page.tsx            # dev-only component catalogue
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   │   ├── otp/request/route.ts
│   │   │   │   ├── otp/verify/route.ts
│   │   │   │   ├── session/route.ts
│   │   │   │   └── logout/route.ts
│   │   │   ├── admin/
│   │   │   │   ├── auth/login/route.ts
│   │   │   │   ├── auth/logout/route.ts
│   │   │   │   ├── products/...
│   │   │   │   ├── categories/...
│   │   │   │   ├── offers/...
│   │   │   │   ├── orders/...
│   │   │   │   ├── refunds/...
│   │   │   │   └── ...                        # one folder per admin module
│   │   │   ├── search/suggestions/route.ts
│   │   │   ├── cart/route.ts
│   │   │   ├── cart/items/[id]/route.ts
│   │   │   ├── cart/coupon/route.ts
│   │   │   ├── cart/merge/route.ts
│   │   │   ├── checkout/quote/route.ts
│   │   │   ├── checkout/place-order/route.ts
│   │   │   ├── payments/create/route.ts
│   │   │   ├── payments/verify/route.ts
│   │   │   ├── webhooks/razorpay/route.ts
│   │   │   ├── orders/[number]/cancel/route.ts
│   │   │   ├── orders/[number]/retry-payment/route.ts
│   │   │   ├── orders/[number]/invoice/route.ts
│   │   │   ├── account/addresses/...
│   │   │   └── cron/
│   │   │       ├── release-expired-reservations/route.ts
│   │   │       └── reconcile-payments/route.ts
│   │   ├── layout.tsx
│   │   ├── not-found.tsx
│   │   ├── error.tsx
│   │   ├── global-error.tsx
│   │   ├── sitemap.ts
│   │   ├── robots.ts
│   │   └── manifest.ts
│   ├── components/
│   │   ├── ui/                         # primitives, no business logic
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── textarea.tsx
│   │   │   ├── select.tsx
│   │   │   ├── checkbox.tsx
│   │   │   ├── radio.tsx
│   │   │   ├── quantity-stepper.tsx
│   │   │   ├── badge.tsx
│   │   │   ├── chip.tsx
│   │   │   ├── price.tsx
│   │   │   ├── rating-pill.tsx
│   │   │   ├── skeleton.tsx
│   │   │   ├── drawer.tsx
│   │   │   ├── bottom-sheet.tsx
│   │   │   ├── modal.tsx
│   │   │   ├── tabs.tsx
│   │   │   ├── accordion.tsx
│   │   │   ├── toast.tsx
│   │   │   ├── breadcrumb.tsx
│   │   │   ├── pagination.tsx
│   │   │   ├── empty-state.tsx
│   │   │   └── error-state.tsx
│   │   ├── layout/
│   │   │   ├── header.tsx
│   │   │   ├── header-search.tsx
│   │   │   ├── category-nav.tsx
│   │   │   ├── mega-menu.tsx
│   │   │   ├── mobile-category-drawer.tsx
│   │   │   ├── footer.tsx
│   │   │   └── container.tsx
│   │   ├── home/
│   │   │   ├── hero-carousel.tsx
│   │   │   ├── category-strip.tsx
│   │   │   ├── deals-row.tsx
│   │   │   ├── countdown.tsx
│   │   │   ├── category-section.tsx
│   │   │   ├── promo-tiles.tsx
│   │   │   └── trending-grid.tsx
│   │   ├── catalog/
│   │   │   ├── product-card.tsx
│   │   │   ├── product-row.tsx
│   │   │   ├── product-grid.tsx
│   │   │   ├── result-toolbar.tsx
│   │   │   ├── filter-sidebar.tsx
│   │   │   ├── filter-group.tsx
│   │   │   ├── filter-sheet.tsx
│   │   │   ├── active-filters.tsx
│   │   │   └── sort-tabs.tsx
│   │   ├── product/
│   │   │   ├── gallery.tsx
│   │   │   ├── image-zoom.tsx
│   │   │   ├── variant-picker.tsx
│   │   │   ├── delivery-check.tsx
│   │   │   ├── offers-box.tsx
│   │   │   ├── specifications.tsx
│   │   │   ├── reviews.tsx
│   │   │   ├── sticky-buy-bar.tsx
│   │   │   └── notify-me.tsx
│   │   ├── cart/
│   │   │   ├── cart-line.tsx
│   │   │   ├── price-summary.tsx
│   │   │   ├── coupon-field.tsx
│   │   │   └── checkout-steps.tsx
│   │   ├── checkout/
│   │   │   ├── address-form.tsx
│   │   │   ├── address-card.tsx
│   │   │   ├── payment-methods.tsx
│   │   │   ├── razorpay-pay-button.tsx
│   │   │   └── order-summary.tsx
│   │   ├── account/
│   │   │   ├── account-nav.tsx
│   │   │   ├── otp-form.tsx
│   │   │   ├── order-timeline.tsx
│   │   │   └── order-card.tsx
│   │   └── admin/
│   │       ├── admin-shell.tsx
│   │       ├── sidebar.tsx
│   │       ├── data-table.tsx
│   │       ├── bulk-action-bar.tsx
│   │       ├── column-picker.tsx
│   │       ├── confirm-dialog.tsx
│   │       ├── unsaved-changes-guard.tsx
│   │       ├── image-uploader.tsx
│   │       ├── sortable-image-grid.tsx
│   │       ├── csv-import-wizard.tsx
│   │       ├── status-badge.tsx
│   │       └── stat-card.tsx
│   ├── lib/
│   │   ├── db.ts
│   │   ├── env.ts
│   │   ├── auth/
│   │   │   ├── session.ts
│   │   │   ├── otp.ts
│   │   │   ├── password.ts
│   │   │   ├── permissions.ts
│   │   │   └── admin-guard.ts
│   │   ├── pricing/
│   │   │   ├── quote.ts
│   │   │   ├── money.ts
│   │   │   └── tax.ts
│   │   ├── offers/
│   │   │   ├── engine.ts
│   │   │   ├── targets.ts
│   │   │   ├── coupons.ts
│   │   │   └── cache.ts
│   │   ├── catalog/
│   │   │   ├── products.ts
│   │   │   ├── categories.ts
│   │   │   ├── variants.ts
│   │   │   ├── inventory.ts
│   │   │   └── search.ts
│   │   ├── cart/
│   │   │   ├── cart.ts
│   │   │   └── merge.ts
│   │   ├── checkout/
│   │   │   ├── place-order.ts
│   │   │   └── reservations.ts
│   │   ├── payments/
│   │   │   ├── razorpay.ts
│   │   │   ├── verify.ts
│   │   │   ├── webhook.ts
│   │   │   └── refunds.ts
│   │   ├── orders/
│   │   │   ├── orders.ts
│   │   │   ├── status.ts
│   │   │   ├── invoice.ts
│   │   │   └── returns.ts
│   │   ├── admin/
│   │   │   ├── audit.ts
│   │   │   ├── bulk-import.ts
│   │   │   ├── bulk-export.ts
│   │   │   └── analytics.ts
│   │   ├── media/
│   │   │   ├── cloudinary.ts
│   │   │   └── urls.ts
│   │   ├── notifications/
│   │   │   ├── email.ts
│   │   │   ├── sms.ts
│   │   │   └── templates.ts
│   │   ├── security/
│   │   │   ├── rate-limit.ts
│   │   │   ├── origin.ts
│   │   │   └── csrf.ts
│   │   ├── cache/
│   │   │   ├── tags.ts
│   │   │   └── revalidate.ts
│   │   ├── seo/
│   │   │   ├── metadata.ts
│   │   │   └── json-ld.ts
│   │   ├── validation/
│   │   │   ├── auth.ts
│   │   │   ├── catalog.ts
│   │   │   ├── offer.ts
│   │   │   ├── cart.ts
│   │   │   ├── checkout.ts
│   │   │   └── admin.ts
│   │   └── utils/
│   │       ├── cn.ts
│   │       ├── dates.ts
│   │       ├── ids.ts
│   │       └── result.ts
│   ├── styles/
│   │   ├── globals.css
│   │   └── tokens.css
│   ├── types/
│   │   ├── api.ts
│   │   ├── catalog.ts
│   │   ├── offers.ts
│   │   └── orders.ts
│   └── middleware.ts
├── .env.example
├── components.json                 # shadcn/Radix config if used
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── README.md
```

### Route rules

- Public catalog URLs are clean and stable: `/c/[category-slug]`, `/product/[slug]`, `/offers/[slug]`.
- Filters, sort and page live in search params, never in local-only state.
- `/admin` is never indexed and is protected at layout and API levels.
- `/design-system` is rendered only when `NODE_ENV !== "production"` or `ALLOW_DESIGN_SYSTEM=1`.
- Cart and checkout pages are dynamic. Home, category and product pages are cached with tag invalidation.

---

## 4. Prisma schema

The schema below is the Phase 2 source of truth. It has been validated with `prisma validate` against Prisma 6.19.0. The final schema may receive additive fields during later phases, but no model is expected to be removed.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  CUSTOMER
  STAFF
  MANAGER
  OWNER
}

enum SessionKind {
  CUSTOMER
  ADMIN
}

enum OtpChannel {
  SMS
  EMAIL
}

enum OtpPurpose {
  LOGIN
  VERIFY_CONTACT
}

enum AddressType {
  HOME
  WORK
  OTHER
}

enum ProductStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}

enum BannerPlacement {
  HOME_HERO
  HOME_PROMO
  MEGA_MENU
  OFFER_PAGE
}

enum OfferKind {
  AUTOMATIC
  COUPON
}

enum DiscountType {
  PERCENT
  FLAT
  BUY_X_GET_Y
  FREE_SHIPPING
}

enum CartStatus {
  ACTIVE
  CONVERTED
  ABANDONED
}

enum OrderStatus {
  PENDING_PAYMENT
  PAYMENT_FAILED
  EXPIRED
  PAID
  PACKED
  SHIPPED
  OUT_FOR_DELIVERY
  DELIVERED
  CANCELLED
  RETURN_REQUESTED
  RETURNED
  REFUNDED
}

enum PaymentProvider {
  RAZORPAY
}

enum PaymentStatus {
  CREATED
  AUTHORIZED
  CAPTURED
  FAILED
  CANCELLED
  REFUNDED
  PARTIALLY_REFUNDED
}

enum RefundStatus {
  REQUESTED
  PROCESSING
  PROCESSED
  FAILED
}

enum ReservationStatus {
  ACTIVE
  CONSUMED
  RELEASED
  EXPIRED
}

enum StockMovementType {
  PURCHASE
  ORDER_RESERVED
  ORDER_RELEASED
  SALE
  RETURN
  ADJUSTMENT
  IMPORT
}

enum ReviewStatus {
  PENDING
  APPROVED
  REJECTED
}

enum ReturnStatus {
  REQUESTED
  APPROVED
  REJECTED
  RECEIVED
  COMPLETED
}

enum DiscountKind {
  ITEM
  COUPON
  SHIPPING
}

enum WebhookStatus {
  RECEIVED
  PROCESSED
  IGNORED
  FAILED
}

enum NotificationChannel {
  EMAIL
  SMS
}

enum NotificationStatus {
  QUEUED
  SENT
  FAILED
}

model User {
  id              String    @id @default(cuid())
  name            String?
  email           String?   @unique
  phone           String?   @unique
  passwordHash    String?
  role            Role      @default(CUSTOMER)
  isActive        Boolean   @default(true)
  emailVerifiedAt DateTime?
  phoneVerifiedAt DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  sessions          Session[]
  addresses         Address[]
  carts             Cart[]
  orders            Order[]
  wishlist          WishlistItem[]
  reviews           Review[]            @relation("ReviewAuthor")
  moderatedReviews  Review[]            @relation("ReviewModerator")
  createdBanners    Banner[]            @relation("BannerCreator")
  createdOffers     Offer[]             @relation("OfferCreator")
  auditLogs         AuditLog[]
  statusChanges     OrderStatusHistory[] @relation("OrderStatusChanger")
  initiatedRefunds  Refund[]            @relation("RefundInitiator")
  notifications     Notification[]
  returnRequests    ReturnRequest[]

  @@index([role, isActive])
}

model Session {
  id         String      @id @default(cuid())
  tokenHash  String      @unique
  kind       SessionKind
  userId     String
  user       User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt  DateTime
  ipHash     String?
  userAgent  String?
  createdAt  DateTime    @default(now())
  lastUsedAt DateTime    @default(now())

  @@index([userId, expiresAt])
  @@index([expiresAt])
}

model OtpCode {
  id         String     @id @default(cuid())
  identifier String
  channel    OtpChannel
  purpose    OtpPurpose
  codeHash   String
  attempts   Int        @default(0)
  expiresAt  DateTime
  consumedAt DateTime?
  ipHash     String?
  createdAt  DateTime   @default(now())

  @@index([identifier, purpose, createdAt])
  @@index([expiresAt])
}

model Address {
  id        String      @id @default(cuid())
  userId    String
  user      User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  fullName  String
  phone     String
  line1     String
  line2     String?
  city      String
  state     String
  pinCode   String
  type      AddressType @default(HOME)
  isDefault Boolean     @default(false)
  deletedAt DateTime?
  createdAt DateTime    @default(now())
  updatedAt DateTime    @updatedAt

  @@index([userId, deletedAt])
  @@index([userId, isDefault])
}

model Category {
  id                String   @id @default(cuid())
  parentId          String?
  parent            Category? @relation("CategoryTree", fields: [parentId], references: [id], onDelete: Restrict)
  children          Category[] @relation("CategoryTree")
  name              String
  slug              String   @unique
  path              String   @unique
  description       String?  @db.Text
  iconName          String?
  imagePublicId     String?
  promoImagePublicId String?
  promoLinkUrl      String?
  position          Int      @default(0)
  isActive          Boolean  @default(true)
  showInNav         Boolean  @default(true)
  metaTitle         String?
  metaDescription   String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  products      Product[]
  offerTargets  OfferCategory[]

  @@index([parentId, position])
  @@index([isActive, showInNav, position])
  @@index([path])
}

model Brand {
  id          String   @id @default(cuid())
  name        String
  slug        String   @unique
  logoPublicId String?
  description String?  @db.Text
  position    Int      @default(0)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  products     Product[]
  offerTargets OfferBrand[]

  @@index([isActive, position])
}

model Product {
  id                String        @id @default(cuid())
  categoryId        String
  category          Category      @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  brandId           String?
  brand             Brand?        @relation(fields: [brandId], references: [id], onDelete: SetNull)
  name              String
  slug              String        @unique
  description       String?       @db.Text
  highlights        String[]      @default([])
  specifications    Json?
  searchText        String?       @db.Text
  searchVector      Unsupported("tsvector")?
  hsnCode           String?
  gstRate           Int           @default(5)
  countryOfOrigin   String        @default("India")
  status            ProductStatus @default(DRAFT)
  isFeatured        Boolean       @default(false)
  isTrending        Boolean       @default(false)
  minPricePaise     Int           @default(0)
  maxPricePaise     Int           @default(0)
  maxMrpPaise       Int           @default(0)
  inStock           Boolean       @default(false)
  totalStock        Int           @default(0)
  ratingAvg         Float         @default(0)
  ratingCount       Int           @default(0)
  soldCount         Int           @default(0)
  publishedAt       DateTime?
  createdAt         DateTime      @default(now())
  updatedAt         DateTime      @updatedAt

  variants      ProductVariant[]
  images        ProductImage[]
  tags          ProductTag[]
  reviews       Review[]
  wishlist      WishlistItem[]
  orderItems    OrderItem[]
  offerTargets  OfferProduct[]

  @@index([categoryId, status, minPricePaise])
  @@index([brandId, status])
  @@index([status, isTrending, soldCount])
  @@index([status, isFeatured, createdAt])
  @@index([status, inStock, minPricePaise])
  @@index([status, ratingAvg])
  @@index([createdAt])
  @@index([minPricePaise])
}

model ProductVariant {
  id         String   @id @default(cuid())
  productId  String
  product    Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  sku        String   @unique
  size       String?
  sizeOrder  Int      @default(0)
  colorName  String?
  colorHex   String?
  pricePaise Int
  mrpPaise   Int
  isActive   Boolean  @default(true)
  position   Int      @default(0)
  weightGrams Int?
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  inventory        Inventory?
  images           ProductImage[]
  cartItems        CartItem[]
  orderItems       OrderItem[]
  stockMovements   StockMovement[]
  reservations     StockReservation[]

  @@index([productId, isActive, position])
  @@index([pricePaise])
}

model ProductImage {
  id           String         @id @default(cuid())
  productId    String
  product      Product        @relation(fields: [productId], references: [id], onDelete: Cascade)
  variantId    String?
  variant      ProductVariant? @relation(fields: [variantId], references: [id], onDelete: SetNull)
  publicId     String
  format       String         @default("webp")
  width        Int
  height       Int
  blurDataUrl  String?
  dominantHex  String?
  altText      String
  position     Int            @default(0)
  isPrimary    Boolean        @default(false)
  createdAt    DateTime       @default(now())

  @@index([productId, position])
  @@index([variantId])
}

model Inventory {
  id                String   @id @default(cuid())
  variantId         String   @unique
  variant           ProductVariant @relation(fields: [variantId], references: [id], onDelete: Cascade)
  onHand            Int      @default(0)
  reserved          Int      @default(0)
  lowStockThreshold Int      @default(5)
  updatedAt         DateTime @updatedAt

  @@index([onHand])
}

model StockMovement {
  id            String            @id @default(cuid())
  variantId     String
  variant       ProductVariant    @relation(fields: [variantId], references: [id], onDelete: Cascade)
  type          StockMovementType
  quantity      Int
  referenceType String?
  referenceId   String?
  note          String?
  actorId       String?
  createdAt     DateTime          @default(now())

  @@index([variantId, createdAt])
  @@index([referenceType, referenceId])
}

model StockReservation {
  id         String            @id @default(cuid())
  variantId  String
  variant    ProductVariant    @relation(fields: [variantId], references: [id], onDelete: Cascade)
  orderId    String
  order      Order             @relation(fields: [orderId], references: [id], onDelete: Cascade)
  quantity   Int
  status     ReservationStatus @default(ACTIVE)
  expiresAt  DateTime
  consumedAt DateTime?
  releasedAt DateTime?
  createdAt  DateTime          @default(now())

  @@unique([orderId, variantId])
  @@index([status, expiresAt])
  @@index([variantId])
}

model Tag {
  id        String   @id @default(cuid())
  name      String
  slug      String   @unique
  createdAt DateTime @default(now())

  products     ProductTag[]
  offerTargets OfferTag[]

  @@index([name])
}

model ProductTag {
  productId String
  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  tagId     String
  tag       Tag     @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([productId, tagId])
  @@index([tagId])
}

model Cart {
  id         String     @id @default(cuid())
  userId     String?
  user       User?      @relation(fields: [userId], references: [id], onDelete: SetNull)
  token      String?    @unique
  status     CartStatus @default(ACTIVE)
  couponCode String?
  expiresAt  DateTime?
  createdAt  DateTime   @default(now())
  updatedAt  DateTime   @updatedAt

  items CartItem[]

  @@index([userId, status])
  @@index([status, expiresAt])
}

model CartItem {
  id        String   @id @default(cuid())
  cartId    String
  cart      Cart     @relation(fields: [cartId], references: [id], onDelete: Cascade)
  variantId String
  variant   ProductVariant @relation(fields: [variantId], references: [id], onDelete: Cascade)
  quantity  Int      @default(1)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([cartId, variantId])
  @@index([variantId])
}

model WishlistItem {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())

  @@unique([userId, productId])
  @@index([productId])
}

model Order {
  id              String      @id @default(cuid())
  number          String      @unique
  userId          String
  user            User        @relation(fields: [userId], references: [id], onDelete: Restrict)
  status          OrderStatus @default(PENDING_PAYMENT)
  currency        String      @default("INR")
  mrpTotalPaise   Int
  subtotalPaise   Int
  itemDiscountPaise Int       @default(0)
  couponDiscountPaise Int     @default(0)
  shippingPaise   Int         @default(0)
  taxPaise        Int         @default(0)
  totalPaise      Int
  couponCode      String?
  email           String
  phone           String
  shippingAddress Json
  billingAddress  Json?
  customerNote    String?
  internalNote    String?
  reservedUntil   DateTime?
  paidAt          DateTime?
  packedAt        DateTime?
  shippedAt       DateTime?
  deliveredAt     DateTime?
  cancelledAt     DateTime?
  cancelReason    String?
  trackingNumber  String?
  trackingUrl     String?
  carrier         String?
  idempotencyKey  String?     @unique
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt

  items         OrderItem[]
  discounts     OrderDiscount[]
  statusHistory OrderStatusHistory[]
  payments      Payment[]
  refunds       Refund[]
  reservations  StockReservation[]
  returnRequests ReturnRequest[]
  invoice       Invoice?

  @@index([userId, createdAt])
  @@index([status, createdAt])
  @@index([createdAt])
  @@index([reservedUntil, status])
}

model OrderItem {
  id                String  @id @default(cuid())
  orderId           String
  order             Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  productId         String?
  product           Product? @relation(fields: [productId], references: [id], onDelete: SetNull)
  variantId         String?
  variant           ProductVariant? @relation(fields: [variantId], references: [id], onDelete: SetNull)
  productName       String
  brandName         String?
  variantLabel      String
  sku               String
  imageUrl          String
  hsnCode           String?
  quantity          Int
  unitPricePaise    Int
  unitMrpPaise      Int
  lineDiscountPaise Int     @default(0)
  taxRate           Int
  taxPaise          Int
  totalPaise        Int

  discounts OrderDiscount[]
  review    Review?
  returnItems ReturnItem[]

  @@index([orderId])
  @@index([productId])
  @@index([variantId])
}

model OrderDiscount {
  id          String       @id @default(cuid())
  orderId     String
  order       Order        @relation(fields: [orderId], references: [id], onDelete: Cascade)
  orderItemId String?
  orderItem   OrderItem?   @relation(fields: [orderItemId], references: [id], onDelete: Cascade)
  offerId     String?
  offer       Offer?       @relation(fields: [offerId], references: [id], onDelete: SetNull)
  kind        DiscountKind
  title       String
  code        String?
  amountPaise Int
  createdAt   DateTime     @default(now())

  @@index([orderId])
  @@index([offerId])
  @@index([code])
}

model OrderStatusHistory {
  id          String      @id @default(cuid())
  orderId     String
  order       Order       @relation(fields: [orderId], references: [id], onDelete: Cascade)
  fromStatus  OrderStatus?
  toStatus    OrderStatus
  note        String?
  changedById String?
  changedBy   User?       @relation("OrderStatusChanger", fields: [changedById], references: [id], onDelete: SetNull)
  createdAt   DateTime    @default(now())

  @@index([orderId, createdAt])
}

model Payment {
  id                String          @id @default(cuid())
  orderId           String
  order             Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  provider          PaymentProvider
  providerOrderId   String          @unique
  providerPaymentId String?         @unique
  amountPaise       Int
  currency          String          @default("INR")
  status            PaymentStatus   @default(CREATED)
  method            String?
  signatureVerified Boolean         @default(false)
  failureCode       String?
  failureReason     String?
  capturedAt        DateTime?
  createdAt         DateTime        @default(now())
  updatedAt         DateTime        @updatedAt

  refunds Refund[]

  @@index([orderId, createdAt])
  @@index([status, createdAt])
}

model Refund {
  id               String        @id @default(cuid())
  orderId          String
  order            Order         @relation(fields: [orderId], references: [id], onDelete: Restrict)
  paymentId        String
  payment          Payment       @relation(fields: [paymentId], references: [id], onDelete: Restrict)
  returnRequestId  String?
  returnRequest    ReturnRequest? @relation(fields: [returnRequestId], references: [id], onDelete: SetNull)
  amountPaise      Int
  reason           String
  status           RefundStatus  @default(REQUESTED)
  providerRefundId String?       @unique
  initiatedById    String?
  initiatedBy      User?         @relation("RefundInitiator", fields: [initiatedById], references: [id], onDelete: SetNull)
  processedAt      DateTime?
  failureReason    String?
  createdAt        DateTime      @default(now())
  updatedAt        DateTime      @updatedAt

  @@index([orderId, createdAt])
  @@index([status, createdAt])
}

model ReturnRequest {
  id          String       @id @default(cuid())
  orderId     String
  order       Order        @relation(fields: [orderId], references: [id], onDelete: Restrict)
  userId      String
  user        User         @relation(fields: [userId], references: [id], onDelete: Restrict)
  status      ReturnStatus @default(REQUESTED)
  reason      String
  description String?
  requestedAt DateTime     @default(now())
  approvedAt  DateTime?
  receivedAt  DateTime?
  completedAt DateTime?

  items   ReturnItem[]
  refunds Refund[]

  @@index([orderId])
  @@index([userId, requestedAt])
  @@index([status, requestedAt])
}

model ReturnItem {
  id              String        @id @default(cuid())
  returnRequestId String
  returnRequest   ReturnRequest @relation(fields: [returnRequestId], references: [id], onDelete: Cascade)
  orderItemId     String
  orderItem       OrderItem     @relation(fields: [orderItemId], references: [id], onDelete: Restrict)
  quantity        Int

  @@unique([returnRequestId, orderItemId])
}

model Invoice {
  id        String   @id @default(cuid())
  orderId   String   @unique
  order     Order    @relation(fields: [orderId], references: [id], onDelete: Restrict)
  number    String   @unique
  issuedAt  DateTime @default(now())
  gstin     String?
  pdfUrl    String?
  createdAt DateTime @default(now())
}

model Banner {
  id                    String          @id @default(cuid())
  title                 String
  placement             BannerPlacement
  desktopImagePublicId  String?
  mobileImagePublicId   String?
  altText               String
  linkUrl               String?
  startsAt              DateTime?
  endsAt                DateTime?
  isActive              Boolean         @default(true)
  position              Int             @default(0)
  createdById           String?
  createdBy             User?           @relation("BannerCreator", fields: [createdById], references: [id], onDelete: SetNull)
  createdAt             DateTime        @default(now())
  updatedAt             DateTime        @updatedAt

  @@index([placement, isActive, position])
  @@index([startsAt, endsAt])
}

model Offer {
  id                     String       @id @default(cuid())
  kind                   OfferKind
  type                   DiscountType
  title                  String
  slug                   String       @unique
  description            String?      @db.Text
  code                   String?      @unique
  valuePercent           Int?
  valuePaise             Int?
  maxDiscountPaise       Int?
  minCartPaise           Int?
  minQuantity            Int?
  buyQuantity            Int?
  getQuantity            Int?
  getPercentOff          Int?
  maxUses                Int?
  maxUsesPerUser         Int?
  usedCount              Int          @default(0)
  appliesToAll           Boolean      @default(false)
  stackable              Boolean      @default(false)
  priority               Int          @default(0)
  showCountdown          Boolean      @default(false)
  desktopImagePublicId   String?
  mobileImagePublicId    String?
  bannerAlt              String?
  linkUrl                String?
  ctaLabel               String?
  terms                  String?      @db.Text
  startsAt               DateTime
  endsAt                 DateTime?
  isActive               Boolean      @default(true)
  createdById            String?
  createdBy              User?        @relation("OfferCreator", fields: [createdById], references: [id], onDelete: SetNull)
  createdAt              DateTime     @default(now())
  updatedAt              DateTime     @updatedAt

  categories   OfferCategory[]
  brands       OfferBrand[]
  products     OfferProduct[]
  tags         OfferTag[]
  orderDiscounts OrderDiscount[]

  @@index([kind, isActive, startsAt, endsAt, priority])
  @@index([type, isActive])
}

model OfferCategory {
  offerId    String
  categoryId String
  offer      Offer    @relation(fields: [offerId], references: [id], onDelete: Cascade)
  category   Category @relation(fields: [categoryId], references: [id], onDelete: Cascade)

  @@id([offerId, categoryId])
  @@index([categoryId])
}

model OfferBrand {
  offerId String
  brandId String
  offer   Offer @relation(fields: [offerId], references: [id], onDelete: Cascade)
  brand   Brand @relation(fields: [brandId], references: [id], onDelete: Cascade)

  @@id([offerId, brandId])
  @@index([brandId])
}

model OfferProduct {
  offerId   String
  productId String
  offer     Offer   @relation(fields: [offerId], references: [id], onDelete: Cascade)
  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@id([offerId, productId])
  @@index([productId])
}

model OfferTag {
  offerId String
  tagId   String
  offer   Offer @relation(fields: [offerId], references: [id], onDelete: Cascade)
  tag     Tag   @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([offerId, tagId])
  @@index([tagId])
}

model Review {
  id                 String       @id @default(cuid())
  productId          String
  product            Product      @relation(fields: [productId], references: [id], onDelete: Cascade)
  userId             String
  user               User         @relation("ReviewAuthor", fields: [userId], references: [id], onDelete: Cascade)
  orderItemId        String?      @unique
  orderItem          OrderItem?   @relation(fields: [orderItemId], references: [id], onDelete: SetNull)
  rating             Int
  title              String?
  body               String?      @db.Text
  status             ReviewStatus @default(PENDING)
  isVerifiedPurchase Boolean      @default(false)
  adminReply         String?      @db.Text
  moderatedById      String?
  moderatedBy        User?        @relation("ReviewModerator", fields: [moderatedById], references: [id], onDelete: SetNull)
  moderatedAt        DateTime?
  createdAt          DateTime     @default(now())
  updatedAt          DateTime     @updatedAt

  @@unique([userId, productId])
  @@index([productId, status, createdAt])
  @@index([status, createdAt])
}

model DeliveryPincode {
  id                String   @id @default(cuid())
  pinCode           String   @unique
  city              String
  state             String
  estimatedDaysMin  Int      @default(3)
  estimatedDaysMax  Int      @default(7)
  isActive          Boolean  @default(true)
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  @@index([isActive, pinCode])
}

model Setting {
  key         String   @id
  group       String
  value       Json
  isPublic    Boolean  @default(false)
  updatedById String?
  updatedAt   DateTime @updatedAt

  @@index([group])
}

model AuditLog {
  id         String   @id @default(cuid())
  actorId    String?
  actor      User?    @relation(fields: [actorId], references: [id], onDelete: SetNull)
  action     String
  entityType String
  entityId   String?
  before     Json?
  after      Json?
  ipHash     String?
  userAgent  String?
  createdAt  DateTime @default(now())

  @@index([actorId, createdAt])
  @@index([entityType, entityId, createdAt])
  @@index([createdAt])
}

model WebhookEvent {
  id          String        @id @default(cuid())
  provider    String
  eventId     String
  eventType   String
  payload     Json
  status      WebhookStatus @default(RECEIVED)
  attempts    Int           @default(1)
  error       String?
  processedAt DateTime?
  receivedAt  DateTime      @default(now())

  @@unique([provider, eventId])
  @@index([status, receivedAt])
}

model Notification {
  id                String              @id @default(cuid())
  userId            String?
  user              User?               @relation(fields: [userId], references: [id], onDelete: SetNull)
  channel           NotificationChannel
  type              String
  to                String
  subject           String?
  payload           Json?
  status            NotificationStatus  @default(QUEUED)
  providerMessageId String?
  error             String?
  sentAt            DateTime?
  createdAt         DateTime            @default(now())

  @@index([status, createdAt])
  @@index([userId, createdAt])
}

model RateLimitBucket {
  key         String   @id
  windowStart DateTime
  count       Int      @default(0)
  expiresAt   DateTime

  @@index([expiresAt])
}
```

### Custom SQL migrations (not expressible in Prisma)

- `CREATE EXTENSION IF NOT EXISTS pg_trgm;`
- `CREATE EXTENSION IF NOT EXISTS unaccent;`
- Generated `products.search_vector` from `search_text`, weighted for name/brand/tags.
- GIN index on `search_vector`; trigram indexes on product name, search text and variant SKU.
- Check constraints: `inventory.on_hand >= 0`, `inventory.reserved >= 0`, `inventory.on_hand >= inventory.reserved`, `order_items.quantity > 0`, `reviews.rating BETWEEN 1 AND 5`.
- Offer target validation: an offer must be storewide or have at least one target; no target type mismatches.
- Invoice number sequence and order-number sequence.
- Partial indexes for active offers/banners and low-stock inventory.
- Default settings and a singleton store-profile row are added by seed, not by schema defaults.

---

## 5. ER summary

### Identity and access

```text
User 1 ─── N Session
User 1 ─── N Address
User 1 ─── N Cart
User 1 ─── N Order
User 1 ─── N WishlistItem ─── 1 Product
User 1 ─── N Review ─── 1 Product
OtpCode is standalone, keyed by normalized phone/email
AuditLog N ─── 1 User (actor, optional)
```

### Catalog

```text
Category 1 ─── N Category (self-referencing tree)
Category 1 ─── N Product
Brand 1 ─── N Product
Product 1 ─── N ProductVariant
Product 1 ─── N ProductImage ─── 0..1 ProductVariant
Product 1 ─── N ProductTag ─── 1 Tag
ProductVariant 1 ─── 1 Inventory
ProductVariant 1 ─── N StockMovement
ProductVariant 1 ─── N StockReservation ─── N Order
```

### Commerce

```text
Cart 1 ─── N CartItem ─── 1 ProductVariant
Order 1 ─── N OrderItem (snapshot of product, variant, price and tax)
Order 1 ─── N OrderDiscount (item/coupon/shipping)
Order 1 ─── N Payment
Payment 1 ─── N Refund
Order 1 ─── N ReturnRequest 1 ─── N ReturnItem
Order 1 ─── 1 Invoice
Order 1 ─── N OrderStatusHistory
```

### Merchandising and operations

```text
Offer 1 ─── N OfferCategory / OfferBrand / OfferProduct / OfferTag
Offer 0..1 ─── N OrderDiscount (usage and audit)
Banner is scheduled/placement-based and has no category FK
Setting, DeliveryPincode, WebhookEvent, Notification, RateLimitBucket are standalone operational tables
```

### Important cardinality rules

- A product has at least one variant to be publishable.
- A variant has exactly one inventory row, created with the variant.
- An order item always snapshots price, tax and address; later catalog edits cannot alter an order.
- A payment attempt belongs to exactly one order; retries create additional payment attempts.
- A refund belongs to a payment and may link to a return request.
- A review requires a delivered order item to be marked verified, but moderation is independent.
- Coupons are `Offer` rows with `kind = COUPON` and a non-null unique code.
- A banner is display-only; its target is a validated storefront URL, not a foreign key.
- One offer can target many categories, brands, products or tags.

---

## 6. Design tokens

Tokens live in `src/styles/tokens.css` and are mapped into Tailwind theme variables. Components may only use tokens, never literal hex or arbitrary spacing.

### Colour palette

| Token | Value | Usage |
| --- | --- | --- |
| `--color-black` | `#111111` | Header, footer, primary dark CTA, text |
| `--color-white` | `#FFFFFF` | Surfaces, cards, text on black |
| `--color-gold` | `#C9A227` | Borders, icons, headings on black, focus accents |
| `--color-gold-dark` | `#A67F0A` | Hover borders, accessible focus ring on light |
| `--color-yellow` | `#FFC107` | Primary CTA background, offers |
| `--color-yellow-light` | `#FFF4CC` | Selected state, subtle offer background |
| `--color-page` | `#F5F5F2` | Page background |
| `--color-border` | `#E5E5E0` | 1px borders, dividers |
| `--color-muted` | `#6B6B66` | Secondary text (5.36:1 on white) |
| `--color-success` | `#1E8E3E` | Success icons/fills |
| `--color-success-text` | `#157A33` | Success text and discount % (5.44:1 on white) |
| `--color-error` | `#D93025` | Errors, destructive actions (4.77:1 on white) |

**Accessibility note:** the supplied `#1E8E3E` is 4.21:1 on white and fails WCAG AA for normal text. It is retained for icons/fills. A derived semantic token `success-text` (`#157A33`, 5.44:1) is used for discount percentages and success text. Gold is never used as text on white. The 2px focus ring uses `gold-dark` on light surfaces and `gold` on black surfaces so the non-text focus indicator reaches 3:1.

### Typography

- Family: Inter variable, fallback system sans. No second family.
- Scale: 12, 14, 16, 18, 20, 24, 32 px.
- Body: 14px desktop, 16px inside mobile form inputs to prevent iOS zoom.
- Product name: 14px, 2 lines max, `line-clamp-2`.
- Price: 16–20px, weight 700.
- Headings: 20/24/32, weight 600–700, tight line-height.
- All-caps only for small labels/badges; no letter-spacing decoration beyond 0.04em.

### Spacing, shape, elevation

```css
:root {
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --space-16: 64px;

  --radius-control: 4px;
  --radius-card: 4px;
  --radius-pill: 999px;

  --border-width: 1px;
  --shadow-overlay: 0 1px 3px rgba(0, 0, 0, 0.08);

  --duration-fast: 150ms;
  --duration-base: 200ms;
  --duration-slow: 250ms;
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);

  --header-height-mobile: 56px;
  --header-height-desktop: 64px;
  --container-max: 1280px;
  --touch-target: 44px;
}
```

- Spacing uses the 4px grid; layout rhythm uses 8/12/16/24/32.
- Cards, inputs and buttons: 4px radius. Chips and badges: 999px.
- 1px borders only. The single shadow token is used only on dropdowns, sheets, modals and sticky bars.
- No gradients, glass, parallax, floating shapes or large shadows.

### Responsive and layout tokens

| Token | Value |
| --- | --- |
| Page gutter mobile | 12px |
| Page gutter desktop | 24px |
| Content max width | 1280px |
| Product grid | 2 cols (mobile), 3 (768), 4 (1024), 5 (1280) |
| Featured category grid | 2 / 3 / 6 columns |
| Home hero desktop | 16:5 |
| Home hero mobile | 4:3, separate asset |
| Product image | 1:1, `object-contain`, reserved aspect ratio |
| Touch target | 44px minimum |
| Breakpoints | 640, 768, 1024, 1280, 1536 |

### Motion

- Only: carousel slide, drawer/sheet slide, dropdown fade, skeleton shimmer, button press, cart-icon bump.
- 150–250ms, `ease-out`.
- `prefers-reduced-motion: reduce` disables autoplay, shimmer and transforms; all content remains reachable.
- No animation for layout, colour transitions beyond hover/focus, or decorative effects.

### Tailwind/token contract

- Semantic colour names only: `bg-surface`, `text-ink`, `border-line`, `bg-primary`, `text-on-primary`, etc.
- No `#hex` in components, no `style={{ color }}` except dynamic variant swatches (stored in DB).
- No arbitrary `mt-[13px]`; use the token scale.
- One `focus-visible` mixin/utility shared by all interactive primitives.

---

## 7. Component inventory

Every interactive component must implement default, hover, focus-visible (2px gold ring), active, disabled and, where applicable, loading states. Touch targets are at least 44px.

### Required primitives

| Component | Variants / notes |
| --- | --- |
| `Button` | primary (yellow/black text), dark (black/white), outline, ghost, icon; sm/md/lg; loading spinner + disabled; press scale 0.98 |
| `Input` | label, hint, error, leading/trailing icon; 16px on mobile |
| `Select` | native-first accessible select or Radix listbox; searchable variant for admin |
| `Checkbox` | Radix, indeterminate, label + description |
| `Radio` | Radix, card and inline variants |
| `QuantityStepper` | min/max/disabled, loading lock, 44px controls |
| `Badge` | offer (black/yellow), discount (green), low-stock, new, out-of-stock, status |
| `Price` | selling, struck MRP, % off, savings; sizes sm/md/lg |
| `RatingPill` | value + count; star icon |
| `ProductCard` | 1:1 image, hover second image, wishlist, brand, 2-line name, price, rating, tag; whole card link; out-of-stock |
| `ProductRow` | horizontal scroll/reduced-motion-safe, arrows on desktop, snap on touch |
| `Chip` | removable, selected, filter count |
| `FilterGroup` | collapsible, counts, search inside large lists |
| `Drawer` | left/right, focus trap, escape, scroll lock |
| `BottomSheet` | mobile filters, sort, variant details; drag handle not required |
| `Modal` | confirmations, size chart, image zoom |
| `Tabs` | underline/pill; URL-driven where appropriate |
| `Accordion` | product details, FAQ, admin form sections |
| `Toast` | success/error/info, region aria-live, auto-dismiss with pause |
| `Skeleton` | card, row, banner, table, product grid, PDP, admin table |
| `Breadcrumb` | semantic nav, current page |
| `Pagination` | numbered + prev/next; disabled/loading; URL-driven |
| `EmptyState` | icon, message, primary action, suggestions |
| `ErrorState` | retry, support link, error code |

### Layout and storefront

- `Header`, `HeaderSearch`, `LiveSuggestions`, `RecentSearches`, `CategoryNav`, `MegaMenu`, `MobileCategoryDrawer`, `Footer`, `Container`.
- `HeroCarousel` (Embla, autoplay 4.5s, pause on hover/touch, arrows, dots, swipe, reserved aspect ratio, first slide priority).
- `CategoryStrip`, `DealsRow`, `Countdown`, `CategorySection`, `PromoTiles`, `TrendingGrid`.
- `OfferBanner`, `OfferGrid`, `CountdownBadge`.

### Catalog and product detail

- `ProductGrid`, `ResultToolbar`, `SortTabs`, `FilterSidebar`, `FilterSheet`, `ActiveFilters`, `ResultCount`.
- `ProductGallery`, `ImageZoom`, `VariantPicker`, `SizeSelector`, `ColorSwatches`, `SizeChartLink`.
- `DeliveryCheck`, `OffersBox`, `Specifications`, `Highlights`, `ReviewsSummary`, `ReviewCard`, `ReviewForm`.
- `StickyBuyBar` (Add to Cart + Buy Now on mobile), `NotifyMe`.

### Cart, checkout, account

- `CartLine`, `PriceSummary`, `CouponField`, `CheckoutSteps`.
- `AddressForm`, `AddressCard`, `AddressPicker`, `PaymentMethods`, `RazorpayPayButton`, `SecurePaymentNote`, `OrderSummary`.
- `OtpForm`, `AccountNav`, `OrderCard`, `OrderTimeline`, `OrderDetail`, `InvoiceButton`, `CancelOrderDialog`, `ReturnRequestForm`.
- `WishlistButton`, `WishlistGrid`, `ProfileForm`.

### Admin

- `AdminShell`, `Sidebar`, `Topbar`, `Breadcrumbs`.
- `DataTable` (sticky header, server-side search/sort/filter/page, column visibility, row selection, compact density).
- `BulkActionBar`, `ColumnPicker`, `FilterBar`, `SortMenu`, `ConfirmDialog`, `UnsavedChangesGuard`.
- `ImageUploader`, `SortableImageGrid`, `ImagePreview`, `CsvImportWizard`, `ImportErrorTable`, `ExportButton`.
- `OfferForm`, `BannerForm` with live hero preview, `ScheduleFields`, `ProductPicker`, `VariantEditor`, `StockEditor`.
- `StatCard`, `MiniChart` (CSS/SVG only, no chart library), `LowStockTable`, `FailedPaymentsTable`.
- `StatusBadge`, `PaymentStatusBadge`, `RoleBadge`, `AuditLogTable`.

### Design-system page

`/design-system` is a dev-only catalogue showing:

- Every colour token with contrast ratios.
- Type scale and spacing scale.
- Every component in all states, including loading/disabled/empty/error.
- Keyboard focus demonstration and reduced-motion note.
- Product card, price, badges and a sample listing row for density review.
- A visual regression checklist at 360, 768 and 1280px.

---

## 8. Admin roles and permissions

| Capability | Staff | Manager | Owner |
| --- | --- | --- | --- |
| Orders: view, pack, ship, add tracking | Yes | Yes | Yes |
| Refunds: initiate | No | Yes | Yes |
| Returns: approve/receive | Yes | Yes | Yes |
| Inventory: adjust stock | Yes | Yes | Yes |
| Products: create/edit/publish | No | Yes | Yes |
| Categories/brands | No | Yes | Yes |
| Banners/offers/coupons | No | Yes | Yes |
| Bulk import/export | No | Yes | Yes |
| Customers: view | No | Yes | Yes |
| Reviews: moderate | Yes | Yes | Yes |
| Payments: view/export | No | Yes | Yes |
| Settings: store/shipping/tax | No | No | Yes |
| Roles and permissions | No | No | Yes |
| Audit log | No | No | Yes |

- Every admin page and every admin API re-checks permissions server-side.
- Destructive actions require a confirm dialog and are written to the audit log.
- Impersonation is intentionally not included.

---

## 9. Key database indexes and scale plan

Already in the schema:

- Product: category + status + price; brand + status; status + stock + price; trending; featured; rating; created_at.
- Variant: product + active + position; price.
- Orders: user + created; status + created; reservation expiry.
- Payments and refunds: order + created; status + created.
- Offers: kind + active + schedule + priority.
- Categories: parent + position; active nav; path.
- Inventory: on hand, with a raw partial index for low-stock queries.
- Full-text and trigram indexes added by migration.

Scale decisions:

- Server-side pagination only, 24 products per page.
- Listing queries use `select` projections; never load full product graphs into grids.
- Denormalized `minPricePaise`, `inStock`, `ratingAvg`, `ratingCount` and `soldCount` keep cards fast.
- Search/filter facet counts are computed with scoped aggregate queries; no full-catalog JS filtering.
- Home and category data cached by tags; admin writes invalidate affected tags.
- Image URLs generate three WebP widths and blur placeholders; never serve originals to the storefront.
- Seed script creates 1,000 products across categories, variants, stock, images, banners, offers and reviews; designed to handle 5,000+.
- Query plans reviewed with `EXPLAIN ANALYZE` in Phase 3 before UI work is accepted.

---

## 10. API and data-flow outline

### Storefront

- `GET /api/search/suggestions?q=` — debounced, returns categories, brands, product previews and recent searches.
- `POST /api/cart/items` — add variant; merges guest cart after login.
- `PATCH /api/cart/items/[id]` — quantity; revalidates stock and limits.
- `POST /api/cart/coupon` / `DELETE` — validate or remove coupon.
- `POST /api/checkout/quote` — authoritative totals for the checkout UI.
- `POST /api/checkout/place-order` — transaction: validate, reserve stock, create PENDING_PAYMENT order.
- `POST /api/payments/create` — create/reuse Razorpay order server-side.
- `POST /api/payments/verify` — verify checkout signature; confirm order and stock.
- `POST /api/webhooks/razorpay` — raw-body signature verification, idempotency, confirms payment even if the browser tab closes.
- `POST /api/orders/[number]/retry-payment` — allowed only for failed/expired eligible orders.
- `POST /api/orders/[number]/cancel` — pre-shipment cancellation, release/refund flow.
- `POST /api/orders/[number]/return` — return request with item quantities.
- `GET /api/orders/[number]/invoice` — streamed PDF, ownership checked.
- `GET /api/cron/release-expired-reservations` — `CRON_SECRET` protected.
- `GET /api/cron/reconcile-payments` — razorpay reconciliation and failed webhook recovery.

### Admin

All admin endpoints live under `/api/admin/*`, use the admin session guard, validate Zod schemas, record audit entries and revalidate storefront tags. Key groups: products, variants, inventory, categories, brands, banners, offers, coupons, orders, refunds, payments, customers, reviews, imports, settings, roles and audit log.

### Order status flow

```text
PENDING_PAYMENT ── paid ──> PAID ──> PACKED ──> SHIPPED ──> OUT_FOR_DELIVERY ──> DELIVERED
        │                     │          │
        ├─ fail ─> PAYMENT_FAILED        └─ cancel ─> CANCELLED ─> REFUNDED (if paid)
        └─ timeout ─> EXPIRED

DELIVERED ──> RETURN_REQUESTED ──> RETURNED ──> REFUNDED
```

Transitions are service-enforced; invalid transitions are rejected and surfaced as typed errors.

---

## 11. Phase 2 implementation checklist

1. Scaffold Next.js App Router, strict TypeScript, Tailwind, ESLint, Prettier.
2. Add `src/styles/tokens.css` and map tokens into Tailwind; create the dev-only design-system page.
3. Build the base primitives in `components/ui` with all required states and accessibility tests.
4. Add Prisma schema, initial migration, custom SQL migrations and seed skeleton.
5. Add environment validation with Zod and `.env.example`.
6. Implement customer OTP auth, admin email/password auth, sessions, roles and permission guards.
7. Add request helpers, result envelope, rate limiting, origin checks and audit foundation.
8. Add root layouts, error/not-found pages and empty shell routes for storefront/admin.
9. Run Prisma validate/generate, type-check, lint and production build.
10. Stop and report, then wait for “continue” before catalog backend phase.

No storefront catalog UI, offers engine, cart, payments or admin modules will be implemented in Phase 2.

---

## 12. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Offer/price drift between card, PDP, cart and checkout | Single server-side quote engine; checkout always re-quotes; no prices accepted from client |
| Razorpay webhook missed or duplicated | Raw signature verification, `WebhookEvent` uniqueness, idempotent payment transitions, reconciliation cron |
| Hole-in-stock race on the last unit | Serializable transaction + `SELECT FOR UPDATE`, reservation rows, DB checks |
| OTP abuse and SMS cost | Hashed OTPs, attempt limits, resend cooldown, per-IP/per-identifier rate limits, provider budget alert |
| Full-text search typo quality at 5,000 products | `pg_trgm` fallback; search adapter boundary allows Meilisearch without UI changes |
| Admin bulk import corrupting catalog | Dry-run import, row-level error report, transaction per batch, downloadable template, audit log |
| Image payload hurting Lighthouse | Cloudinary transformations, WebP/AVIF, 3 widths, blur placeholders, reserved aspect ratios |
| GST invoice compliance | Invoice snapshot + sequence, seller GSTIN/legal details required from client before launch |
| Large admin scope slipping | Phase 7 built after storefront/payments are stable; reuse DataTable and form primitives |
| Custom auth security mistakes | Battle-tested primitives, opaque hashed sessions, strict cookies, origin checks, rate limits, tests |
| Migration drift from raw search columns | Keep unsupported column in schema, document raw migrations, verify with `prisma migrate diff` |
| Discount rounding disputes | Integer paise, deterministic proportional allocation, stored line/tax/discount breakdown |

### Inputs needed from client before production launch

- Razorpay key ID/secret, webhook secret and merchant account activation.
- Cloudinary cloud name/API key/API secret.
- SMS/WhatsApp OTP provider and credentials, sender ID/DLT registration.
- Transactional email provider and verified sender domain.
- Logo, brand assets, hero/desktop/mobile banner artwork.
- Seller legal name, address, GSTIN, support phone/email and policy copy.
- Product sheet with categories, SKUs, sizes, colours, prices, stock and images.
- Shipping rules, serviceable pincodes, return windows and refund policy.
- Admin user emails and role assignments.
