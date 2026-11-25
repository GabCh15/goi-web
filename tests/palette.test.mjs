/**
 * Paleta del tema: los 11 tokens de color que declara `src/styles/global.css`,
 * tal como quedan en el CSS compilado de `dist/`.
 *
 * Es el pin que impide que la paleta vuelva a derivar: los componentes y las
 * páginas leen estos tokens por nombre (`bg-field`, `text-ink`, `border-line`,
 * `text-accent`…), así que un valor cambiado aquí cambia el sitio entero sin
 * que ningún otro fichero lo delate. Este suite audita el build, así que el
 * build tiene que existir antes: `npm run build && npm test`.
 *
 * `GOI_DIST` (ver `tests/helpers/site.mjs`) permite correr la suite contra una
 * COPIA del build, que es como se hace el control negativo: se muta un token en
 * la copia y se comprueba que este fichero falla sin tocar `dist/` ni `src/`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { distDir } from './helpers/site.mjs';

/**
 * La paleta aprobada: el azul medio manda y el azul oscuro es su paso profundo.
 * Once tokens, ni uno más: no hay acento cian.
 *
 * El azul medio `#0E93A6` es la banda de marca y solo admite TEXTO GRANDE:
 * blanco sobre él mide 3.66:1, que pasa el piso de 3:1 de WCAG 1.4.3 únicamente
 * con 24px o más en peso normal, o 18.66px (14pt) o más en negrita. Por eso
 * `field-muted` es el mismo blanco: sobre el azul medio no existe un tinte
 * secundario legible, y el texto secundario sale de la banda por diseño.
 *
 * `role` es documentación del rol, no se comprueba: lo que se comprueba es el
 * nombre del token y su valor exacto.
 */
const TOKENS = [
  { token: 'field', value: '#0E93A6', role: 'banda de marca: el azul medio, solo con texto grande' },
  { token: 'field-deep', value: '#1F4A53', role: 'banda del pie, relleno del botón primario y etiqueta del botón claro' },
  { token: 'field-text', value: '#FFFFFF', role: 'texto sobre la banda: solo texto grande (3.66:1)' },
  { token: 'field-muted', value: '#FFFFFF', role: 'no hay tinte secundario legible sobre el azul medio: el secundario sale de la banda' },
  { token: 'paper', value: '#FFFFFF', role: 'fondo de página' },
  { token: 'tint', value: '#EFF5F7', role: 'banda de sección' },
  { token: 'ink', value: '#1F4A53', role: 'titulares y cuerpo (9.71:1 sobre blanco)' },
  { token: 'muted', value: '#4E6C74', role: 'texto secundario (5.64:1 sobre blanco, 5.13:1 sobre tinte)' },
  { token: 'line', value: '#D9E6EA', role: 'filetes' },
  { token: 'link', value: '#0E6E86', role: 'enlaces (5.84:1 sobre blanco)' },
  { token: 'accent', value: '#0E93A6', role: 'filetes, subrayados y trazos de icono: relleno, nunca texto' },
];

/**
 * Piso de texto grande (WCAG 1.4.3): 24px en peso normal, 18.66px (14pt) en
 * negrita. Es el piso que hace legal el blanco sobre `--color-field`
 * (`#0E93A6`, 3.66:1): por debajo de esa talla no hay contraste suficiente.
 */
const LARGE_TEXT_PX = 18.66;

/** El cian retirado: no puede quedar ni en un comentario del CSS compilado. */
const RETIRED_CYAN = '#30d9ff';

/** Todos los ficheros regulares de `dist/`, con su ruta relativa al build. */
function distFiles(dist) {
  assert.ok(
    existsSync(join(dist, 'index.html')),
    `No hay build que auditar en ${dist} (falta index.html). Los tests leen dist/, ` +
      'así que el build tiene que correr antes: `npm run build` y después `npm test`.',
  );
  const files = [];
  for (const entry of readdirSync(dist, { recursive: true })) {
    const name = String(entry);
    const path = join(dist, name);
    // `recursive: true` también devuelve directorios: se auditan ficheros.
    if (!statSync(path).isFile()) continue;
    files.push({ name, path });
  }
  assert.ok(files.length > 0, `El build de ${dist} está vacío: no hay nada que auditar.`);
  return files;
}

