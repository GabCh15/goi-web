/**
 * Brand assets of the built site: the files in `public/`, the favicon and
 * social-image tags every page has to declare, and the mark `<img>` of the
 * header lockup.
 *
 * Like `tests/site.test.mjs`, this suite looks at the COMPILED output (`dist/`),
 * so the build has to exist first: `npm run build && npm test`.
 *
 * Two environment overrides exist only for negative controls (`dist/` or
 * `public/` copies). With neither set they point at the real package, which is
 * what CI audits:
 *   GOI_DIST   → build directory to audit (see `tests/helpers/site.mjs`).
 *   GOI_PUBLIC → static assets directory to audit (default `public/`).
 *
 * A missing brand asset has to fail with a message that NAMES the file: on CI
 * the message is all anyone sees, and "falta un asset" does not tell the
 * designer which one to re-export.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { ROOT, distDir, readSite } from './helpers/site.mjs';

/**
 * Directorio de assets estáticos. `GOI_PUBLIC` permite correr la suite contra
 * una COPIA de `public/` (control negativo: comprobar que un mark ausente hace
 * fallar el test sin tocar el repositorio).
 */
function publicDir() {
  const fromEnv = process.env.GOI_PUBLIC;
  return fromEnv ? resolve(fromEnv) : join(ROOT, 'public');
}

/** Los assets de marca que el build tiene que poder referenciar. */
const BRAND_ASSETS = [
  'img/goi-mark.png',
  'img/goi-mark-96.png',
  'img/logo-goi.png',
  'og-goi.png',
  'favicon.png',
  'favicon.ico',
];

/** Tarjeta social por defecto (la medida que anuncian las meta tags). */
const OG_IMAGE_PATH = '/og-goi.png';
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;

/** Proporción intrínseca de `public/img/goi-mark.png` (251×320). */
const MARK_RATIO = 251 / 320;

const attr = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? null;

/**
 * Comprueba que un asset existe y no está vacío.
 *
 * Exportada dentro del fichero para el test que audita el propio mensaje: un
 * control negativo solo sirve si el fallo nombra el fichero ausente.
 */
function assertBrandAsset(name) {
  const file = join(publicDir(), name);
  assert.ok(
    existsSync(file),
    `Falta el asset de marca \`public/${name}\` (buscado en ${file}). ` +
      'Los assets se generan fuera del repo y se copian a `public/`; si se perdió, ' +
      'vuelve a dejarlo con ese nombre exacto: el HTML, el favicon y la tarjeta social ' +
      'lo referencian por esa ruta.',
  );
  assert.ok(
    statSync(file).size > 0,
    `El asset de marca \`public/${name}\` existe pero está vacío (0 bytes). ` +
      'Un fichero truncado no se renderiza: vuelve a exportarlo.',
  );
}

/**
 * Páginas compiladas: cada `index.html` del build, con su ruta pública.
 *
 * Se recorre `dist/` en vez de reutilizar el inventario `ROUTES` de
 * `tests/site.test.mjs` (importarlo volvería a registrar sus tests aquí): esta
 * suite audita TODO lo que se publica, incluida una página que se añada sin
 * pasar por el inventario.
 */
function builtPages() {
  const dist = distDir();
  assert.ok(
    existsSync(join(dist, 'index.html')),
    `No hay build que auditar en ${dist} (falta index.html). Los tests leen dist/, ` +
      'así que el build tiene que correr antes: `npm run build` y después `npm test`.',
  );

  const pages = new Map();
  for (const entry of readdirSync(dist, { recursive: true })) {
    const parts = String(entry).split(/[\\/]/);
    if (parts[parts.length - 1] !== 'index.html') continue;
    parts.pop();
    const route = `/${parts.length > 0 ? `${parts.join('/')}/` : ''}`;
    pages.set(route, readFileSync(join(dist, String(entry)), 'utf8'));
  }
  assert.ok(
    pages.size > 0,
    `El build de ${dist} no contiene ningún index.html: no hay páginas que auditar.`,
  );
  return { dist, pages };
}

