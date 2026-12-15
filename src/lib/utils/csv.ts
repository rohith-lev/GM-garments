/**
 * Safely serializes a single CSV cell:
 * - Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR)
 * - Escapes embedded double quotes per RFC 4180
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const normalized = /^[\t\r ]*[=+\-@]/.test(raw) || raw.startsWith("\t") || raw.startsWith("\r")
    ? `'${raw}`
    : raw;
  return `"${normalized.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  return [
    headers.map((h) => escapeCsvCell(h)).join(","),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(",")),
  ].join("\n");
}