/** Texto de las hojas de estilo compiladas (donde viven las variables del tema). */
function compiledCss(dist) {
  const sheets = distFiles(dist).filter((file) => file.name.endsWith('.css'));
  assert.ok(
    sheets.length > 0,
    `El build de ${dist} no contiene ninguna hoja de estilos (.css): ` +
      'sin ella no hay tokens que auditar, y el sitio se publicaría sin tema.',
  );
  return sheets.map((file) => readFileSync(file.path, 'utf8')).join('\n');
}

/**
 * Valor normalizado para comparar: el minificador baja a minúsculas y abrevia
 * `#FFFFFF` como `#fff`. Se expande a seis dígitos y se compara en minúsculas,
 * así que `#fff`, `#FFFFFF` y `#ffffff` son el mismo valor y nada más lo es.
 */
function normalizeColor(value) {
  const hex = value.trim().toLowerCase();
  if (!/^#[0-9a-f]{3}$/.test(hex) && !/^#[0-9a-f]{6}$/.test(hex)) return hex;
  if (hex.length === 4) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return hex;
}

/** Declaraciones `--color-<token>: <valor>` del CSS compilado, agrupadas por token. */
function declaredTokens(css) {
  const found = new Map();
  for (const [, name, value] of css.matchAll(/(--color-[a-z0-9-]+)\s*:\s*([^;}]*)/g)) {
    const key = name.slice('--color-'.length);
    if (!found.has(key)) found.set(key, []);
    found.get(key).push(value.trim());
  }
  return found;
}

test(`los ${TOKENS.length} tokens de color se declaran en el CSS compilado con el valor exacto`, () => {
  const dist = distDir();
  const declared = declaredTokens(compiledCss(dist));

  const missing = TOKENS.filter(({ token }) => !declared.has(token)).map(
    ({ token }) => `--color-${token}`,
  );
  assert.deepEqual(
    missing,
    [],
    `El CSS compilado en ${dist} no declara: ${missing.join(', ')}. ` +
      'Los tokens viven en el bloque `@theme` de `src/styles/global.css`, y Tailwind v4 ' +
      'descarta los que ninguna utilidad referencia; por eso `--color-accent` está en un ' +
      '`@theme static`. Si falta uno, el token se borró o se renombró en el tema.',
  );

  const wrong = [];
  for (const { token, value } of TOKENS) {
    for (const raw of declared.get(token)) {
      if (normalizeColor(raw) !== normalizeColor(value)) {
        wrong.push(`--color-${token}: ${raw} (la paleta dice ${value})`);
      }
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `El CSS compilado declara valores fuera de la paleta aprobada: ${wrong.join('; ')}. ` +
      'La paleta es la que el cliente eligió de su imagen de referencia (dos azules y el ' +
      'blanco de los subtítulos) y no se re-deriva: cambia el fichero, no el test, y ' +
      'actualiza a la vez `design/system.md` y `design/system.html`.',
  );
});

test('el cian retirado #30D9FF no aparece en ningún fichero del build', () => {
  const dist = distDir();
  const found = [];
  for (const file of distFiles(dist)) {
    const text = readFileSync(file.path, 'utf8').toLowerCase();
    if (text.includes(RETIRED_CYAN)) found.push(relative(dist, file.path) || file.name);
  }
  assert.deepEqual(
    found,
    [],
    `El cian ${RETIRED_CYAN.toUpperCase()} sigue en el build: ${found.join(', ')}. ` +
      'El azul medio del sistema es `#0E93A6`: es la banda de marca y, fuera de ella, ' +
      'solo rellena, filetea, subraya o traza iconos. Como texto sobre blanco da 3.66:1, ' +
      'así que nunca es color de letra.',
  );
});

/**
 * `font-size` en píxeles, o `null` si no se puede resolver sin navegador
 * (`var(...)`, `calc(...)`, palabras clave).
 */
function fontSizePx(value) {
  const match = /^(-?\d*\.?\d+)(px|rem|em)$/.exec(value.trim());
  if (!match) return null;
  const number = Number(match[1]);
  return match[2] === 'px' ? number : number * 16;
}

/**
 * Regla de texto grande en la banda, comprobada sobre el CSS compilado: ninguna
 * regla de la banda (`.on-field`) puede juntar un color de texto de la banda
 * (`--color-field-text` o `--color-field-muted`, los dos blancos) con un
 * `font-size` por debajo de 18.66px.
 *
 * Alcance real de la comprobación: solo ve las reglas que declaran color y
 * talla en el MISMO bloque. En este sitio el color de la banda se aplica con la
 * utilidad `text-field-text` y la talla con otra utilidad (`text-4xl`, …) en el
 * marcado, así que la combinación no aparece nunca dentro de una misma regla y
 * ninguna comprobación puramente CSS puede resolverla: haría falta calcular la
 * cascada del DOM compilado. El pin de los tokens (arriba) más la revisión de la
 * banda elemento por elemento son la garantía que queda.
 */
test('la banda no declara texto normal en blanco (ninguna regla junta el color de la banda con una talla menor de 18.66px)', () => {
  const css = compiledCss(distDir());
  const offenders = [];

  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    // Solo la banda: sobre `--color-field-deep` (azul oscuro) el blanco pequeño
    // sí es legal (9.71:1) y el pie lo usa así.
    if (!selector.includes('.on-field')) continue;
    if (!/(?:^|[;{])color:\s*var\(--color-field-(?:text|muted)\)/.test(body)) continue;
    const size = /font-size:\s*([^;}]+)/.exec(body);
    if (!size) continue;
    const px = fontSizePx(size[1]);
    if (px === null || px >= LARGE_TEXT_PX) continue;
    offenders.push(`${selector.trim()} → font-size: ${size[1].trim()}`);
  }

  assert.deepEqual(
    offenders,
    [],
    `La banda pinta texto blanco por debajo de ${LARGE_TEXT_PX}px: ${offenders.join('; ')}. ` +
      'El blanco sobre `--color-field` (#0E93A6) mide 3.66:1: solo pasa como texto grande ' +
      '(24px en peso normal o 18.66px en negrita). El texto de cuerpo y el secundario ' +
      'salen de la banda por diseño: van sobre papel, en `--color-ink` o `--color-muted`.',
  );
});

