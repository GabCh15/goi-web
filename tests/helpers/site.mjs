/**
 * Hechos compartidos por las suites que auditan el build.
 *
 * Aquí sólo hay lectura: no hay nada que "configure" el sitio. La razón de
 * existir de este módulo es que `/tests/site.test.mjs` y `/tests/domain.test.mjs`
 * tienen que mirar el MISMO dominio y el MISMO build; duplicar la extracción de
 * `SITE` en los dos ficheros haría que un arreglo en uno dejase al otro
 * comprobando un valor viejo.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

/** Raíz del paquete (`clinicas/goi/web/`), resuelta desde este fichero. */
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

export const ASTRO_CONFIG = join(ROOT, 'astro.config.mjs');
export const PUBLIC_ROBOTS = join(ROOT, 'public', 'robots.txt');

/**
 * Directorio del build que leen los tests.
 *
 * `GOI_DIST` permite apuntar la suite a una COPIA del build: así se comprueba
 * que un invariante roto hace fallar el test sin tocar `dist/` ni `src/`
 * (control negativo). Sin la variable se audita el `dist/` del paquete.
 */
export function distDir() {
  const fromEnv = process.env.GOI_DIST;
  return fromEnv ? resolve(fromEnv) : join(ROOT, 'dist');
}

/** Declaración fuente de `SITE`, tal cual está escrita en `astro.config.mjs`. */
export function readSiteDeclaration() {
  const source = readFileSync(ASTRO_CONFIG, 'utf8');
  const found = [
    ...source.matchAll(/export\s+const\s+SITE\s*=\s*(['"`])([^'"`\n]+)\1/g),
  ];
  assert.equal(
    found.length,
    1,
    `astro.config.mjs debe declarar \`export const SITE = '…'\` exactamente una vez ` +
      `(encontradas ${found.length}). El dominio vive en esa constante y en ningún otro sitio.`,
  );
  return found[0][2];
}

/**
 * `SITE` normalizado: `https://host` sin barra final, listo para concatenar
 * rutas (`SITE + '/contacto/'`).
 */
export function readSite() {
  const raw = readSiteDeclaration();
  let url;
  try {
    url = new URL(raw);
  } catch {
    assert.fail(
      `SITE no es una URL absoluta válida: "${raw}". En astro.config.mjs tiene que ser ` +
        'algo como `https://dominio.example`.',
    );
  }
  assert.equal(url.protocol, 'https:', `SITE tiene que ser https://, y es "${raw}".`);
  assert.equal(
    raw,
    url.origin,
    `SITE no puede llevar barra final ni ruta: "${raw}" debería ser "${url.origin}". ` +
      'Las canónicas y el sitemap concatenan \`SITE + ruta\`.',
  );
  return raw;
}

/** Entradas `Sitemap:` de un robots.txt, en orden. */
export function readRobotsSitemaps(text) {
  return [...text.matchAll(/^[ \t]*Sitemap:[ \t]*(\S+)[ \t]*$/gim)].map((m) => m[1]);
}

/** Rutas `<loc>` de los sitemaps hijos del build (nunca de `sitemap-index.xml`). */
export function readSitemapLocations(dist = distDir()) {
  const children = readdirSync(dist).filter(
    (name) => /^sitemap-.+\.xml$/.test(name) && name !== 'sitemap-index.xml',
  );
  assert.ok(
    children.length > 0,
    `No hay ningún sitemap hijo (\`sitemap-<n>.xml\`) en ${dist}: ` +
      'la integración @astrojs/sitemap no generó el sitemap, revísala en astro.config.mjs.',
  );
  const locations = [];
  for (const name of children) {
    const xml = readFileSync(join(dist, name), 'utf8');
    for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) locations.push(match[1]);
  }
  return locations;
}
