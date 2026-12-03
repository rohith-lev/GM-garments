export type CategoryCircleItem = {
  id: string;
  name: string;
  href: string;
  imageUrl: string;
  subtitle?: string;
  badge?: string;
  isOffer?: boolean;
};

// 12 Curated Flipkart-Style Categories with verified product images
export const DEFAULT_CATEGORY_CIRCLES: CategoryCircleItem[] = [
  {
    id: "top-offers",
    name: "Top Offers",
    href: "/offers",
    imageUrl: "/brand/gm-logo-transparent.png",
    subtitle: "Up to 70% Off",
    badge: "HOT",
    isOffer: true,
  },
  {
    id: "men",
    name: "Men's Fashion",
    href: "/products?category=men",
    imageUrl: "/api/images/img_prod_gm_0001_1",
    subtitle: "From ₹299",
    badge: "Trending",
  },
  {
    id: "women",
    name: "Women's Fashion",
    href: "/products?category=women",
    imageUrl: "/api/images/img_prod_gm_0003_1",
    subtitle: "Min 40% Off",
  },
  {
    id: "men-t-shirts",
    name: "T-Shirts & Polos",
    href: "/products?category=men-t-shirts",
    imageUrl: "/api/images/cmwosphfa0029m215iz9u9doe",
    subtitle: "From ₹199",
  },
  {
    id: "men-shirts",
    name: "Shirts",
    href: "/products?category=men-shirts",
    imageUrl: "/api/images/img_prod_gm_0001_1",
    subtitle: "Pure Cotton",
  },
  {
    id: "men-jeans",
    name: "Jeans & Pants",
    href: "/products?category=men-jeans-trousers",
    imageUrl: "/api/images/img_prod_gm_0002_1",
    subtitle: "Comfort Fit",
  },
  {
    id: "women-dresses",
    name: "Dresses & Kurtis",
    href: "/products?category=women-dresses-kurtis",
    imageUrl: "/api/images/img_prod_gm_0004_1",
    subtitle: "Festive Pick",
  },
  {
    id: "gym-wear",
    name: "Active & Gym",
    href: "/products?category=gym-sports-wear",
    imageUrl: "/api/images/img_prod_gm_0006_1",
    subtitle: "Dry-Fit Tech",
  },
  {
    id: "yoga-mats",
    name: "Yoga Mats",
    href: "/products?category=yoga-mats-props",
    imageUrl: "/api/images/img_prod_gm_0005_1",
    subtitle: "Natural Cork",
  },
  {
    id: "footwear",
    name: "Footwear",
    href: "/products?category=footwear",
    imageUrl: "/api/images/img_prod_gm_0007_1",
    subtitle: "Flat 30% Off",
  },
  {
    id: "bags",
    name: "Bags & Luggage",
    href: "/products?category=bags-luggage",
    imageUrl: "/api/images/img_prod_gm_0008_1",
    subtitle: "From ₹499",
  },
  {
    id: "combos",
    name: "Combo Deals",
    href: "/offers#combos",
    imageUrl: "/uploads/banners/festive-combo-17211625490.png",
    subtitle: "Buy 1 Get 1",
    badge: "SAVE",
    isOffer: true,
  },
];