/** ¿La ruta absoluta `href` corresponde a un fichero publicado en el build? */
function published(dist, href) {
  return (
    href.startsWith('/') &&
    !href.startsWith('//') &&
    existsSync(join(dist, href.replace(/^\//, '')))
  );
}

/** Medidas reales de un PNG, leídas de la cabecera IHDR (no del nombre). */
function pngSize(file) {
  const bytes = readFileSync(file);
  assert.ok(
    bytes.length >= 24,
    `El PNG ${file} mide ${bytes.length} bytes: no llega a la cabecera IHDR, así que no ` +
      'se pueden leer sus medidas. Vuelve a exportarlo.',
  );
  assert.equal(
    bytes.subarray(0, 8).toString('hex'),
    '89504e470d0a1a0a',
    `${file} no es un PNG (firma incorrecta). La tarjeta social tiene que ser PNG real.`,
  );
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

// ── Assets en `public/` ──────────────────────────────────────────────────────

test(`los ${BRAND_ASSETS.length} assets de marca están en public/ y no están vacíos`, () => {
  for (const name of BRAND_ASSETS) assertBrandAsset(name);
});

test('el chequeo de assets nombra en el mensaje el fichero que falta', () => {
  // Guarda el contrato del control negativo: si el aviso no nombra el fichero,
  // el fallo en CI no dice qué asset hay que reponer.
  assert.throws(
    () => assertBrandAsset('img/goi-mark-ausente.png'),
    /goi-mark-ausente\.png/,
    'El mensaje de un asset ausente tiene que incluir su ruta.',
  );
});

test(`public/og-goi.png mide exactamente ${OG_IMAGE_WIDTH}×${OG_IMAGE_HEIGHT}`, () => {
  const file = join(publicDir(), 'og-goi.png');
  assert.ok(
    existsSync(file),
    `Falta \`public/og-goi.png\` (buscado en ${file}): sin él, las meta tags ` +
      '\`og:image\` del build apuntan a un 404.',
  );
  const size = pngSize(file);
  assert.deepEqual(
    { width: size.width, height: size.height },
    { width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT },
    `\`public/og-goi.png\` mide ${size.width}×${size.height} y las meta tags anuncian ` +
      `${OG_IMAGE_WIDTH}×${OG_IMAGE_HEIGHT}. ` +
      'La cabecera IHDR del PNG es la que manda: si cambian las medidas, se actualizan ' +
      'el fichero y `og:image:width`/`og:image:height` de `src/lib/seo.ts` a la vez.',
  );
});

// ── Favicon ──────────────────────────────────────────────────────────────────

test('cada página compilada enlaza un favicon publicado', () => {
  const { dist, pages } = builtPages();
  const wrong = [];
  for (const [route, html] of pages) {
    const icons = [...html.matchAll(/<link\b[^>]*\brel="icon"[^>]*>/g)].map(
      ([tag]) => tag,
    );
    if (icons.length === 0) {
      wrong.push(`${route} (sin \`rel="icon"\`)`);
      continue;
    }
    for (const tag of icons) {
      const href = attr(tag, 'href');
      if (!href || !published(dist, href)) {
        wrong.push(`${route} (${href ?? 'sin href'} no existe en el build)`);
      }
    }
    const apple = [...html.matchAll(/<link\b[^>]*\brel="apple-touch-icon"[^>]*>/g)].map(
      ([tag]) => tag,
    );
    if (apple.length === 0) wrong.push(`${route} (sin \`apple-touch-icon\`)`);
    for (const tag of apple) {
      const href = attr(tag, 'href');
      if (!href || !published(dist, href)) {
        wrong.push(`${route} (apple-touch-icon ${href ?? 'sin href'} no existe)`);
      }
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas sin favicon servible: ${wrong.join('; ')}. Los iconos los declara ` +
      '`src/layouts/BaseLayout.astro` y los ficheros viven en `public/` (favicon.ico, ' +
      'favicon.png). Un `<link rel="icon">` a una ruta inexistente es un 404 silencioso ' +
      'en cada visita.',
  );
});

// ── Tarjeta social ───────────────────────────────────────────────────────────

test("cada página declara og:image y twitter:image en el dominio del sitio", () => {
  const site = readSite();
  const { dist, pages } = builtPages();
  const wrong = [];
  for (const [route, html] of pages) {
    const tags = [...html.matchAll(/<meta\b[^>]*\bproperty="og:image"[^>]*>/g)].map(
      ([tag]) => tag,
    );
    if (tags.length !== 1) {
      wrong.push(`${route} (${tags.length} \`og:image\`)`);
      continue;
    }
    const url = attr(tags[0], 'content');
    if (!url) {
      wrong.push(`${route} (\`og:image\` sin content)`);
      continue;
    }
    if (!url.startsWith(`${site}/`)) {
      wrong.push(`${route} (${url} no está en ${site})`);
      continue;
    }
    if (!published(dist, new URL(url).pathname)) {
      wrong.push(`${route} (${url} no existe en el build)`);
    }

    const twitter = [...html.matchAll(/<meta\b[^>]*\bname="twitter:image"[^>]*>/g)].map(
      ([tag]) => tag,
    );
    if (twitter.length !== 1 || attr(twitter[0], 'content') !== url) {
      wrong.push(`${route} (\`twitter:image\` no coincide con \`og:image\`)`);
    }

    const width = [...html.matchAll(/<meta\b[^>]*\bproperty="og:image:width"[^>]*>/g)].map(
      ([tag]) => attr(tag, 'content'),
    );
    const height = [...html.matchAll(/<meta\b[^>]*\bproperty="og:image:height"[^>]*>/g)].map(
      ([tag]) => attr(tag, 'content'),
    );
    if (width.length !== 1 || width[0] !== String(OG_IMAGE_WIDTH)) {
      wrong.push(`${route} (\`og:image:width\` = ${width.join(',') || 'ausente'})`);
    }
    if (height.length !== 1 || height[0] !== String(OG_IMAGE_HEIGHT)) {
      wrong.push(`${route} (\`og:image:height\` = ${height.join(',') || 'ausente'})`);
    }

    const alt = [...html.matchAll(/<meta\b[^>]*\bproperty="og:image:alt"[^>]*>/g)].map(
      ([tag]) => attr(tag, 'content'),
    );
    if (alt.length !== 1 || !alt[0]?.includes('Goi')) {
      wrong.push(`${route} (\`og:image:alt\` no nombra la clínica)`);
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `Páginas sin tarjeta social correcta: ${wrong.join('; ')}. \`src/lib/seo.ts\` emite ` +
      `\`og:image\` → \`${OG_IMAGE_PATH}\` (${OG_IMAGE_WIDTH}×${OG_IMAGE_HEIGHT}) derivada ` +
      'del `site` cuando la página no pasa la suya. Una URL absoluta de otro dominio, o un ' +
      'fichero que no está en `dist/`, deja la tarjeta rota al compartir.',
  );
});

// ── Lockup del header ────────────────────────────────────────────────────────

test('el mark del HTML compilado es decorativo y reserva su caja', () => {
  const { pages } = builtPages();
  const wrong = [];
  let marks = 0;
  for (const [route, html] of pages) {
    const images = [...html.matchAll(/<img\b[^>]*\bsrcset="[^"]*goi-mark[^"]*"[^>]*>/g)].map(
      ([tag]) => tag,
    );
    if (images.length === 0) continue;
    for (const tag of images) {
      marks += 1;
      const alt = attr(tag, 'alt');
      const width = Number(attr(tag, 'width'));
      const height = Number(attr(tag, 'height'));
      if (alt !== '') wrong.push(`${route} (alt=${alt === null ? 'ausente' : `"${alt}"`})`);
      if (!(width > 0) || !(height > 0)) {
        wrong.push(`${route} (sin width/height explícitos)`);
      } else if (Math.abs(width / height - MARK_RATIO) > 0.01) {
        wrong.push(`${route} (${width}×${height} no respeta 251×320)`);
      }
      const srcset = attr(tag, 'srcset') ?? '';
      for (const expected of ['/img/goi-mark-96.png 96w', '/img/goi-mark.png 320w']) {
        if (!srcset.includes(expected)) wrong.push(`${route} (srcset sin "${expected}")`);
      }
      const anchorStart = html.lastIndexOf('<a ', html.indexOf(tag));
      const anchorEnd = html.indexOf('>', anchorStart);
      const anchor = anchorStart === -1 ? '' : html.slice(anchorStart, anchorEnd + 1);
      if (attr(anchor, 'href') !== '/') {
        wrong.push(`${route} (el mark no vive en un enlace a "/")`);
      }
      if (attr(anchor, 'aria-label') !== null) {
        wrong.push(`${route} (el enlace lleva aria-label)`);
      }
    }
  }
  assert.ok(
    marks > 0,
    'Ninguna página compilada contiene el mark de la marca (`/img/goi-mark*.png` en el ' +
      '`srcset`): `BrandMark.astro` no está montado en la cabecera ni en la banda de servicio.',
  );
  assert.deepEqual(
    wrong,
    [],
    `Problemas en el mark de marca: ${wrong.join('; ')}. La imagen es decorativa ` +
      '(`alt=""` + `aria-hidden`) porque el wordmark "GOI" ya da el nombre accesible del ' +
      'enlace; `width`/`height` con la proporción real (251×320) reservan la caja antes de ' +
      'que la imagen decodifique, así que no hay layout shift.',
  );
});
