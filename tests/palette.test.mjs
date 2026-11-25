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
 * La paleta aprobada: dos azules y el blanco de los subtítulos de la referencia
 * del cliente. Once tokens, ni uno más: no hay acento cian.
 *
 * `role` es documentación del rol, no se comprueba: lo que se comprueba es el
 * nombre del token y su valor exacto.
 */
const TOKENS = [
  { token: 'field', value: '#1F4A53', role: 'banda de marca, relleno del botón primario' },
  { token: 'field-deep', value: '#16363D', role: 'banda del pie' },
  { token: 'field-text', value: '#FFFFFF', role: 'texto sobre la banda' },
  { token: 'field-muted', value: '#B9DBE0', role: 'texto secundario sobre la banda' },
  { token: 'paper', value: '#FFFFFF', role: 'fondo de página' },
  { token: 'tint', value: '#EFF5F7', role: 'banda de sección' },
  { token: 'ink', value: '#1F4A53', role: 'titulares y cuerpo' },
  { token: 'muted', value: '#4E6C74', role: 'texto secundario' },
  { token: 'line', value: '#D9E6EA', role: 'filetes' },
  { token: 'link', value: '#0E6E86', role: 'enlaces' },
  { token: 'accent', value: '#0E93A6', role: 'relleno, filete, subrayado, trazo de icono' },
];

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
      'El acento del sistema es el azul medio `#0E93A6`, que solo rellena, filetea, ' +
      'subraya o traza iconos: nunca lleva texto (3.66:1 sobre blanco, 2.66:1 sobre la banda).',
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
