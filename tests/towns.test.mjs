/**
 * Guarda anti-doorway de las páginas de pueblo: `/zonas/` (hub) y las cinco
 * `/dentista-<pueblo>/`.
 *
 * La política de spam de Google nombra como abuso de doorway las "páginas
 * dirigidas a regiones o ciudades concretas que embudan a los usuarios hacia
 * una sola página". Por eso cada página de pueblo tiene que ser un destino
 * final y no una variante de la misma landing con el nombre cambiado. El
 * invariante que se puede comprobar mecánicamente es el que está aquí:
 *
 *   - las seis rutas existen y el hub enlaza las cinco;
 *   - cada pueblo enlaza al menos a otros dos (no hay islas);
 *   - ninguna frase de 12 palabras o más se repite entre dos pueblos;
 *   - cada página publica sus datos exclusivos (distancia, población) y su
 *     propia canónica, y declara `areaServed` con su municipio;
 *   - ninguna página vuelve a declarar la clínica como negocio local con una
 *     dirección del pueblo: la sede es única y está en Ciudad Real.
 *
 * Alcance del guard de frases: el texto se extrae del bloque `<article
 * class="town-prose">`, que es la prosa propia del pueblo (el cuerpo MDX). La
 * NAP, el CTA, el pie y la navegación quedan fuera a propósito: son bloques
 * únicos del sitio (una dirección, un teléfono, una salida a `/contacto/`) y
 * repetirlos no convierte la página en un doorway. Lo que no puede repetirse
 * es el texto con el que cada pueblo se presenta.
 *
 * Como el resto de la suite, lee `dist/`, así que el build va primero:
 * `npm run build && npm test`. `GOI_DIST` (ver `tests/helpers/site.mjs`)
 * permite correr esta suite contra una COPIA del build: así se demuestra que
 * el guard falla cuando se duplica una frase, sin tocar `dist/` ni `src/`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { distDir, readSite } from './helpers/site.mjs';

/**
 * Los cinco pueblos y sus datos verificados, tal como tienen que leerse en la
 * página: distancia en coche desde la clínica (OSRM) con una decimal y coma, y
 * población del INE de 2025 con punto de millares. Las dos cadenas son la
 * representación renderizada, no el valor fuente: el valor fuente vive en el
 * frontmatter del MDX y en `src/lib/routes.ts` vive la ruta.
 *
 * Si un dato cambia, cambia en la fuente Y aquí: este fichero es el pin de lo
 * que el visitante lee.
 */
const TOWNS = [
  { slug: 'miguelturra', town: 'Miguelturra', distance: '4,9', population: '15.924' },
  { slug: 'malagon', town: 'Malagón', distance: '25,0', population: '7.827' },
  { slug: 'daimiel', town: 'Daimiel', distance: '35,6', population: '17.722' },
  { slug: 'almagro', town: 'Almagro', distance: '30,3', population: '9.190' },
  { slug: 'puertollano', town: 'Puertollano', distance: '40,1', population: '45.565' },
];

/** El hub que hace rastreables las páginas de pueblo. */
const HUB_ROUTE = '/zonas/';

const townRoute = (slug) => `/dentista-${slug}/`;

const ROUTES = [HUB_ROUTE, ...TOWNS.map(({ slug }) => townRoute(slug))];

/** Prosa propia del pueblo: es el único bloque que audita el guard de frases. */
const TOWN_ARTICLE =
  /<article\b[^>]*class="[^"]*\btown-prose\b[^"]*"[^>]*>([\s\S]*?)<\/article>/;

/** Entidades que Astro escapa en el texto y que hay que devolver a su glifo. */
const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
};

