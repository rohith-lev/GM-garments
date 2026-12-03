/**
 * Safely resolves banner image publicId or URL into a valid, Next.js image-compatible src.
 * Ensures the returned string ALWAYS begins with "/" or "http://" or "https://",
 * preventing URL constructor and relative URL crashes.
 */
export function resolveBannerImageUrl(src?: string | null): string {
  if (!src || typeof src !== "string") return "/placeholder-hero.svg";
  const trimmed = src.trim();
  if (!trimmed) return "/placeholder-hero.svg";

  // Absolute URLs (http:// or https://)
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  // Already starting with /
  if (trimmed.startsWith("/")) {
    if (
      trimmed.startsWith("/uploads/") ||
      trimmed.startsWith("/brand/") ||
      trimmed.startsWith("/api/images/") ||
      trimmed === "/placeholder-hero.svg" ||
      /\.(png|jpe?g|webp|svg|gif|avif)$/i.test(trimmed)
    ) {
      return trimmed;
    }
    // If it's something like "/banners/festive_gold_hero_desktop" without extension
    return "/placeholder-hero.svg";
  }

  // Missing leading slash for known local folders
  if (trimmed.startsWith("uploads/") || trimmed.startsWith("brand/")) {
    return `/${trimmed}`;
  }

  // Seed or Cloudinary public IDs without extension (e.g. "banners/festive_gold_hero_desktop")
  // Safely fallback to the high-res SVG hero placeholder
  return "/placeholder-hero.svg";
}