// ── Preservado: lo que el resto del sitio lee del mismo bloque ───────────────

test('los radios, los stacks tipográficos y el foco siguen como estaban', () => {
  const css = compiledCss(distDir());

  const radius = [];
  for (const [token, value] of [
    ['--radius-button', '6px'],
    ['--radius-card', '16px'],
  ]) {
    if (!new RegExp(`${token}\\s*:\\s*${value}`).test(css)) {
      radius.push(`${token} (se esperaba ${value})`);
    }
  }
  assert.deepEqual(
    radius,
    [],
    `El cambio de paleta no puede tocar los radios: ${radius.join(', ')}. ` +
      '`--radius-button` es 6px y `--radius-card` es 16px en `src/styles/global.css`.',
  );

  const fonts = [];
  for (const [token, family] of [
    ['--font-display', 'Bricolage Grotesque'],
    ['--font-body', 'DM Sans'],
  ]) {
    const declaration = new RegExp(`${token}\\s*:\\s*([^;}]+)`).exec(css);
    if (!declaration || !declaration[1].includes(`"${family}"`)) {
      fonts.push(`${token} sin "${family}"`);
    }
  }
  assert.deepEqual(
    fonts,
    [],
    `El cambio de paleta no puede tocar las familias tipográficas: ${fonts.join(', ')}. ` +
      'Los stacks declarados se mantienen aunque las fuentes no estén instaladas: la ' +
      'declarada va primero y el respaldo del sistema la completa.',
  );

  const focus = [
    ['sobre superficie clara', ':focus-visible{outline:2px solid var(--color-field)'],
    ['dentro de la banda', '.on-field :focus-visible{outline-color:var(--color-paper)'],
  ].filter(([, rule]) => !css.includes(rule));
  assert.deepEqual(
    focus.map(([where]) => where),
    [],
    'El foco visible es intocable: `:focus-visible` lleva un contorno de 2px en ' +
      '`--color-field` sobre superficie clara y `--color-paper` dentro de la banda ' +
      '(`.on-field`). Si el recorte de arriba falla, revisa el orden de las reglas en ' +
      '`src/styles/global.css`.',
  );
});
