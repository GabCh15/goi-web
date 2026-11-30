/**
 * Brand assets of the built site: the files in `public/`, the favicon and
 * social-image tags every page has to declare, the mark `<img>` of the header
 * lockup, and the clinical photographs the home (composición «Galería») uses.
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

/**
 * Medidas reales de un WebP, leídas de su cabecera (no del nombre del fichero).
 *
 * Contenedor RIFF: `RIFF` + tamaño + `WEBP` + un primer chunk que dice cómo se
 * guardaron las medidas. Se soportan las tres variantes que puede emitir un
 * codificador, porque el asset llega de fuera del repo y no se re-codifica:
 *   VP8X → lienzo extendido (1 + 24 bits LE de ancho y de alto).
 *   VP8L → sin pérdida (14 bits de ancho-1 y 14 de alto-1).
 *   VP8  → con pérdida (16 bits LE, de los que valen los 14 bajos).
 */
function webpSize(file) {
  const bytes = readFileSync(file);
  const label = String(file);
  assert.ok(
    bytes.length >= 30,
    `El WebP ${label} mide ${bytes.length} bytes: no llega a la cabecera, así que no se ` +
      'pueden leer sus medidas. Vuelve a copiarlo desde el material de la clínica.',
  );
  assert.equal(
    bytes.toString('ascii', 0, 4),
    'RIFF',
    `${label} no es un WebP (falta la firma RIFF). El material de la clínica se copia ` +
      'tal cual, sin re-codificar a otro formato.',
  );
  assert.equal(
    bytes.toString('ascii', 8, 12),
    'WEBP',
    `${label} es un RIFF pero no un WebP (falta la marca WEBP).`,
  );

  const chunk = bytes.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  }
  if (chunk === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8 ') {
    const startCode = bytes.subarray(23, 26).toString('hex');
    assert.equal(
      startCode,
      '9d012a',
      `${label} empieza con el chunk VP8 pero sin el código de sincronización ` +
        '(`9d012a`): el fichero está truncado o corrupto.',
    );
    return {
      width: bytes.readUInt16LE(26) & 0x3fff,
      height: bytes.readUInt16LE(28) & 0x3fff,
    };
  }
  assert.fail(
    `${label} no declara las medidas en un chunk conocido (encontrado "${chunk}"). ` +
      'Los WebP que publica el sitio son VP8X, VP8L o VP8.',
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

// ── Fotografías clínicas de la home ──────────────────────────────────────────

/**
 * Las fotografías que monta la home: la del equipo, que es la única imagen real
 * de la clínica, y tres de ambiente con licencia libre (Pexels) para la sección
 * de la consulta. Las dos comparativas antes/después se retiraron en noviembre
 * de 2026 junto con sus ficheros.
 *
 * Se listan aquí (y no se descubren del HTML) porque la lista es el contrato: si
 * la home deja de usar una, este suite tiene que decirlo en vez de encogerse en
 * silencio.
 */
const HOME_PHOTOS = [
  'img/direccion-goi.webp',
  'img/doctor-goi.webp',
  'img/equipo-completo-goi.webp',
  'img/sala-espera-goi.webp',
  'img/unidad-dental-goi.webp',
  'img/instrumental-goi.webp',
];

/**
 * La home publicada (`dist/index.html`). Es la única página que monta la
 * composición «Galería»; se busca por su ruta en el build, no por ser la
 * primera del recorrido.
 */
function homePage() {
  const dist = distDir();
  const file = join(dist, 'index.html');
  assert.ok(
    existsSync(file),
    `No hay home compilada en ${file}. Los tests leen dist/, así que el build tiene ` +
      'que correr antes: `npm run build` y después `npm test`.',
  );
  return readFileSync(file, 'utf8');
}

/** `<img>` del HTML compilado cuyo `src` es exactamente `path`. */
function imagesFor(html, path) {
  return [...html.matchAll(/<img\b[^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => attr(tag, 'src') === path);
}

test(`las ${HOME_PHOTOS.length} fotografías de la home están en public/ y en dist/`, () => {
  const dist = distDir();
  const missing = [];
  for (const name of HOME_PHOTOS) {
    const source = join(publicDir(), name);
    const built = join(dist, name);
    if (!existsSync(source)) {
      missing.push(`public/${name} (no existe)`);
      continue;
    }
    if (statSync(source).size === 0) {
      missing.push(`public/${name} (0 bytes)`);
      continue;
    }
    if (!existsSync(built)) {
      missing.push(`dist/${name} (no se publicó)`);
      continue;
    }
    // `public/` se copia byte a byte: un re-encode (o un reescalado) del WebP
    // cambiaría las medidas que el HTML declara y provocaría un salto de maqueta.
    if (!readFileSync(source).equals(readFileSync(built))) {
      missing.push(`dist/${name} (no es copia byte a byte de public/${name})`);
    }
  }
  assert.deepEqual(
    missing,
    [],
    `Fotografías de la home ausentes o alteradas: ${missing.join('; ')}. Se copian desde ` +
      '`clinicas/apps/public/img/goi-estetica/` a `public/img/` y `astro build` las publica ' +
      'en `dist/img/` sin tocarlas; un WebP re-codificado o reescalado deja de coincidir con ' +
      'el `width`/`height` que declara el HTML.',
  );
});

test('la home referencia cada fotografía con alt, width y height reales', () => {
  const html = homePage();
  const wrong = [];
  for (const name of HOME_PHOTOS) {
    const path = `/${name}`;
    const tags = imagesFor(html, path);
    if (tags.length === 0) {
      wrong.push(`${path} (no aparece en la home)`);
      continue;
    }
    // Una misma foto puede usarse en dos bloques (hero y galería): lo que se
    // exige es que CADA aparición declare alt descriptivo y su tamaño real.
    for (const tag of tags) {
    const alt = attr(tag, 'alt');
    if (alt === null || alt.trim() === '') {
      wrong.push(`${path} (alt ${alt === null ? 'ausente' : 'vacío'})`);
    }
    const width = Number(attr(tag, 'width'));
    const height = Number(attr(tag, 'height'));
    if (!(width > 0) || !(height > 0)) {
      wrong.push(`${path} (sin width/height explícitos)`);
      continue;
    }
    const size = webpSize(join(publicDir(), name));
    if (width !== size.width || height !== size.height) {
      wrong.push(
        `${path} (declara ${width}×${height} y el WebP mide ${size.width}×${size.height})`,
      );
    }
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `Fotografías mal publicadas en la home: ${wrong.join('; ')}. Cada una necesita un ` +
      '`alt` descriptivo (describe la foto, no la repite como adorno), y `width`/`height` ' +
      'con la medida intrínseca REAL del fichero —se lee de la cabecera WebP, no del ' +
      'nombre— para que la caja quede reservada antes de decodificar y nada se mueva al ' +
      'cargar.',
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