function decodeEntities(text) {
  return text.replace(/&(#?\w+);/g, (match, name) => ENTITIES[name] ?? match);
}

/** Fichero que sirve una ruta del sitio (`/a/b/` → `<dist>/a/b/index.html`). */
function pageFile(dist, route) {
  return join(dist, route.replace(/^\//, '').replace(/\/$/, ''), 'index.html');
}

let cache = null;

/** HTML de las seis rutas del inventario que existan en `dist/`. */
function pages() {
  if (cache) return cache;
  const dist = distDir();
  assert.ok(
    existsSync(join(dist, 'index.html')),
    `No hay build que auditar en ${dist} (falta index.html). Los tests leen dist/, ` +
      'así que el build tiene que correr antes: `npm run build` y después `npm test`.',
  );
  const built = new Map();
  for (const route of ROUTES) {
    const file = pageFile(dist, route);
    if (existsSync(file)) built.set(route, readFileSync(file, 'utf8'));
  }
  cache = { dist, built };
  return cache;
}

/** HTML de una ruta, o fallo nombrando la ruta que falta en el build. */
function page(route) {
  const html = pages().built.get(route);
  assert.ok(
    html,
    `Falta ${route} en el build. Una ruta de pueblo sin su index.html es un 404 en el ` +
      'hosting estático: revisa que exista la página en src/pages/ y, en el caso del ' +
      'pueblo, que src/lib/routes.ts registre su slug.',
  );
  return html;
}

/** Nodos JSON-LD de una página, aplanados; falla con la ruta si el bloque no es JSON. */
function jsonLdNodes(html, route) {
  const nodes = [];
  for (const [, body] of html.matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  )) {
    let data;
    try {
      data = JSON.parse(body);
    } catch (error) {
      assert.fail(
        `${route}: un bloque JSON-LD no es JSON válido (${error.message}). Un schema ` +
          'ilegible no lo indexa ningún buscador.',
      );
    }
    nodes.push(...(Array.isArray(data) ? data : [data]));
  }
  return nodes.filter(
    (node) => node && typeof node === 'object' && !Array.isArray(node),
  );
}

/** HTML interno de la prosa propia del pueblo. */
function articleHtml(html, route) {
  const match = TOWN_ARTICLE.exec(html);
  assert.ok(
    match,
    `${route}: no encuentro \`<article class="town-prose">\`. El guard de frases ` +
      'repetidas extrae el texto de ese bloque; si el layout lo renombra, el guard ' +
      'dejaría de auditar la prosa del pueblo sin avisar.',
  );
  return match[1];
}

/**
 * Texto plano de la prosa propia del pueblo, con espacios normalizados.
 *
 * El cierre de un bloque (`</p>`, `</h2>`, `</li>`…) se convierte en punto y
 * seguido para que cada párrafo y cada titular quede como unidad: si solo se
 * sustituyeran las etiquetas por espacios, el titular se pegaría al párrafo
 * siguiente y dos frases distintas se contarían como una.
 */
function articleText(html, route) {
  const text = articleHtml(html, route)
    .replace(/<\/(?:p|h[1-6]|li|ul|ol|blockquote|div)>/g, '. ')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities(text).replace(/\s+/g, ' ').trim();
}

/** Frases del texto: corte en puntuación final seguida de espacio. */
function sentences(text) {
  return text
    .split(/(?<=[.!?…])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

/** Palabras de una frase (los marcadores `[DATO REAL PENDIENTE]` cuentan). */
function wordCount(sentence) {
  return sentence.split(' ').filter((word) => word.length > 0).length;
}

/** Forma de comparación: minúsculas, sin puntuación de borde, espacios simples. */
function normalizeSentence(sentence) {
  return sentence
    .toLowerCase()
    .replace(/^[\s"'«»()[\]]+|[\s"'«»()[\].!?…]+$/g, '')
    .replace(/\s+/g, ' ');
}

/** Enlaces internos del HTML, sin anclas ni parámetros. */
function internalHrefs(html) {
  return new Set(
    [...html.matchAll(/href="(\/[^"#?]*)"/g)].map(([, href]) => href),
  );
}

const OTHER_TOWN_ROUTE = /^\/dentista-[a-z0-9-]+\/$/;

// ── Rutas y grafo de enlaces ─────────────────────────────────────────────────

test(`las ${ROUTES.length} rutas de pueblo (hub y cinco pueblos) existen`, () => {
  const { dist, built } = pages();
  const missing = ROUTES.filter((route) => !built.has(route));
  assert.deepEqual(
    missing,
    [],
    `Faltan rutas de pueblo en el build: ${missing.join(', ')}. El hub es ` +
      '`/zonas/` y cada pueblo vive en `/dentista-<slug>/`, con el slug en ' +
      '`src/lib/routes.ts`. ' +
      `Build auditado: ${dist}`,
  );
});

test('el hub /zonas/ enlaza las cinco páginas de pueblo', () => {
  const hub = page(HUB_ROUTE);
  const hrefs = internalHrefs(hub);
  const missing = TOWNS.map(({ slug }) => townRoute(slug)).filter(
    (route) => !hrefs.has(route),
  );
  assert.deepEqual(
    missing,
    [],
    `El hub ${HUB_ROUTE} no enlaza ${missing.join(', ')}. Sin ese enlace, cada ` +
      'página de pueblo es una isla: nada la descubre salvo el sitemap, y el hub ' +
      'deja de cumplir su función.',
  );
});

test('cada pueblo enlaza al menos a otros dos pueblos', () => {
  const wrong = [];
  for (const { slug } of TOWNS) {
    const route = townRoute(slug);
    const hrefs = internalHrefs(page(route));
    const others = [...hrefs].filter(
      (href) => OTHER_TOWN_ROUTE.test(href) && href !== route,
    );
    if (others.length < 2) {
      wrong.push(`${route} (${others.length}: ${others.join(', ') || 'ninguno'})`);
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas de pueblo con menos de dos enlaces a otros pueblos: ${wrong.join('; ')}. ` +
      'El grafo cruzado es lo que separa estas páginas de cinco landings sueltas; ' +
      'los slugs de `neighbours` del frontmatter son los que los producen.',
  );
});

// ── Guarda anti-duplicación ──────────────────────────────────────────────────

test('ninguna frase de 12 palabras o más se repite entre dos páginas de pueblo', () => {
  const MIN_WORDS = 12;
  /** Frase normalizada → rutas donde aparece. */
  const seen = new Map();
  for (const { slug } of TOWNS) {
    const route = townRoute(slug);
    for (const sentence of sentences(articleText(page(route), route))) {
      if (wordCount(sentence) < MIN_WORDS) continue;
      const key = normalizeSentence(sentence);
      if (!seen.has(key)) seen.set(key, { sentence, routes: new Set() });
      seen.get(key).routes.add(route);
    }
  }
  const shared = [...seen.values()].filter(({ routes }) => routes.size > 1);
  assert.deepEqual(
    shared.map(({ sentence, routes }) => `${[...routes].join(' ↔ ')}: "${sentence}"`),
    [],
    'Dos páginas de pueblo comparten una frase de 12 palabras o más. Eso es el ' +
      'patrón que Google llama doorway: la misma plantilla con el topónimo cambiado. ' +
      'Reescribe la frase desde lo que es distinto en ese pueblo (su ruta, su tiempo, ' +
      'su población, cómo se organiza la visita desde allí). Frases compartidas: ' +
      `${shared.map(({ sentence, routes }) => `[${[...routes].join(' ↔ ')}] ${sentence}`).join(' | ')}`,
  );
});

test('cada pueblo escribe al menos dos secciones propias', () => {
  const wrong = [];
  for (const { slug } of TOWNS) {
    const route = townRoute(slug);
    const sections = [...articleHtml(page(route), route).matchAll(/<h2\b/g)].length;
    if (sections < 2) wrong.push(`${route} (${sections})`);
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas de pueblo con menos de dos secciones '##': ${wrong.join(', ')}. La ` +
      'guarda pide al menos dos bloques de contenido exclusivo (cómo se llega, ' +
      'qué datos tiene el municipio, cómo se organiza la visita desde allí).',
  );
});

// ── Datos exclusivos, canónica y schema ──────────────────────────────────────

test('cada pueblo publica su propia distancia y su población', () => {
  const wrong = [];
  for (const { slug, town, distance, population } of TOWNS) {
    const route = townRoute(slug);
    const html = page(route);
    if (!html.includes(`${distance} km`)) {
      wrong.push(`${route} sin la distancia "${distance} km"`);
    }
    if (!html.includes(population)) {
      wrong.push(`${route} sin la población "${population}"`);
    }
    if (!html.includes(town)) wrong.push(`${route} sin nombrar "${town}"`);
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas de pueblo sin sus datos exclusivos: ${wrong.join('; ')}. Distancia en ` +
      'coche desde la clínica (OSRM) y población del INE 2025: si falta cualquiera de ' +
      'los dos, la página no tiene un solo dato que la diferencie de las otras cuatro.',
  );
});

test('cada pueblo tiene una canónica propia y declara areaServed con su municipio', () => {
  const site = readSite();
  const wrong = [];
  for (const { slug, town } of TOWNS) {
    const route = townRoute(slug);
    const html = page(route);
    const canonicals = [...html.matchAll(/<link\b[^>]*\brel="canonical"[^>]*>/g)];
    if (canonicals.length !== 1) {
      wrong.push(`${route} (${canonicals.length} canónicas)`);
    } else {
      const href = /\bhref="([^"]*)"/.exec(canonicals[0][0])?.[1];
      if (href !== site + route) {
        wrong.push(`${route} → canónica "${href}" (esperado "${site + route}")`);
      }
    }

    const areaServed = jsonLdNodes(html, route)
      .flatMap((node) =>
        node.areaServed === undefined
          ? []
          : Array.isArray(node.areaServed)
            ? node.areaServed
            : [node.areaServed],
      )
      .map((served) => (typeof served === 'string' ? served : served?.name))
      .filter((name) => typeof name === 'string');
    if (!areaServed.includes(town)) {
      wrong.push(`${route} con areaServed [${areaServed.join(', ')}] (falta ${town})`);
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas de pueblo con canónica o areaServed incorrectos: ${wrong.join('; ')}. ` +
      'La canónica de una página de pueblo es su propia URL (nunca la de la clínica ni ' +
      'la del hub), y `areaServed` es el municipio que esa página trata.',
  );
});

test('ninguna página de pueblo declara una segunda sede con dirección del municipio', () => {
  const wrong = [];
  for (const { slug, town } of TOWNS) {
    const route = townRoute(slug);
    for (const node of jsonLdNodes(page(route), route)) {
      const types = [node['@type']].flat().filter((type) => typeof type === 'string');
      const isBusiness = types.some((type) =>
        ['Dentist', 'LocalBusiness', 'MedicalBusiness', 'MedicalClinic'].includes(type),
      );
      if (!isBusiness) continue;
      const address = node.address;
      if (!address) continue;
      const text =
        typeof address === 'string' ? address : JSON.stringify(address);
      if (text.includes(town)) {
        wrong.push(`${route} (${types.join('/')} con dirección en ${town})`);
      }
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `Esquemas de negocio local con dirección en el pueblo: ${wrong.join('; ')}. GOI ` +
      'tiene una sola sede, en Calle Alamillo Alto 4, Ciudad Real: una dirección de ' +
      'pueblo en el JSON-LD declara una segunda sede que no existe.',
  );
});
