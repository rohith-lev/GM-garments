/**
 * Structured Local & E-Commerce SEO Keyword Bank for GM Garments (Tirupur, Tamil Nadu, India).
 * Generates 1,000+ deduplicated local, wholesale, export-surplus, and category-specific keywords.
 */

const LOCAL_LOCATIONS = [
  "Tirupur",
  "Tiruppur",
  "Avinashi Road Tirupur",
  "Coimbatore",
  "Erode",
  "Salem",
  "Chennai",
  "Madurai",
  "Trichy",
  "Karur",
  "Tamil Nadu",
  "South India",
  "India",
] as const;

const CORE_PRODUCTS = [
  "export surplus garments",
  "surplus clothes",
  "wholesale garments",
  "factory direct garments",
  "men's t-shirts",
  "polo t-shirts",
  "cotton round neck t-shirts",
  "men's casual shirts",
  "oxford slim fit shirts",
  "men's track pants",
  "cotton joggers",
  "activewear",
  "gym wear",
  "yoga mats",
  "women's tops",
  "women's kurtis",
  "women's activewear",
  "women's leggings",
  "kids surplus clothes",
  "hoodies and sweatshirts",
  "denim jeans",
  "running shoes",
  "sports footwear",
  "gym duffle bags",
  "travel backpacks",
] as const;

const INTENT_MODIFIERS = [
  "online shopping",
  "wholesale price",
  "factory price",
  "best quality",
  "combo offer",
  "sale",
] as const;

const CATEGORY_SEEDS: Record<string, string[]> = {
  men: [
    "men's export surplus Tirupur",
    "men's cotton shirts Tirupur",
    "men's polo t-shirts wholesale",
    "men's joggers factory direct",
    "men's casual wear Tamil Nadu",
    "menswear surplus online India",
  ],
  women: [
    "women's export surplus Tirupur",
    "women's tops and kurtis wholesale",
    "women's activewear Tamil Nadu",
    "ladies surplus garments India",
    "women's loungewear Tirupur",
  ],
  "activewear-fitness": [
    "Tirupur activewear manufacturer",
    "ZenFlex yoga mats India",
    "dry-fit gym t-shirts Tirupur",
    "sports track pants wholesale",
    "fitness apparel export surplus",
  ],
  footwear: [
    "surplus sports shoes Tirupur",
    "men's running shoes under 999",
    "casual sneakers Tamil Nadu",
    "factory direct footwear India",
  ],
  "bags-luggage": [
    "gym duffle bags online India",
    "travel backpacks Tirupur",
    "laptop bags wholesale Tamil Nadu",
    "sports kit bags factory price",
  ],
  kids: [
    "kids export surplus Tirupur",
    "children's cotton t-shirts wholesale",
    "kids wear factory direct Tamil Nadu",
  ],
};

function buildKeywordBank(): string[] {
  const set = new Set<string>([
    "GM Garments Tirupur",
    "GM Garments export surplus",
    "GM Garments online store",
    "Tirupur export surplus online",
    "Tirupur knitwear wholesale",
    "Tirupur cotton t-shirts factory direct",
    "Tirupur garment hub online shopping",
    "branded export surplus garments Tirupur",
    "100% cotton surplus clothes India",
    "surplus garments near me Tirupur",
  ]);

  // 1. Product x Location (25 * 13 = 325)
  for (const product of CORE_PRODUCTS) {
    for (const loc of LOCAL_LOCATIONS) {
      set.add(`${product} ${loc}`);
      set.add(`buy ${product} in ${loc}`);
    }
  }

  // 2. Product x Intent (25 * 6 = 150) + Product x Intent x Top Locales
  const topLocales = ["Tirupur", "Coimbatore", "Chennai", "Tamil Nadu", "India"];
  for (const product of CORE_PRODUCTS) {
    for (const intent of INTENT_MODIFIERS) {
      set.add(`${product} ${intent}`);
      for (const loc of topLocales) {
        set.add(`${product} ${intent} ${loc}`);
      }
    }
  }

  // 3. Sale, Price-Point & Wholesale Local Keywords
  const pricePoints = ["under 299", "under 499", "under 799", "under 999", "under 1499"];
  const saleTerms = ["festival sale", "clearance sale", "mega sale", "combo deal", "discount offer"];
  for (const loc of LOCAL_LOCATIONS) {
    for (const price of pricePoints) {
      set.add(`Tirupur surplus garments ${price} ${loc}`);
      set.add(`men's t-shirts ${price} ${loc}`);
    }
    for (const sale of saleTerms) {
      set.add(`GM Garments ${sale} ${loc}`);
      set.add(`export surplus ${sale} ${loc}`);
    }
  }

  return Array.from(set);
}

export const ALL_LOCAL_SEO_KEYWORDS: string[] = buildKeywordBank();

export const PRIMARY_LOCAL_KEYWORDS: string[] = ALL_LOCAL_SEO_KEYWORDS.slice(0, 35);

export function getCategoryKeywords(categorySlug?: string | null): string[] {
  if (!categorySlug) return PRIMARY_LOCAL_KEYWORDS;
  const seeded = CATEGORY_SEEDS[categorySlug] ?? [];
  const slugWords = categorySlug.replace(/-/g, " ");
  const matched = ALL_LOCAL_SEO_KEYWORDS.filter((kw) =>
    kw.toLowerCase().includes(slugWords.toLowerCase()),
  ).slice(0, 20);
  return Array.from(new Set([...seeded, ...matched, ...PRIMARY_LOCAL_KEYWORDS.slice(0, 10)]));
}

export function getOfferKeywords(): string[] {
  const offerMatches = ALL_LOCAL_SEO_KEYWORDS.filter(
    (kw) => kw.includes("sale") || kw.includes("combo") || kw.includes("under"),
  ).slice(0, 25);
  return Array.from(
    new Set([
      "GM Garments sale Tirupur",
      "Tirupur export surplus combo offers",
      "surplus garments clearance sale Tamil Nadu",
      ...offerMatches,
    ]),
  );
}
