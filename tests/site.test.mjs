/**
 * Invariantes estructurales del sitio COMPILADO (`dist/`).
 *
 * Estos tests son la versión ejecutable del audit manual que se corría a mano
 * contra `dist/`: no comprueban el markdown ni los componentes, comprueban el
 * HTML, el JSON-LD, el sitemap y el robots.txt que se publican. Por eso leen
 * `dist/` y por eso el build tiene que existir antes de correrlos:
 * `npm run build && npm test`.
 *
 * Un test por invariante, y el mensaje de cada uno dice qué se rompió y dónde:
 * en CI el mensaje es todo lo que se ve.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  ROOT,
  distDir,
  readSite,
  readSitemapLocations,
} from './helpers/site.mjs';

/**
 * Inventario público de rutas: la ÚNICA lista del fichero.
 *
 * Un silo nuevo (por ejemplo `/ortodoncia/` con sus hijas) se añade aquí y en
 * ningún otro sitio: `kind` dice qué schema tiene que declarar la página, y el
 * sitemap esperado, las legales y las páginas de servicio se derivan de esta
 * misma tabla. `kind`:
 *
 *   home      → la portada, declara `Dentist`
 *   service   → página de contenido clínico: `MedicalWebPage` + `FAQPage` +
 *               `reviewedBy`
 *   physician → ficha del doctor que firma el contenido, declara `Physician`
 *   page      → página de sitio (contacto, dónde estamos): sin schema propio
 *   legal     → `noindex` y fuera del sitemap
 */
export const ROUTES = [
  { path: '/', kind: 'home' },
  { path: '/implantes-dentales/', kind: 'service' },
  { path: '/implantes-dentales/all-on-4/', kind: 'service' },
  { path: '/implantes-dentales/precio/', kind: 'service' },
  { path: '/estetica-dental/', kind: 'service' },
  { path: '/estetica-dental/carillas/', kind: 'service' },
  { path: '/estetica-dental/blanqueamiento/', kind: 'service' },
  { path: '/alineadores-invisibles/', kind: 'service' },
  { path: '/alineadores-invisibles/precio/', kind: 'service' },
  { path: '/odontopediatria/', kind: 'service' },
  { path: '/falta-de-dientes/', kind: 'service' },
  { path: '/falta-de-dientes/diente-caido/', kind: 'service' },
  { path: '/falta-de-dientes/falta-muela-hace-anos/', kind: 'service' },
  { path: '/falta-de-dientes/poco-hueso-maxilar/', kind: 'service' },
  { path: '/tratamiento-de-encias/', kind: 'service' },
  { path: '/tratamiento-de-encias/sangrado-encias/', kind: 'service' },
  { path: '/tratamiento-de-encias/encias-retraidas/', kind: 'service' },
  { path: '/tratamiento-de-encias/dientes-se-mueven/', kind: 'service' },
  { path: '/protesis-dentales/', kind: 'service' },
  { path: '/protesis-dentales/fija-o-removible/', kind: 'service' },
  { path: '/protesis-dentales/cuanto-dura/', kind: 'service' },
  { path: '/protesis-dentales/dentadura-se-mueve/', kind: 'service' },
  { path: '/ortodoncia/', kind: 'service' },
  { path: '/ortodoncia/brackets-o-invisible/', kind: 'service' },
  { path: '/ortodoncia/ortodoncia-en-adultos/', kind: 'service' },
  { path: '/ortodoncia/cuanto-tiempo-dura/', kind: 'service' },
  { path: '/clinica-dental-ciudad-real/', kind: 'page' },
  { path: '/contacto/', kind: 'page' },
  { path: '/equipo/javier-martinez-balda/', kind: 'physician' },
  { path: '/aviso-legal/', kind: 'legal' },
  { path: '/privacidad/', kind: 'legal' },
  { path: '/cookies/', kind: 'legal' },
  // Capa de pueblos (spec S4): hub + cinco páginas de localidad.
  { path: '/zonas/', kind: 'page' },
  { path: '/dentista-miguelturra/', kind: 'page' },
  { path: '/dentista-malagon/', kind: 'page' },
  { path: '/dentista-daimiel/', kind: 'page' },
  { path: '/dentista-almagro/', kind: 'page' },
  { path: '/dentista-puertollano/', kind: 'page' },
];

