/**
 * Public URL of every service entry, in one place.
 *
 * The URL inventory is a content decision, not an inference: a slug cannot be
 * reverse-engineered into a route without guessing (a child such as
 * `implantes-all-on-4` lives at `/implantes-dentales/all-on-4/`, which no
 * string rule on the slug alone can derive safely). Keeping the table explicit
 * means a new page adds one line instead of silently inheriting a wrong URL.
 *
 * Every path is written with its trailing slash, matching
 * `trailingSlash: 'always'` in `astro.config.mjs`: the canonical URL of a
 * static build is the one that responds 200.
 *
 * `TreatmentLayout` compares this map against the page's own route at build
 * time, so a mismatch between a page file and this table fails the build.
 */

const SERVICE_PATHS: Record<string, string> = {
  'implantes-dentales': '/implantes-dentales/',
  'implantes-all-on-4': '/implantes-dentales/all-on-4/',
  'implantes-precio': '/implantes-dentales/precio/',
  'estetica-dental': '/estetica-dental/',
  'estetica-carillas': '/estetica-dental/carillas/',
  'estetica-blanqueamiento': '/estetica-dental/blanqueamiento/',
  'alineadores-invisibles': '/alineadores-invisibles/',
  'alineadores-precio': '/alineadores-invisibles/precio/',
  'odontopediatria': '/odontopediatria/',
};

/**
 * Canonical path for a service entry id.
 *
 * @throws if the id has no registered path — a page would otherwise ship with
 * a broken canonical and broken internal links.
 */
export function servicePath(id: string): string {
  const path = SERVICE_PATHS[id];
  if (!path) {
    throw new Error(
      `No canonical path registered for service "${id}" in src/lib/routes.ts. ` +
        'Add the entry before creating the page.',
    );
  }
  return path;
}

/**
 * Public URL of every town entry. Flat, one level under the root: the town
 * pages are `/dentista-<slug>/`, not `/dentista-en-<slug>/` nor a child of
 * `/zonas/`. They hang from the hub by an internal link, which is what makes
 * them crawlable; the path itself stays short and legible.
 *
 * The table is explicit for the same reason as `SERVICE_PATHS`: a slug is a
 * content decision, and reverse-engineering it into a route turns a typo into
 * a silent 404.
 */
const TOWN_PATHS: Record<string, string> = {
  miguelturra: '/dentista-miguelturra/',
  malagon: '/dentista-malagon/',
  daimiel: '/dentista-daimiel/',
  almagro: '/dentista-almagro/',
  puertollano: '/dentista-puertollano/',
};

/**
 * Canonical path for a town entry id.
 *
 * @throws if the slug has no registered path — the town page would otherwise
 * be built at a URL nobody links to and with a canonical pointing elsewhere.
 */
export function townPath(id: string): string {
  const path = TOWN_PATHS[id];
  if (!path) {
    throw new Error(
      `No canonical path registered for town "${id}" in src/lib/routes.ts. ` +
        'Add the entry before creating the page.',
    );
  }
  return path;
}
