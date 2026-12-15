/**
 * Strictly validates relative redirect paths to prevent open redirects via
 * protocol-relative URLs (//evil.com), backslashes (/\evil.com), or ASCII control
 * characters (/%09/evil.com, /%0a/evil.com) that WHATWG URL parsers strip.
 */
export function sanitizeRelativeRedirect(
  candidate?: string | null,
  fallback = "/account",
): string {
  if (!candidate || typeof candidate !== "string") return fallback;

  // Reject ASCII control characters & whitespace anywhere in the leading segment or full string
  if (/[\u0000-\u0020\u007f]/.test(candidate)) {
    return fallback;
  }

  if (!candidate.startsWith("/") || candidate.startsWith("//") || candidate.startsWith("/\\")) {
    return fallback;
  }

  if (candidate.includes("\\")) {
    return fallback;
  }

  try {
    const parsed = new URL(candidate, "https://app.invalid");
    if (parsed.origin !== "https://app.invalid") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Allows only relative app paths (single leading `/`, no `//`, no `\`)
 * or explicit `http:` / `https:` URLs for user-facing links.
 */
export function isSafeLinkUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /[\u0000-\u0020\u007f]/.test(trimmed) || trimmed.includes("\\")) {
    return false;
  }
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validates product/banner image references (Cloudinary publicId, `/api/...`,
 * `local:...`, `db:...`, `http(s)://...`, or raster `data:image/*;base64,...`).
 */
export function isSafeImageRef(value: string): boolean {
  const trimmed = value.trim();
  if (
    !trimmed ||
    /[\u0000-\u001f\u007f]/.test(trimmed) ||
    trimmed.includes("\\") ||
    trimmed.startsWith("//") ||
    trimmed.includes("..")
  ) {
    return false;
  }
  if (trimmed.startsWith("data:")) {
    return /^data:image\/(jpeg|jpg|png|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
  }
  if (trimmed.startsWith("local:") || trimmed.startsWith("db:")) {
    return true;
  }
  if (trimmed.includes(":")) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }
  return true;
}