const routesOfKind = (kind) =>
  ROUTES.filter((route) => route.kind === kind).map((route) => route.path);

const SERVICE_ROUTES = routesOfKind('service');
const LEGAL_ROUTES = routesOfKind('legal');
const INDEXABLE_ROUTES = ROUTES.filter((route) => route.kind !== 'legal').map(
  (route) => route.path,
);

const CANONICAL_TAG = /<link\b[^>]*\brel="canonical"[^>]*>/g;
const CANONICAL_HREF = /\bhref="([^"]*)"/;

/** Fichero que sirve una ruta del sitio (`/a/b/` → `<dist>/a/b/index.html`). */
function pageFile(dist, route) {
  return join(dist, route.replace(/^\//, '').replace(/\/$/, ''), 'index.html');
}

let cache = null;

/** HTML de cada ruta del inventario que exista en `dist/` (las ausentes, fuera). */
function pages() {
  if (cache) return cache;
  const dist = distDir();
  assert.ok(
    existsSync(join(dist, 'index.html')),
    `No hay build que auditar en ${dist} (falta index.html). Los tests leen dist/, ` +
      'así que el build tiene que correr antes: `npm run build` y después `npm test`.',
  );
  const built = new Map();
  for (const { path } of ROUTES) {
    const file = pageFile(dist, path);
    if (existsSync(file)) built.set(path, readFileSync(file, 'utf8'));
  }
  cache = { dist, built };
  return cache;
}

/** Nodos JSON-LD de una página, aplanados; falla con la ruta si el bloque no es JSON. */
function jsonLdNodes(html, route) {
  const nodes = [];
  const blocks = html.matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  );
  for (const [, body] of blocks) {
    let data;
    try {
      data = JSON.parse(body);
    } catch (error) {
      assert.fail(
        `${route}: un bloque JSON-LD no es JSON válido (${error.message}). ` +
          'Un schema ilegible no lo indexa ningún buscador; arréglalo en src/lib/seo.ts.',
      );
    }
    nodes.push(...(Array.isArray(data) ? data : [data]));
  }
  return nodes.filter((node) => node && typeof node === 'object' && !Array.isArray(node));
}

/** Conjunto de `@type` declarados por los nodos de una página. */
function declaredTypes(nodes) {
  const types = new Set();
  for (const node of nodes) {
    const value = node['@type'];
    for (const type of Array.isArray(value) ? value : [value]) {
      if (typeof type === 'string') types.add(type);
    }
  }
  return types;
}

// ── Inventario y canónicas ───────────────────────────────────────────────────

test(`las ${ROUTES.length} rutas del inventario existen como index.html`, () => {
  const { dist, built } = pages();
  const missing = ROUTES.filter((route) => !built.has(route.path)).map(
    (route) => route.path,
  );
  assert.deepEqual(
    missing,
    [],
    `Faltan rutas en el build: ${missing.join(', ')}. Si son nuevas, añade la página ` +
      'en src/pages/ y la ruta en ROUTES (tests/site.test.mjs); si sobran, quítalas de ROUTES. ' +
      `Build auditado: ${dist}`,
  );
});

test('cada página tiene exactamente una canónica', () => {
  const { built } = pages();
  const wrong = [];
  for (const [route, html] of built) {
    const count = [...html.matchAll(CANONICAL_TAG)].length;
    if (count !== 1) wrong.push(`${route} (${count})`);
  }
  assert.deepEqual(
    wrong,
    [],
    'Cada página tiene que declarar `rel="canonical"` una sola vez (entre paréntesis, las ' +
      `que declara hoy): ${wrong.join(', ')}.`,
  );
});

test("la canónica de cada página es su propia URL absoluta", () => {
  const site = readSite();
  const { built } = pages();
  const wrong = [];
  for (const [route, html] of built) {
    const tag = [...html.matchAll(CANONICAL_TAG)][0];
    if (!tag) continue; // lo reporta el test de "exactamente una canónica"
    const href = CANONICAL_HREF.exec(tag[0])?.[1];
    const expected = site + route;
    if (href !== expected) wrong.push(`${route} → "${href}" (esperado "${expected}")`);
  }
  assert.deepEqual(
    wrong,
    [],
    'Hay canónicas que no apuntan a la URL pública de su propia página: ' +
      `${wrong.join('; ')}. Se derivan de SITE (astro.config.mjs) + la ruta; si el dominio ` +
      'cambió, cambia SITE y no cada página.',
  );
});

test('las canónicas son únicas entre páginas', () => {
  const { built } = pages();
  const seen = new Map();
  for (const [route, html] of built) {
    const tag = [...html.matchAll(CANONICAL_TAG)][0];
    const href = tag && CANONICAL_HREF.exec(tag[0])?.[1];
    if (!href) continue;
    seen.set(href, [...(seen.get(href) ?? []), route]);
  }
  const shared = [...seen].filter(([, routes]) => routes.length > 1);
  assert.deepEqual(
    shared,
    [],
    'Dos páginas comparten canónica, así que una le está diciendo a Google que la otra es ' +
      `la buena: ${shared.map(([href, routes]) => `${href} (${routes.join(', ')})`).join('; ')}.`,
  );
});

test('cada enlace interno apunta a una ruta construida', () => {
  const { dist, built } = pages();
  const broken = new Map();
  for (const [route, html] of built) {
    for (const [, href] of html.matchAll(/href="(\/[^"#?]*)"/g)) {
      if (href.startsWith('/_astro/')) continue; // asset del build, no es una ruta
      // Un favicon o cualquier fichero con extensión no es una ruta de página: el
      // href resuelve a un archivo publicado, no a <ruta>/index.html.
      if (/\.[a-z0-9]+$/i.test(href) && existsSync(join(dist, href.replace(/^\//, '')))) continue;
      if (existsSync(pageFile(dist, href))) continue;
      broken.set(href, [...(broken.get(href) ?? []), route]);
    }
  }
  const list = [...broken].map(([href, from]) => `${href} (en ${from.join(', ')})`);
  assert.deepEqual(
    list,
    [],
    `Enlaces internos que no resuelven a ninguna página del build: ${list.join('; ')}. ` +
      'Una ruta sin su `index.html` es un 404 en el hosting estático.',
  );
});

// ── JSON-LD ──────────────────────────────────────────────────────────────────

test('ninguna página repite un @id en su JSON-LD', () => {
  const { built } = pages();
  const wrong = [];
  for (const [route, html] of built) {
    const ids = jsonLdNodes(html, route)
      .map((node) => node['@id'])
      .filter((id) => typeof id === 'string');
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
    if (repeated.length > 0) wrong.push(`${route} (${[...new Set(repeated)].join(', ')})`);
  }
  assert.deepEqual(
    wrong,
    [],
    'Un grafo JSON-LD con `@id` duplicado se contradice a sí mismo: ' +
      `${wrong.join('; ')}. Cada entidad se declara una vez por página.`,
  );
});

test('cada página de servicio declara MedicalWebPage', () => {
  const { built } = pages();
  const wrong = [];
  for (const route of SERVICE_ROUTES) {
    const html = built.get(route);
    if (!html) continue; // lo reporta el test de inventario
    if (!declaredTypes(jsonLdNodes(html, route)).has('MedicalWebPage')) {
      wrong.push(route);
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas de contenido clínico sin \`MedicalWebPage\` (${SERVICE_ROUTES.length} esperadas): ` +
      `${wrong.join(', ')}. Es el tipo que enlaza la página con quién la revisa.`,
  );
});

test('cada página de servicio declara FAQPage', () => {
  const { built } = pages();
  const wrong = [];
  for (const route of SERVICE_ROUTES) {
    const html = built.get(route);
    if (!html) continue;
    if (!declaredTypes(jsonLdNodes(html, route)).has('FAQPage')) wrong.push(route);
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas de servicio sin \`FAQPage\`: ${wrong.join(', ')}. Si la página ya no tiene ` +
      'preguntas frecuentes, es que cambió el contenido: quítala también de ROUTES.',
  );
});

test('cada página de servicio lleva un reviewedBy con entidad', () => {
  const { built } = pages();
  const wrong = [];
  for (const route of SERVICE_ROUTES) {
    const html = built.get(route);
    if (!html) continue;
    const reviewed = jsonLdNodes(html, route).some((node) => {
      if (node['@type'] !== 'MedicalWebPage') return false;
      const value = node.reviewedBy;
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    });
    if (!reviewed) wrong.push(route);
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas de servicio con \`MedicalWebPage\` pero sin \`reviewedBy\` como objeto: ` +
      `${wrong.join(', ')}. Contenido de salud sin revisor identificado no debería publicarse.`,
  );
});

test('la ficha del doctor declara Physician', () => {
  const { built } = pages();
  const route = ROUTES.find((r) => r.kind === 'physician').path;
  const html = built.get(route);
  if (!html) return; // lo reporta el test de inventario
  assert.ok(
    declaredTypes(jsonLdNodes(html, route)).has('Physician'),
    `La ficha ${route} no declara \`Physician\`. Es la entidad a la que apunta el ` +
      '`reviewedBy` de todas las páginas de servicio: sin ella, esas referencias quedan rotas.',
  );
});

test('la home declara Dentist', () => {
  const { built } = pages();
  const route = ROUTES.find((r) => r.kind === 'home').path;
  const html = built.get(route);
  if (!html) return;
  assert.ok(
    declaredTypes(jsonLdNodes(html, route)).has('Dentist'),
    `La home (${route}) no declara \`Dentist\`. Es el schema de la clínica: NAP, horario y ` +
      'zona de servicio salen de ahí.',
  );
});

// ── Indexación ───────────────────────────────────────────────────────────────

test('las páginas legales llevan noindex', () => {
  const { built } = pages();
  const wrong = [];
  for (const route of LEGAL_ROUTES) {
    const html = built.get(route);
    if (!html) continue;
    const robots = [...html.matchAll(/<meta\b[^>]*\bname="robots"[^>]*>/g)]
      .map(([tag]) => tag)
      .join(' ');
    if (!/content="[^"]*noindex/.test(robots)) wrong.push(route);
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas legales sin \`<meta name="robots" content="noindex…">\`: ${wrong.join(', ')}. ` +
      'Mientras el texto sea un esqueleto no se pide indexarlas.',
  );
});

test('las páginas legales no aparecen en el sitemap', () => {
  const { dist } = pages();
  const listed = readSitemapLocations(dist);
  const leaked = LEGAL_ROUTES.filter((route) => listed.includes(readSite() + route));
  assert.deepEqual(
    leaked,
    [],
    `El sitemap anuncia páginas que se piden \`noindex\`: ${leaked.join(', ')}. ` +
      'El filtro de @astrojs/sitemap (astro.config.mjs) tiene que seguir excluyéndolas.',
  );
});

test(`el sitemap lista exactamente las ${INDEXABLE_ROUTES.length} URLs indexables`, () => {
  const site = readSite();
  const { dist } = pages();
  const listed = new Set(readSitemapLocations(dist));
  const expected = new Set(INDEXABLE_ROUTES.map((route) => site + route));
  const extra = [...listed].filter((url) => !expected.has(url)).sort();
  const missing = [...expected].filter((url) => !listed.has(url)).sort();
  assert.deepEqual(
    { extra, missing },
    { extra: [], missing: [] },
    `El sitemap no coincide con el inventario: sobran [${extra.join(', ')}] ` +
      `y faltan [${missing.join(', ')}]. Un silo nuevo se añade a ROUTES y sale de ahí.`,
  );
});

test('el robots.txt del build es el de public/, sin reescrituras', () => {
  const { dist } = pages();
  const built = readFileSync(join(dist, 'robots.txt'), 'utf8');
  const source = readFileSync(join(ROOT, 'public', 'robots.txt'), 'utf8');
  assert.equal(
    built,
    source,
    'El robots.txt publicado no es el de public/robots.txt. Es un fichero estático que se ' +
      'copia tal cual: si algo lo reescribe, el bloqueo del rastreo que audita ' +
      'tests/noindex.test.mjs puede no ser el que se publica. Repón la copia o quita quien lo ' +
      'reescribe.',
  );
});

// ── Higiene del HTML publicado ───────────────────────────────────────────────

test('ninguna página publica undefined, [object Object] ni NaN', () => {
  const { built } = pages();
  const leaks = [...built]
    .filter(([, html]) => />undefined<|\[object Object\]|NaN/.test(html))
    .map(([route]) => route);
  assert.deepEqual(
    leaks,
    [],
    `Marcado con valores sin interpolar: ${leaks.join(', ')}. Un dato \`null\` en ` +
      'src/data/clinic.ts tiene que omitirse, nunca renderizarse.',
  );
});

// Un enlace saliente no es un recurso: mandar a un paciente a wa.me o a Google
// Maps es legítimo. Lo que se prohíbe es que la página CARGUE código, estilos,
// tipografías o imágenes de otro origen.
const THIRD_PARTY_ALLOWED_RESOURCES = [
  'https://www.openstreetmap.org/export/embed.html',
];

test('ninguna página carga recursos de terceros', () => {
  const site = readSite();
  const { built } = pages();
  const external = new Set();
  for (const html of built.values()) {
    for (const [, , url] of html.matchAll(/<(script|img|link|iframe)[^>]*?(?:src|href)="(https?:\/\/[^"]+)"/g)) {
      if (!url.startsWith(site) && !THIRD_PARTY_ALLOWED_RESOURCES.some((a) => url.startsWith(a))) {
        external.add(url);
      }
    }
  }
  assert.deepEqual(
    [...external].sort(),
    [],
    `Recursos externos en el HTML: ${[...external].sort().join(', ')}. Sin terceros en el ` +
      '<head>: ni fuentes remotas, ni analytics, ni mapas embebidos.',
  );
});

// Un formulario sí está permitido desde que la cita se resuelve en el cliente
// (teléfono o WhatsApp): lo que sigue prohibido es un formulario que publique a
// un endpoint que no existe y prometa un envío que nunca ocurre.
test('ningún <form> publica a un endpoint inexistente', () => {
  const { built } = pages();
  const wrong = [...built]
    .filter(([, html]) => /<form[^>]*action=/i.test(html))
    .map(([r]) => r);
  assert.deepEqual(
    wrong,
    [],
    `Páginas con un \`<form action>\`: ${wrong.join(', ')}. No hay endpoint que lo reciba: un ` +
      'formulario publicado es un callejón sin salida, y la vía de contacto es el teléfono.',
  );
});

test('ningún <iframe> incrusta un tercero no previsto', () => {
  const { built } = pages();
  const iframes = (html) => [...html.matchAll(/<iframe[^>]*?src="([^"]+)"/g)].map((m) => m[1]);
  const wrong = [...built]
    .filter(([, html]) =>
      iframes(html).some((src) => !THIRD_PARTY_ALLOWED_RESOURCES.some((a) => src.startsWith(a))),
    )
    .map(([r]) => r);
  assert.deepEqual(
    wrong,
    [],
    `Páginas con un \`<iframe>\` de origen no permitido: ${wrong.join(', ')}. ` +
      'Solo se admite el embed de OpenStreetMap; cualquier otro inyecta código ajeno.',
  );
});

test('el copy publicado no tiene voseo', () => {
  const { built } = pages();
  // Los límites de palabra de JavaScript son ASCII, y "entrá"/"tenés" acaban en
  // vocal acentuada: se usan clases Unicode para no dejar pasar el voseo.
  const voseo =
    /(?<![\p{L}\p{N}_])(?:entrá|tenés|querés|podés|sabés|mirá|andá|hacé)(?![\p{L}\p{N}_])/gu;
  const found = [];
  for (const [route, html] of built) {
    for (const match of html.matchAll(voseo)) found.push(`${match[0]} en ${route}`);
  }
  assert.deepEqual(
    found,
    [],
    `Voseo en el copy publicado: ${found.join(', ')}. El sitio trata de usted / tutea ` +
      'neutro según el registro acordado; el voseo rioplatense no entra.',
  );
});
