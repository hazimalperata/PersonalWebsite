/** Adds the locale prefix to a site path (`/work/x`, `/#range`), as the i18n `Link` would. */
export function localHref(locale: string, path: string): string {
  if (locale === "en") return path;
  if (path === "/") return `/${locale}`;
  return `/${locale}${path}`;
}

/** Anchor ids shared by the map, the home page and the header. */
export const stationAnchor = (slug: string) => `st-${slug}`;
export const lineAnchor = (id: string) => `line-${id}`;
