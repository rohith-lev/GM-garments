import { PrismaClient, Role, BannerPlacement, OfferKind, DiscountType, ProductStatus, AddressType, OrderStatus, type Prisma } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const settings: Array<{
  key: string;
  group: string;
  value: Prisma.InputJsonValue;
  isPublic?: boolean;
}> = [
  { key: "store.name", group: "store", value: "GM Garments", isPublic: true },
  { key: "store.currency", group: "store", value: "INR", isPublic: true },
  { key: "store.country", group: "store", value: "India", isPublic: true },
  { key: "store.gstIncluded", group: "tax", value: true, isPublic: true },
  { key: "shipping.freeAbovePaise", group: "shipping", value: 99900, isPublic: true },
  { key: "shipping.flatRatePaise", group: "shipping", value: 4900, isPublic: true },
  { key: "orders.reservationMinutes", group: "orders", value: 15 },
  { key: "returns.windowDays", group: "returns", value: 7, isPublic: true },
  { key: "payments.provider", group: "payments", value: "RAZORPAY" },
  { key: "payments.codEnabled", group: "payments", value: false },
];

async function main() {
  // 0. Ensure PostgreSQL extensions
  try {
    await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS pg_trgm;`);
  } catch (err) {
    console.warn("Could not enable pg_trgm extension automatically:", err);
  }

  console.info("--> Seeding store settings...");
  for (const setting of settings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      create: {
        key: setting.key,
        group: setting.group,
        value: setting.value,
        isPublic: setting.isPublic ?? false,
      },
      update: {
        group: setting.group,
        value: setting.value,
        isPublic: setting.isPublic ?? false,
      },
    });
  }

  // 1. Admin (OWNER)
  console.info("--> Seeding Admin User (Owner)...");
  const email = (process.env.SEED_ADMIN_EMAIL || "owner@gmgarments.local").trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "ChangeMe-Phase2!123";
  const name = process.env.SEED_ADMIN_NAME?.trim() || "Store Owner";

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  const adminUser = await prisma.user.upsert({
    where: { email },
    create: {
      id: "usr_admin_owner",
      name,
      email,
      phone: "+919800000001",
      role: Role.OWNER,
      isActive: true,
      emailVerifiedAt: new Date(),
      phoneVerifiedAt: new Date(),
      passwordHash,
    },
    update: {
      name,
      role: Role.OWNER,
      isActive: true,
      emailVerifiedAt: new Date(),
      passwordHash,
    },
  });

  // 2. Customers (2 customers)
  console.info("--> Seeding 2 Customer Users...");
  const cust1 = await prisma.user.upsert({
    where: { email: "aarav.sharma@example.com" },
    create: {
      id: "usr_cust_aarav",
      name: "Aarav Sharma",
      email: "aarav.sharma@example.com",
      phone: "+919876543210",
      role: Role.CUSTOMER,
      isActive: true,
      phoneVerifiedAt: new Date(),
      emailVerifiedAt: new Date(),
    },
    update: {
      name: "Aarav Sharma",
      phone: "+919876543210",
      isActive: true,
    },
  });

  await prisma.address.deleteMany({ where: { userId: cust1.id } });
  await prisma.address.create({
    data: {
      id: "addr_cust_aarav_1",
      userId: cust1.id,
      fullName: "Aarav Sharma",
      phone: "+919876543210",
      line1: "Flat 402, Green Glen Layout, Bellandur",
      line2: "Outer Ring Road",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560103",
      type: AddressType.HOME,
      isDefault: true,
    },
  });

  const cust2 = await prisma.user.upsert({
    where: { email: "priya.patel@example.com" },
    create: {
      id: "usr_cust_priya",
      name: "Priya Patel",
      email: "priya.patel@example.com",
      phone: "+919876543211",
      role: Role.CUSTOMER,
      isActive: true,
      phoneVerifiedAt: new Date(),
      emailVerifiedAt: new Date(),
    },
    update: {
      name: "Priya Patel",
      phone: "+919876543211",
      isActive: true,
    },
  });

  await prisma.address.deleteMany({ where: { userId: cust2.id } });
  await prisma.address.create({
    data: {
      id: "addr_cust_priya_1",
      userId: cust2.id,
      fullName: "Priya Patel",
      phone: "+919876543211",
      line1: "B-201, Shanti Heights, Powai",
      line2: "Hiranandani Gardens",
      city: "Mumbai",
      state: "Maharashtra",
      pinCode: "400076",
      type: AddressType.HOME,
      isDefault: true,
    },
  });

  // 3. Serviceable Delivery Pincodes
  console.info("--> Seeding Delivery Pincodes...");
  const pincodes = [
    { pinCode: "641601", city: "Tirupur", state: "Tamil Nadu", estimatedDaysMin: 1, estimatedDaysMax: 2 },
    { pinCode: "641602", city: "Tirupur", state: "Tamil Nadu", estimatedDaysMin: 1, estimatedDaysMax: 2 },
    { pinCode: "641603", city: "Tirupur", state: "Tamil Nadu", estimatedDaysMin: 1, estimatedDaysMax: 2 },
    { pinCode: "638313", city: "Erode", state: "Tamil Nadu", estimatedDaysMin: 1, estimatedDaysMax: 2 },
    { pinCode: "638001", city: "Erode", state: "Tamil Nadu", estimatedDaysMin: 1, estimatedDaysMax: 2 },
    { pinCode: "641001", city: "Coimbatore", state: "Tamil Nadu", estimatedDaysMin: 1, estimatedDaysMax: 2 },
    { pinCode: "560103", city: "Bengaluru", state: "Karnataka", estimatedDaysMin: 2, estimatedDaysMax: 4 },
    { pinCode: "400076", city: "Mumbai", state: "Maharashtra", estimatedDaysMin: 2, estimatedDaysMax: 4 },
    { pinCode: "110001", city: "New Delhi", state: "Delhi", estimatedDaysMin: 3, estimatedDaysMax: 5 },
    { pinCode: "600001", city: "Chennai", state: "Tamil Nadu", estimatedDaysMin: 2, estimatedDaysMax: 4 },
    { pinCode: "500001", city: "Hyderabad", state: "Telangana", estimatedDaysMin: 2, estimatedDaysMax: 4 },
    { pinCode: "700001", city: "Kolkata", state: "West Bengal", estimatedDaysMin: 3, estimatedDaysMax: 6 },
  ];
  for (const pin of pincodes) {
    await prisma.deliveryPincode.upsert({
      where: { pinCode: pin.pinCode },
      create: { ...pin, isActive: true },
      update: { ...pin, isActive: true },
    });
  }

  // 4. Brands (8 realistic brands)
  console.info("--> Seeding Brands...");
  const brandsData = [
    { id: "brd_gm_sig", name: "GM Signature", slug: "gm-signature", description: "Flagship premium cotton & ethnic menswear", position: 0 },
    { id: "brd_aerosport", name: "AeroSport", slug: "aerosport", description: "High-performance moisture-wicking activewear", position: 1 },
    { id: "brd_zenflex", name: "ZenFlex Studio", slug: "zenflex-studio", description: "Eco-friendly yoga mats, apparel and mindfulness props", position: 2 },
    { id: "brd_urbanvogue", name: "UrbanVogue", slug: "urbanvogue", description: "Contemporary street-smart western wear and denim", position: 3 },
    { id: "brd_stridepro", name: "StridePro", slug: "stridepro", description: "Ergonomic running shoes, trainers and footwear", position: 4 },
    { id: "brd_trailcraft", name: "TrailCraft", slug: "trailcraft", description: "Durable tactical backpacks, duffels and travel bags", position: 5 },
    { id: "brd_kora", name: "Kora Basics", slug: "kora-basics", description: "100% breathable organic linen and cotton everyday wear", position: 6 },
    { id: "brd_pulse", name: "Pulse Active", slug: "pulse-active", description: "Technical gym wear, training shorts and compression gear", position: 7 },
  ];
  for (const b of brandsData) {
    await prisma.brand.upsert({
      where: { slug: b.slug },
      create: { ...b, isActive: true },
      update: { ...b, isActive: true },
    });
  }

  // 5. 12 Categories (nested tree: 5 roots, 7 children)
  console.info("--> Seeding 12 Categories (Nested Hierarchy)...");
  const rootCategories = [
    { id: "cat_men", name: "Men's Fashion", slug: "men", path: "/men", position: 0, description: "Men's shirts, t-shirts, trousers, and denim" },
    { id: "cat_women", name: "Women's Fashion", slug: "women", path: "/women", position: 1, description: "Women's western wear, ethnic kurtis, dresses, and pants" },
    { id: "cat_activewear", name: "Activewear & Fitness", slug: "activewear-fitness", path: "/activewear-fitness", position: 2, description: "Gym wear, sports gear, yoga mats and accessories" },
    { id: "cat_footwear", name: "Footwear", slug: "footwear", path: "/footwear", position: 3, description: "Men's and women's athletic shoes, sneakers and casual slides" },
    { id: "cat_bags", name: "Bags & Luggage", slug: "bags-luggage", path: "/bags-luggage", position: 4, description: "Backpacks, duffel bags, gym sacks, and travel organizers" },
  ];

  for (const c of rootCategories) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      create: { ...c, isActive: true, showInNav: true },
      update: { ...c, isActive: true, showInNav: true },
    });
  }

  const subCategories = [
    { id: "cat_men_tshirts", parentId: "cat_men", name: "Men's T-Shirts & Polos", slug: "men-t-shirts", path: "/men/t-shirts", position: 0, description: "Classic crew necks, henleys, and textured polo shirts" },
    { id: "cat_men_shirts", parentId: "cat_men", name: "Men's Formal & Casual Shirts", slug: "men-shirts", path: "/men/shirts", position: 1, description: "Crisp cotton formal shirts and relaxed linen casuals" },
    { id: "cat_men_jeans", parentId: "cat_men", name: "Men's Jeans & Trousers", slug: "men-jeans-trousers", path: "/men/jeans-trousers", position: 2, description: "Slim fit stretch denim, chinos, and tailored trousers" },
    { id: "cat_women_tops", parentId: "cat_women", name: "Women's Tops & Tees", slug: "women-tops-tees", path: "/women/tops-tees", position: 0, description: "Trending graphic tees, crop tops, and button-down shirts" },
    { id: "cat_women_dresses", parentId: "cat_women", name: "Women's Dresses & Kurtis", slug: "women-dresses-kurtis", path: "/women/dresses-kurtis", position: 1, description: "A-line floral dresses, printed anarkalis, and midi outfits" },
    { id: "cat_yoga_mats", parentId: "cat_activewear", name: "Yoga Mats & Props", slug: "yoga-mats-props", path: "/activewear-fitness/yoga-mats-props", position: 0, description: "Anti-slip TPE yoga mats, cork blocks, and stretching straps" },
    { id: "cat_gym_wear", parentId: "cat_activewear", name: "Gym & Sports Apparel", slug: "gym-sports-wear", path: "/activewear-fitness/gym-sports-wear", position: 1, description: "Dry-fit training shorts, stringers, sports bras, and joggers" },
  ];

  for (const sc of subCategories) {
    await prisma.category.upsert({
      where: { slug: sc.slug },
      create: { ...sc, isActive: true, showInNav: true },
      update: { ...sc, isActive: true, showInNav: true },
    });
  }

  // 6. Banners (6 banners: 4 HOME_HERO + 2 HOME_PROMO)
  console.info("--> Seeding 6 Banners...");
  const bannersData = [
    {
      id: "bnr_hero_festive",
      title: "Festive Gold Collection — Up to 50% Off",
      placement: BannerPlacement.HOME_HERO,
      altText: "Festive Gold Collection Banner",
      linkUrl: "/offers/festive-gold",
      position: 0,
      isActive: true,
      desktopImagePublicId: "banners/festive_gold_hero_desktop",
      mobileImagePublicId: "banners/festive_gold_hero_mobile",
      startsAt: new Date(Date.now() - 7 * 86400000),
      endsAt: new Date(Date.now() + 60 * 86400000),
    },
    {
      id: "bnr_hero_yoga",
      title: "ZenFlex Eco Mats & Props — Find Your True Flow",
      placement: BannerPlacement.HOME_HERO,
      altText: "Eco-friendly Yoga Mats Banner",
      linkUrl: "/category/yoga-mats-props",
      position: 1,
      isActive: true,
      desktopImagePublicId: "banners/zenflex_mats_hero_desktop",
      mobileImagePublicId: "banners/zenflex_mats_hero_mobile",
      startsAt: new Date(Date.now() - 14 * 86400000),
      endsAt: new Date(Date.now() + 45 * 86400000),
    },
    {
      id: "bnr_hero_active",
      title: "Urban Activewear Drop — Maximum Motion",
      placement: BannerPlacement.HOME_HERO,
      altText: "Urban Activewear Collection Banner",
      linkUrl: "/category/gym-sports-wear",
      position: 2,
      isActive: true,
      desktopImagePublicId: "banners/urban_active_hero_desktop",
      mobileImagePublicId: "banners/urban_active_hero_mobile",
      startsAt: new Date(Date.now() - 5 * 86400000),
      endsAt: new Date(Date.now() + 30 * 86400000),
    },
    {
      id: "bnr_hero_footwear",
      title: "StridePro Footwear — Built for the Sprint",
      placement: BannerPlacement.HOME_HERO,
      altText: "StridePro Athletic Footwear Banner",
      linkUrl: "/category/footwear",
      position: 3,
      isActive: true,
      desktopImagePublicId: "banners/stridepro_shoes_hero_desktop",
      mobileImagePublicId: "banners/stridepro_shoes_hero_mobile",
      startsAt: new Date(Date.now() - 2 * 86400000),
      endsAt: new Date(Date.now() + 40 * 86400000),
    },
    {
      id: "bnr_promo_backpacks",
      title: "TrailCraft Rugged Backpacks — Everyday Commute Ready",
      placement: BannerPlacement.HOME_PROMO,
      altText: "TrailCraft Rugged Backpacks Banner",
      linkUrl: "/category/bags-luggage",
      position: 0,
      isActive: true,
      desktopImagePublicId: "banners/trailcraft_promo_desktop",
      mobileImagePublicId: "banners/trailcraft_promo_mobile",
      startsAt: new Date(Date.now() - 10 * 86400000),
      endsAt: new Date(Date.now() + 90 * 86400000),
    },
    {
      id: "bnr_promo_coupon",
      title: "Flat ₹100 Off First Order — Code: WELCOME100",
      placement: BannerPlacement.HOME_PROMO,
      altText: "Welcome Offer ₹100 Off Banner",
      linkUrl: "/login",
      position: 1,
      isActive: true,
      desktopImagePublicId: "banners/welcome_promo_desktop",
      mobileImagePublicId: "banners/welcome_promo_mobile",
      startsAt: new Date(Date.now() - 30 * 86400000),
      endsAt: new Date(Date.now() + 180 * 86400000),
    },
  ];

  for (const b of bannersData) {
    await prisma.banner.upsert({
      where: { id: b.id },
      create: { ...b, createdById: adminUser.id },
      update: { ...b, createdById: adminUser.id },
    });
  }

  // 7. Offers (5 Automatic Offers + 3 Coupons)
  console.info("--> Seeding 5 Offers & 3 Coupons...");
  const offersData = [
    {
      id: "off_festive_gold",
      kind: OfferKind.AUTOMATIC,
      type: DiscountType.PERCENT,
      title: "Festive Gold 20% Off",
      slug: "festive-gold",
      description: "Get 20% discount on all GM Signature and festive collections",
      valuePercent: 20,
      maxDiscountPaise: 100000,
      minCartPaise: 149900,
      priority: 10,
      appliesToAll: false,
      startsAt: new Date(Date.now() - 7 * 86400000),
      endsAt: new Date(Date.now() + 60 * 86400000),
      isActive: true,
      categoryIds: ["cat_men", "cat_women"],
    },
    {
      id: "off_summer_active",
      kind: OfferKind.AUTOMATIC,
      type: DiscountType.PERCENT,
      title: "Activewear Special 15% Off",
      slug: "activewear-special",
      description: "15% off on all activewear and gym sports apparel",
      valuePercent: 15,
      maxDiscountPaise: 50000,
      minCartPaise: 99900,
      priority: 8,
      appliesToAll: false,
      startsAt: new Date(Date.now() - 5 * 86400000),
      endsAt: new Date(Date.now() + 45 * 86400000),
      isActive: true,
      categoryIds: ["cat_gym_wear", "cat_activewear"],
    },
    {
      id: "off_free_shipping",
      kind: OfferKind.AUTOMATIC,
      type: DiscountType.FREE_SHIPPING,
      title: "Free Express Shipping above ₹999",
      slug: "free-express-shipping",
      description: "Automatic free delivery nationwide for carts totaling ₹999 or more",
      minCartPaise: 99900,
      priority: 20,
      appliesToAll: true,
      startsAt: new Date(Date.now() - 30 * 86400000),
      endsAt: new Date(Date.now() + 365 * 86400000),
      isActive: true,
      categoryIds: [],
    },
    {
      id: "off_yoga_bxgy",
      kind: OfferKind.AUTOMATIC,
      type: DiscountType.BUY_X_GET_Y,
      title: "Buy 2 Get 1 Free on Yoga Props",
      slug: "buy-2-get-1-yoga",
      description: "Buy any 2 ZenFlex yoga accessories or mats and get 1 free",
      buyQuantity: 2,
      getQuantity: 1,
      getPercentOff: 100,
      priority: 6,
      appliesToAll: false,
      startsAt: new Date(Date.now() - 10 * 86400000),
      endsAt: new Date(Date.now() + 30 * 86400000),
      isActive: true,
      categoryIds: ["cat_yoga_mats"],
    },
    {
      id: "off_footwear_flat500",
      kind: OfferKind.AUTOMATIC,
      type: DiscountType.FLAT,
      title: "Flat ₹500 Off Premium Footwear",
      slug: "footwear-flat-500",
      description: "Instant ₹500 discount on cart value above ₹2,499 in footwear",
      valuePaise: 50000,
      minCartPaise: 249900,
      priority: 5,
      appliesToAll: false,
      startsAt: new Date(Date.now() - 3 * 86400000),
      endsAt: new Date(Date.now() + 30 * 86400000),
      isActive: true,
      categoryIds: ["cat_footwear"],
    },
    // 3 Coupons
    {
      id: "cpn_welcome100",
      kind: OfferKind.COUPON,
      type: DiscountType.FLAT,
      title: "Welcome Offer ₹100 Off",
      slug: "coupon-welcome-100",
      code: "WELCOME100",
      description: "Flat ₹100 off on your first order of ₹999 or more",
      valuePaise: 10000,
      minCartPaise: 99900,
      maxUsesPerUser: 1,
      priority: 15,
      appliesToAll: true,
      startsAt: new Date(Date.now() - 30 * 86400000),
      endsAt: new Date(Date.now() + 180 * 86400000),
      isActive: true,
      categoryIds: [],
    },
    {
      id: "cpn_gmgold",
      kind: OfferKind.COUPON,
      type: DiscountType.PERCENT,
      title: "GM Gold VIP 10% Off",
      slug: "coupon-gmgold",
      code: "GMGOLD",
      description: "10% off up to ₹500 on all full-price items",
      valuePercent: 10,
      maxDiscountPaise: 50000,
      minCartPaise: 49900,
      priority: 12,
      appliesToAll: true,
      startsAt: new Date(Date.now() - 30 * 86400000),
      endsAt: new Date(Date.now() + 120 * 86400000),
      isActive: true,
      categoryIds: [],
    },
    {
      id: "cpn_festive20",
      kind: OfferKind.COUPON,
      type: DiscountType.PERCENT,
      title: "Festive Mega Saver 20% Off",
      slug: "coupon-festive20",
      code: "FESTIVE20",
      description: "20% off up to ₹1,000 on orders above ₹1,999",
      valuePercent: 20,
      maxDiscountPaise: 100000,
      minCartPaise: 199900,
      priority: 14,
      appliesToAll: true,
      startsAt: new Date(Date.now() - 14 * 86400000),
      endsAt: new Date(Date.now() + 60 * 86400000),
      isActive: true,
      categoryIds: [],
    },
  ];

  for (const off of offersData) {
    const { categoryIds, ...offerRecord } = off;
    await prisma.offer.upsert({
      where: { slug: offerRecord.slug },
      create: { ...offerRecord, createdById: adminUser.id },
      update: { ...offerRecord, createdById: adminUser.id },
    });

    if (categoryIds.length > 0) {
      for (const catId of categoryIds) {
        await prisma.offerCategory.upsert({
          where: {
            offerId_categoryId: {
              offerId: offerRecord.id,
              categoryId: catId,
            },
          },
          create: {
            offerId: offerRecord.id,
            categoryId: catId,
          },
          update: {},
        });
      }
    }
  }

  // 7b. Seed Standalone Coupons
  console.info("--> Seeding Standalone Coupons...");
  const couponsToSeed = [
    {
      code: "WELCOME100",
      description: "Flat ₹100 off on first order above ₹999",
      discountType: DiscountType.FLAT,
      valuePaise: 10000,
      minCartPaise: 99900,
      maxUses: 10000,
      maxUsesPerUser: 1,
      startsAt: new Date(Date.now() - 30 * 86400000),
      endsAt: new Date(Date.now() + 180 * 86400000),
      isActive: true,
    },
    {
      code: "FESTIVE20",
      description: "20% off festive surplus orders above ₹1,999",
      discountType: DiscountType.PERCENT,
      valuePercent: 20,
      maxDiscountPaise: 100000,
      minCartPaise: 199900,
      maxUses: 5000,
      maxUsesPerUser: 1,
      startsAt: new Date(Date.now() - 10 * 86400000),
      endsAt: new Date(Date.now() + 60 * 86400000),
      isActive: true,
    },
  ];

  for (const c of couponsToSeed) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      create: c,
      update: c,
    });
  }

  // 8. Seed Products with Variants, Stock, and 3 Images Each (default: 10 per category = 90 total)
  const leafCategories = [
    "cat_men_tshirts",
    "cat_men_shirts",
    "cat_men_jeans",
    "cat_women_tops",
    "cat_women_dresses",
    "cat_yoga_mats",
    "cat_gym_wear",
    "cat_footwear",
    "cat_bags",
  ];
  const productsPerCategory = Math.max(1, Number(process.env.SEED_PRODUCTS_PER_CATEGORY || 10));
  const TARGET_COUNT = productsPerCategory * leafCategories.length;

  console.info("--> Checking existing product count...");
  const currentCount = await prisma.product.count();

  if (currentCount >= TARGET_COUNT) {
    console.info(`--> Products already seeded (${currentCount} >= ${TARGET_COUNT}).`);
  } else {
    const countNeeded = TARGET_COUNT - currentCount;
    console.info(`--> Seeding ${countNeeded} products (${productsPerCategory} per category) with variants, stock and 3 images each...`);

    const brandIds = brandsData.map((b) => b.id);

    const clothingColors = [
      { name: "Jet Black", hex: "#111111" },
      { name: "Navy Blue", hex: "#1B2A4A" },
      { name: "Pure White", hex: "#FFFFFF" },
      { name: "Olive Green", hex: "#4B5320" },
      { name: "Golden Mustard", hex: "#C9A227" },
      { name: "Crimson Red", hex: "#990000" },
      { name: "Charcoal Grey", hex: "#36454F" },
    ];

    const apparelSizes = ["S", "M", "L", "XL", "XXL"];
    const footwearSizes = ["UK 7", "UK 8", "UK 9", "UK 10", "UK 11"];
    const yogaMatSizes = ["6mm Standard", "8mm Pro Grip", "10mm Extra Cushion"];
    const bagSizes = ["24L Daily", "32L Weekender"];

    const nounsByCategory: Record<string, string[]> = {
      cat_men_tshirts: ["Oversized Cotton Tee", "Supima Crew Neck T-Shirt", "Waffle Knit Henley", "Pima Polo T-Shirt", "Slub Cotton Graphic Tee"],
      cat_men_shirts: ["Oxford Button-Down Shirt", "Linen Blend Resort Shirt", "Textured Twill Formal Shirt", "Cuban Collar Casual Shirt"],
      cat_men_jeans: ["Slim Tapered Selvedge Denim", "Relaxed Fit Chino Trousers", "Stretch Comfort Denim Jeans", "Tailored Pleated Trousers"],
      cat_women_tops: ["Ribbed Knit Crop Top", "Linen Wrap Blouse", "Boxy Cotton Graphic Tee", "Smocked Peplum Top"],
      cat_women_dresses: ["Tiered Floral Midi Dress", "Pure Cotton A-Line Kurti", "Sleeveless Maxi Dress", "Embroidered Festive Anarkali"],
      cat_yoga_mats: ["Eco-Grip Alignment Yoga Mat", "Natural Cork Exercise Mat", "Dual-Layer Anti-Tear Mat", "Travel Foldable Grip Mat"],
      cat_gym_wear: ["Dry-Tech Athletic Shorts", "Seamless Racerback Tank", "Compression Training Tights", "Rapid-Dry Zip Hoodie"],
      cat_footwear: ["CloudWalk Road Running Shoes", "Retro Streetwear Sneakers", "VaporLite Training Trainers", "Cushioned Slip-On Runners"],
      cat_bags: ["Waterproof Commuter Backpack", "Tactical 3-Way Duffel", "Roll-Top Cycling Backpack", "Minimalist Tech Daypack"],
    };

    const adjectives = ["Classic", "Signature", "Heritage", "Aerodynamic", "Essential", "Minimalist", "Pro Performance", "Organic", "Flex-Motion"];

    const BATCH_SIZE = 100;
    const startIndex = currentCount + 1;

    for (let batchStart = startIndex; batchStart <= TARGET_COUNT; batchStart += BATCH_SIZE) {
      const batchEnd = Math.min(batchStart + BATCH_SIZE - 1, TARGET_COUNT);
      const productsBatch: Prisma.ProductCreateManyInput[] = [];
      const variantsBatch: Prisma.ProductVariantCreateManyInput[] = [];
      const inventoryBatch: Prisma.InventoryCreateManyInput[] = [];
      const imagesBatch: Prisma.ProductImageCreateManyInput[] = [];

      for (let i = batchStart; i <= batchEnd; i++) {
        const prodId = `prod_gm_${String(i).padStart(4, "0")}`;
        const catId = leafCategories[i % leafCategories.length]!;
        const brandId = brandIds[i % brandIds.length]!;

        const nounList = nounsByCategory[catId] ?? ["Everyday Lifestyle Product"];
        const noun = nounList[i % nounList.length] ?? "Item";
        const adj = adjectives[i % adjectives.length] ?? "Classic";
        const productName = `${adj} ${noun} ${String(i).padStart(4, "0")}`;
        const productSlug = `${productName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${i}`;

        let sizes = apparelSizes;
        if (catId === "cat_footwear") sizes = footwearSizes;
        else if (catId === "cat_yoga_mats") sizes = yogaMatSizes;
        else if (catId === "cat_bags") sizes = bagSizes;

        const basePrice = (499 + ((i * 37) % 3500)) * 100; // integer paise, e.g. 49900 to 399900
        const mrpPrice = Math.round(basePrice * 1.4);

        const color1 = clothingColors[i % clothingColors.length]!;
        const color2 = clothingColors[(i + 2) % clothingColors.length]!;
        const pickedColors = [color1, color2] as const;

        const variantCount = (i % 2 === 0) ? 2 : 3;
        let totalProductStock = 0;

        for (let v = 0; v < variantCount; v++) {
          const varId = `var_${prodId}_${v + 1}`;
          const size = sizes[v % sizes.length] ?? "Standard";
          const color = pickedColors[v % pickedColors.length]!;
          const sku = `GM-${catId.slice(4, 9).toUpperCase()}-${String(i).padStart(4, "0")}-${size.slice(0, 3).toUpperCase()}-${v + 1}`;
          const onHand = 20 + ((i + v * 7) % 60);
          totalProductStock += onHand;

          variantsBatch.push({
            id: varId,
            productId: prodId,
            sku,
            size,
            sizeOrder: v,
            colorName: color.name,
            colorHex: color.hex,
            pricePaise: basePrice,
            mrpPaise: mrpPrice,
            isActive: true,
            position: v,
            weightGrams: 250 + ((i * 10) % 500),
          });

          inventoryBatch.push({
            id: `inv_${varId}`,
            variantId: varId,
            onHand,
            reserved: 0,
            lowStockThreshold: 5,
          });
        }

        // Exactly 3 images per product per spec
        const imageLabels = ["Studio Front Angle", "Fabric Texture & Detail", "Lifestyle In-Use View"];
        for (let imgIndex = 0; imgIndex < 3; imgIndex++) {
          imagesBatch.push({
            id: `img_${prodId}_${imgIndex + 1}`,
            productId: prodId,
            variantId: null,
            publicId: `products/${catId}/${prodId}_${imgIndex + 1}`,
            format: "webp",
            width: 1200,
            height: 1600,
            blurDataUrl: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI0Y1RjVGMiIvPjwvc3ZnPg==",
            dominantHex: color1.hex,
            altText: `${productName} — ${imageLabels[imgIndex]}`,
            position: imgIndex,
            isPrimary: imgIndex === 0,
          });
        }

        const rating = Number((3.9 + ((i % 11) * 0.1)).toFixed(1));
        const ratingCount = 12 + ((i * 13) % 450);
        const soldCount = ratingCount * 3 + (i % 50);

        productsBatch.push({
          id: prodId,
          categoryId: catId,
          brandId,
          name: productName,
          slug: productSlug,
          description: `Designed for performance and comfort. Crafted from premium breathable materials with reinforced seams, ergonomic fit, and lasting durability. Certified GST-compliant commerce inventory for GM Garments.`,
          highlights: [
            "100% genuine guaranteed product",
            "Pre-shrunk fabric with color-retention guarantee",
            "Breathable, lightweight and moisture-wicking structure",
            "Tested for high tensile durability and daily wear",
          ],
          specifications: {
            "Material Composition": "Premium combed cotton / micro-poly blend",
            "Fit Type": "Standard Regular Fit",
            "Care Instructions": "Machine wash cold inside out, do not bleach",
            "Origin": "India",
          },
          searchText: `${productName} ${catId} ${color1.name} ${color2.name} regular fit lifestyle`,
          hsnCode: basePrice < 100000 ? "61091000" : "62034200",
          gstRate: basePrice < 100000 ? 5 : 12,
          countryOfOrigin: "India",
          status: ProductStatus.PUBLISHED,
          isFeatured: i % 7 === 0,
          isTrending: i % 5 === 0,
          minPricePaise: basePrice,
          maxPricePaise: basePrice,
          maxMrpPaise: mrpPrice,
          inStock: true,
          totalStock: totalProductStock,
          ratingAvg: rating,
          ratingCount,
          soldCount,
          publishedAt: new Date(Date.now() - (i % 60) * 86400000),
        });
      }

      await prisma.product.createMany({ data: productsBatch });
      await prisma.productVariant.createMany({ data: variantsBatch });
      await prisma.inventory.createMany({ data: inventoryBatch });
      await prisma.productImage.createMany({ data: imagesBatch });

      console.info(`   Batch seeded: ${batchStart} to ${batchEnd} / ${TARGET_COUNT}`);
    }
  }

  // 9. Seed 2 Combo Deals (after products exist)
  console.info("--> Seeding 2 Combo Deals...");
  const sampleShirt = await prisma.product.findFirst({
    where: { categoryId: "cat_men_shirts", status: ProductStatus.PUBLISHED },
    include: { variants: true },
  });
  const samplePant = await prisma.product.findFirst({
    where: { categoryId: "cat_men_jeans", status: ProductStatus.PUBLISHED },
    include: { variants: true },
  });
  const sampleYoga = await prisma.product.findFirst({
    where: { categoryId: "cat_yoga_mats", status: ProductStatus.PUBLISHED },
    include: { variants: true },
  });
  const sampleGym = await prisma.product.findFirst({
    where: { categoryId: "cat_gym_wear", status: ProductStatus.PUBLISHED },
    include: { variants: true },
  });

  if (sampleShirt && samplePant) {
    await prisma.comboOffer.upsert({
      where: { slug: "mens-surplus-duo-shirt-chino" },
      create: {
        id: "combo_men_surplus_duo",
        title: "Men's Surplus Duo: Oxford Shirt + Tailored Chino",
        slug: "mens-surplus-duo-shirt-chino",
        description: "Signature Oxford button-down shirt paired with tailored stretch chinos at an exclusive bundled price.",
        comboPricePaise: 89900,
        startsAt: new Date(Date.now() - 10 * 86400000),
        endsAt: new Date(Date.now() + 90 * 86400000),
        priority: 15,
        isActive: true,
        createdById: adminUser.id,
        items: {
          create: [
            { productId: sampleShirt.id, variantId: sampleShirt.variants[0]?.id, quantity: 1 },
            { productId: samplePant.id, variantId: samplePant.variants[0]?.id, quantity: 1 },
          ],
        },
      },
      update: {
        title: "Men's Surplus Duo: Oxford Shirt + Tailored Chino",
        comboPricePaise: 89900,
        isActive: true,
      },
    });
  }

  if (sampleYoga && sampleGym) {
    await prisma.comboOffer.upsert({
      where: { slug: "zenflex-yoga-training-starter-pack" },
      create: {
        id: "combo_zenflex_starter",
        title: "ZenFlex Yoga & Training Starter Pack",
        slug: "zenflex-yoga-training-starter-pack",
        description: "ZenFlex Dual-Texture Eco Mat paired with high-performance dry-fit training apparel.",
        comboPricePaise: 109900,
        startsAt: new Date(Date.now() - 14 * 86400000),
        endsAt: new Date(Date.now() + 60 * 86400000),
        priority: 10,
        isActive: true,
        createdById: adminUser.id,
        items: {
          create: [
            { productId: sampleYoga.id, variantId: sampleYoga.variants[0]?.id, quantity: 1 },
            { productId: sampleGym.id, variantId: sampleGym.variants[0]?.id, quantity: 1 },
          ],
        },
      },
      update: {
        title: "ZenFlex Yoga & Training Starter Pack",
        comboPricePaise: 109900,
        isActive: true,
      },
    });
  }

  // 10. Seed 12 Flipkart-Style Category Circles
  console.info("--> Seeding 12 Flipkart-Style Category Circles...");
  const { DEFAULT_CATEGORY_CIRCLES } = await import("../src/lib/catalog/category-circles-data");
  for (let i = 0; i < DEFAULT_CATEGORY_CIRCLES.length; i++) {
    const c = DEFAULT_CATEGORY_CIRCLES[i]!;
    await prisma.categoryCircle.upsert({
      where: { id: c.id },
      create: {
        id: c.id,
        name: c.name,
        href: c.href,
        imageUrl: c.imageUrl,
        subtitle: c.subtitle || null,
        badge: c.badge || null,
        isOffer: Boolean(c.isOffer),
        position: i,
        priority: 100 - i,
        isActive: true,
      },
      update: {
        name: c.name,
        href: c.href,
        imageUrl: c.imageUrl,
        subtitle: c.subtitle || null,
        badge: c.badge || null,
        isOffer: Boolean(c.isOffer),
        position: i,
        isActive: true,
      },
    });
  }

  // 11. Seed sample customer order for logistics and fulfillment verification
  console.info("--> Seeding Sample Logistics Orders...");
  const existingOrders = await prisma.order.count();
  if (existingOrders === 0 && cust1 && sampleShirt && sampleShirt.variants[0]) {
    const variant = sampleShirt.variants[0];
    await prisma.order.create({
      data: {
        id: "ord_demo_fulfillment_001",
        number: "GM-202611-1001",
        userId: cust1.id,
        email: cust1.email || "aarav.sharma@example.com",
        phone: cust1.phone || "+919876543210",
        status: OrderStatus.PAID,
        mrpTotalPaise: variant.mrpPaise,
        subtotalPaise: variant.pricePaise,
        itemDiscountPaise: 0,
        couponDiscountPaise: 0,
        shippingPaise: 0,
        taxPaise: 0,
        totalPaise: variant.pricePaise,
        currency: "INR",
        shippingAddress: {
          name: cust1.name,
          phone: cust1.phone || "+919876543210",
          addressLine1: "124 Cotton Market Road",
          city: "Tirupur",
          state: "Tamil Nadu",
          pincode: "641601",
          country: "India",
        },
        items: {
          create: [
            {
              productId: sampleShirt.id,
              variantId: variant.id,
              productName: sampleShirt.name,
              variantLabel: variant.size || "Standard",
              sku: variant.sku,
              imageUrl: "/brand/gm-official-badge-cropped.png",
              quantity: 1,
              unitPricePaise: variant.pricePaise,
              unitMrpPaise: variant.mrpPaise,
              taxRate: 5,
              taxPaise: Math.round(variant.pricePaise * 0.05),
              totalPaise: variant.pricePaise,
            },
          ],
        },
        payments: {
          create: [
            {
              amountPaise: variant.pricePaise,
              currency: "INR",
              provider: "RAZORPAY",
              status: "CAPTURED",
              providerPaymentId: "pay_demo_test_001",
              providerOrderId: "order_demo_test_001",
            },
          ],
        },
      },
    });
  }

  const finalProductCount = await prisma.product.count();
  const finalVariantCount = await prisma.productVariant.count();
  const finalImageCount = await prisma.productImage.count();
  const finalCategoryCount = await prisma.category.count();
  const finalBannerCount = await prisma.banner.count();
  const finalOfferCount = await prisma.offer.count({ where: { kind: OfferKind.AUTOMATIC } });
  const finalCouponCount = await prisma.offer.count({ where: { kind: OfferKind.COUPON } });
  const finalCustomerCount = await prisma.user.count({ where: { role: Role.CUSTOMER } });
  const finalAdminCount = await prisma.user.count({ where: { role: Role.OWNER } });

  console.info("\n================ SEED VERIFICATION ================");
  console.info(`Categories (nested):    ${finalCategoryCount} (spec: 12)`);
  console.info(`Products:               ${finalProductCount} (spec: 1,000)`);
  console.info(`Product Variants:       ${finalVariantCount}`);
  console.info(`Product Images:         ${finalImageCount} (spec: 3 per product)`);
  console.info(`Banners:                ${finalBannerCount} (spec: 6)`);
  console.info(`Automatic Offers:       ${finalOfferCount} (spec: 5)`);
  console.info(`Coupons:                ${finalCouponCount} (spec: 3)`);
  console.info(`Admin Users (OWNER):    ${finalAdminCount} (spec: 1)`);
  console.info(`Customers:              ${finalCustomerCount} (spec: 2)`);
  console.info("===================================================\n");
}

main()
  .catch((error) => {
    console.error("Seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
