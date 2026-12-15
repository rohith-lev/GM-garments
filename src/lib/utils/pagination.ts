export function parsePagination(
  searchParams: URLSearchParams,
  options: { defaultPage?: number; defaultPerPage?: number; maxPerPage?: number } = {},
): { page: number; perPage: number; skip: number } {
  const defaultPage = options.defaultPage ?? 1;
  const defaultPerPage = options.defaultPerPage ?? 20;
  const maxPerPage = options.maxPerPage ?? 100;

  const rawPage = Number.parseInt(searchParams.get("page") || String(defaultPage), 10);
  const rawPerPage = Number.parseInt(
    searchParams.get("perPage") || String(defaultPerPage),
    10,
  );

  const page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : defaultPage;
  const perPage = Number.isFinite(rawPerPage)
    ? Math.min(maxPerPage, Math.max(1, rawPerPage))
    : defaultPerPage;

  return { page, perPage, skip: (page - 1) * perPage };
}
