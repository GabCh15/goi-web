/**
 * El dominio se declara UNA vez.
 *
 * `SITE` en `astro.config.mjs` alimenta canónicas, Open Graph, sitemap y
 * `_redirects`. El único fichero que no puede derivarlo es `public/robots.txt`
 * (es estático y lo copia tal cual al build), así que aquí se comprueba que el
 * `Sitemap:` de robots.txt sigue apuntando al mismo host que `SITE`. Cuando
 * alguien cambia el dominio y se olvida el otro lado, este test lo dice con los
 * dos valores en el mensaje.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  PUBLIC_ROBOTS,
  readRobotsSitemaps,
  readSite,
  readSiteDeclaration,
} from './helpers/site.mjs';

test('astro.config.mjs declara SITE una única vez', () => {
  const raw = readSiteDeclaration();
  assert.ok(
    raw.length > 0,
    'La constante SITE de astro.config.mjs está vacía: sin dominio no hay canónicas ni sitemap.',
  );
  assert.equal(
    raw,
    readSite(),
    `SITE tiene que ser el origen https sin barra final, y es "${raw}".`,
  );
});

test('public/robots.txt anuncia el sitemap en el host de SITE', () => {
  const site = readSite();
  const robots = readFileSync(PUBLIC_ROBOTS, 'utf8');
  const sitemaps = readRobotsSitemaps(robots);
  assert.equal(
    sitemaps.length,
    1,
    `public/robots.txt tiene que declarar exactamente una línea \`Sitemap: …\` y declara ` +
      `${sitemaps.length} [${sitemaps.join(', ')}]. El dominio está declarado dos veces ` +
      `(SITE = "${site}" y robots.txt); las dos tienen que decir lo mismo.`,
  );
  const [declared] = sitemaps;
  const url = (() => {
    try {
      return new URL(declared);
    } catch {
      assert.fail(
        `El Sitemap de public/robots.txt no es una URL absoluta: "${declared}". ` +
          `Tiene que ser "${site}/sitemap-index.xml", el mismo host que SITE.`,
      );
    }
  })();
  assert.equal(
    url.origin,
    site,
    `El dominio está declarado dos veces y no coincide: SITE = "${site}" en ` +
      `astro.config.mjs, pero public/robots.txt anuncia "${declared}" (host "${url.origin}"). ` +
      'Cambia el que falte: el dominio vive en SITE y robots.txt es la única copia inevitable.',
  );
  assert.equal(
    url.pathname,
    '/sitemap-index.xml',
    `public/robots.txt anuncia "${url.pathname}" y tiene que anunciar "/sitemap-index.xml": ` +
      'es el índice que genera @astrojs/sitemap, y el que existe en dist/.',
  );
});
