/**
 * El dominio se declara UNA vez.
 *
 * `SITE` en `astro.config.mjs` alimenta canónicas, Open Graph y sitemap. Al no
 * quedar ninguna copia del dominio en `public/robots.txt` (durante la
 * exposición temporal ese fichero bloquea todo el rastreo y no anuncia
 * sitemap), la única regla que queda aquí es que SITE siga siendo un origen
 * https válido y que nadie vuelva a escribir el dominio a mano en robots.txt.
 *
 * El contrato del `noindex` temporal (meta en todas las páginas, `Disallow: /`
 * y ningún `Sitemap:` anunciado) lo audita `tests/noindex.test.mjs` sobre el
 * build, no sobre el fuente.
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

test('public/robots.txt no duplica el dominio ni anuncia el sitemap', () => {
  const site = readSite();
  const robots = readFileSync(PUBLIC_ROBOTS, 'utf8');
  const sitemaps = readRobotsSitemaps(robots);
  assert.deepEqual(
    sitemaps,
    [],
    `public/robots.txt anuncia [${sitemaps.join(', ')}] mientras el sitio expuesto en ` +
      `${site} pide \`noindex\` en todas sus páginas: un sitemap es una invitación a indexar. ` +
      'La línea `Sitemap:` se repone el día que se abra la indexación (README, «Exposición ' +
      'temporal sin indexar»).',
  );
  assert.ok(
    !robots.includes(site),
    'public/robots.txt vuelve a escribir el dominio a mano. El dominio vive sólo en `SITE` ' +
      '(astro.config.mjs); robots.txt no necesita copiarlo: en el README está cómo se repone ' +
      'el `Sitemap:` cuando toque.',
  );
});
