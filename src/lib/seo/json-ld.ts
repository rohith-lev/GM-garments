/**
 * Safely serializes structured data into HTML `<script type="application/ld+json">`
 * tags by escaping `<`, `>`, `&`, and Unicode line separators (`\u2028`, `\u2029`).
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
