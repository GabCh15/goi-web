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
