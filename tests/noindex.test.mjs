/**
 * Guardia de la exposición temporal: el sitio se publica SIN indexar.
 *
 * El dueño decidió exponer el build en
 * `https://prueba-goi-seo.publiparadentistas.com` para revisarlo, pero sin
 * pedir indexación todavía. El `noindex` va en tres capas independientes
 * (meta robots en todas las páginas, `robots.txt` con `Disallow: /` y ningún
 * sitemap anunciado) para que no dependa de una sola: si alguna se queda
 * atrás, este fichero se pone en rojo con el detalle.
 *
 * También comprueba que el dominio de MUESTRA (`example.com`) ya no aparece
 * en NINGÚN fichero del build: la canónica, `og:url` y el sitemap tienen que
 * salir del subdominio de prueba y no de un valor olvidado.
 *
 * Como el resto de la suite, lee `dist/`, así que el build va primero:
 * `npm run build && npm test`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import { distDir, readRobotsSitemaps, readSite } from './helpers/site.mjs';

/** Dominio de muestra con el que se construyó el sitio hasta ahora. */
const SAMPLE_DOMAIN = 'example.com';

const NOINDEX_META = /<meta\b[^>]*\bname="robots"[^>]*>/g;
const META_CONTENT = /\bcontent="([^"]*)"/;

/** Ruta pública de un `index.html` del build (`/a/b/index.html` → `/a/b/`). */
function routeOf(dist, file) {
  const rel = relative(dist, file).split('\\').join('/');
  if (rel === 'index.html') return '/';
  return '/' + rel.replace(/index\.html$/, '');
}

/** Todos los ficheros del build, recursivamente (assets y HTML incluidos). */
function walk(dist) {
  const out = [];
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) visit(full);
      else out.push(full);
    }
  };
  visit(dist);
  return out;
}

test('cada página publicada pide noindex y nofollow', () => {
  const dist = distDir();
  assert.ok(
    existsSync(join(dist, 'index.html')),
    `No hay build que auditar en ${dist} (falta index.html): ejecuta \`npm run build\`.`,
  );
  const pages = walk(dist).filter((file) => file.endsWith('.html'));
  assert.ok(
    pages.length > 0,
    `El build de ${dist} no tiene ninguna página HTML: no hay nada que auditar.`,
  );
  const wrong = [];
  for (const file of pages) {
    const html = readFileSync(file, 'utf8');
    const tags = [...html.matchAll(NOINDEX_META)].map((match) => match[0]);
    const route = routeOf(dist, file);
    if (tags.length !== 1) {
      wrong.push(`${route} (${tags.length} etiquetas meta robots)`);
      continue;
    }
    const content = META_CONTENT.exec(tags[0])?.[1] ?? '';
    if (!/noindex/.test(content) || !/nofollow/.test(content)) {
      wrong.push(`${route} (content="${content}")`);
    }
  }
  assert.deepEqual(
    wrong,
    [],
    'El sitio está expuesto en el subdominio de prueba SIN indexar: todas las páginas ' +
      `tienen que llevar exactamente \`<meta name="robots" content="noindex, nofollow">\`. ` +
      `Fuera de norma: ${wrong.join('; ')}. El interruptor está en ` +
      'src/lib/indexing.ts y se aplica en BaseLayout; el head no se arma en ningún otro sitio.',
  );
});

test('robots.txt del build bloquea el rastreo', () => {
  const dist = distDir();
  const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
  assert.match(
    robots,
    /^[ \t]*User-agent:[ \t]*\*[ \t]*$/im,
    'dist/robots.txt no declara `User-agent: *`: el bloqueo no aplicaría a ningún rastreador.',
  );
  assert.match(
    robots,
    /^[ \t]*Disallow:[ \t]*\/[ \t]*$/im,
    'dist/robots.txt no lleva `Disallow: /`: el sitio está expuesto para revisión, no para ' +
      'indexarse. Mientras dure, robots.txt bloquea todo el rastreo.',
  );
  const allowed = [...robots.matchAll(/^[ \t]*Allow:/gim)].map((match) => match[0].trim());
  assert.deepEqual(
    allowed,
    [],
    `dist/robots.txt tiene reglas \`Allow:\` (${allowed.join(', ')}) que reabren el rastreo ` +
      'junto a `Disallow: /`. Mientras dure la exposición temporal no se permite nada.',
  );
});

test('robots.txt no anuncia ningún sitemap mientras dure el noindex', () => {
  const dist = distDir();
  const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
  const sitemaps = readRobotsSitemaps(robots);
  assert.deepEqual(
    sitemaps,
    [],
    `dist/robots.txt anuncia [${sitemaps.join(', ')}] mientras todo el sitio pide \`noindex\`: ` +
      'un sitemap es una invitación a indexar y contradice la decisión. La línea `Sitemap:` ' +
      'se repone el día que se abra la indexación (ver README, «Exposición temporal sin indexar»).',
  );
});

test('ningún fichero del build menciona el dominio de muestra example.com', () => {
  const dist = distDir();
  const offenders = walk(dist)
    .filter((file) => readFileSync(file, 'utf8').includes(SAMPLE_DOMAIN))
    .map((file) => relative(dist, file));
  assert.deepEqual(
    offenders,
    [],
    `El dominio de muestra "${SAMPLE_DOMAIN}" sigue en el build: ${offenders.join(', ')}. ` +
      'Canónicas, Open Graph y sitemap salen de `SITE` en astro.config.mjs; si el subdominio ' +
      'de prueba no está ahí, esos ficheros anuncian una URL que no existe.',
  );
});

test('toda canónica del build apunta al dominio de SITE', () => {
  const site = readSite();
  const dist = distDir();
  const wrong = [];
  for (const file of walk(dist).filter((entry) => entry.endsWith('.html'))) {
    const html = readFileSync(file, 'utf8');
    const tags = [...html.matchAll(/<link\b[^>]*\brel="canonical"[^>]*>/g)].map(
      (match) => match[0],
    );
    const route = routeOf(dist, file);
    if (tags.length > 1) {
      wrong.push(`${route} (${tags.length} canónicas)`);
      continue;
    }
    for (const tag of tags) {
      const href = /\bhref="([^"]*)"/.exec(tag)?.[1] ?? '';
      if (!href.startsWith(`${site}/`)) {
        wrong.push(`${route} → "${href}"`);
      }
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `Hay canónicas fuera de SITE ("${site}"): ${wrong.join('; ')}. El dominio de la ` +
      'exposición temporal vive en `SITE` (astro.config.mjs) y en ningún otro sitio.',
  );
});
