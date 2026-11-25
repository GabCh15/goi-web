/**
 * Las redirecciones heredadas tienen que apuntar a rutas que existen.
 *
 * `public/_redirects` es la fuente única del 301 de las landings antiguas de la
 * clínica (`/estetica`, `/alineadores`, `/implantes`, `/peques`), que hoy sirve
 * `clinicas/apps` y que son destino de campañas de Meta. Si alguien renombra una
 * ruta del sitio sin tocar este archivo, el anuncio empieza a caer en un 404 y
 * nadie se entera hasta que baja el ingreso de pacientes.
 *
 * Se corre después del build (`npm run build && npm test`) porque comprueba los
 * destinos contra `dist/`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, distDir } from './helpers/site.mjs';

const REDIRECTS = join(ROOT, 'public', '_redirects');

/** Las landings heredadas que el dominio tiene que seguir respondiendo. */
const LEGACY_SOURCES = ['/estetica', '/alineadores', '/implantes', '/peques'];

function parseRedirects(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => {
      const [from, to, code] = line.split(/\s+/);
      return { from, to, code };
    });
}

function pageExists(dist, path) {
  const clean = path.replace(/^\//, '').replace(/\/$/, '');
  const candidate = clean === '' ? join(dist, 'index.html') : join(dist, clean, 'index.html');
  return existsSync(candidate);
}

const rules = parseRedirects(readFileSync(REDIRECTS, 'utf8'));

test('el archivo de redirecciones declara reglas', () => {
  assert.ok(rules.length > 0, 'public/_redirects no tiene ninguna regla activa');
});

test('cada landing heredada tiene su 301', () => {
  for (const legacy of LEGACY_SOURCES) {
    const hit = rules.find((rule) => rule.from === legacy);
    assert.ok(hit, `falta la redirección de la landing heredada ${legacy}`);
    assert.equal(hit.code, '301', `${legacy} tiene que ser un 301 permanente, no ${hit.code}`);
  }
});

test('cada destino existe en el build', () => {
  const dist = distDir();
  const missing = rules
    .map((rule) => rule.to)
    .filter((to) => !to.includes('*') && !pageExists(dist, to));
  assert.deepEqual(
    [...new Set(missing)],
    [],
    'estos destinos de redirección no existen en dist/: si una ruta se renombró, ' +
      `actualiza public/_redirects — faltan ${missing.join(', ')}`,
  );
});

test('ningún destino apunta a sí mismo', () => {
  const loops = rules.filter((rule) => rule.from === rule.to);
  assert.deepEqual(loops, [], 'hay una redirección que apunta a su propio origen');
});

test('los destinos usan barra final, como el resto del sitio', () => {
  const noSlash = rules
    .filter((rule) => !rule.to.includes('*'))
    .filter((rule) => !rule.to.endsWith('/'))
    .map((rule) => `${rule.from} -> ${rule.to}`);
  assert.deepEqual(noSlash, [], 'con trailingSlash: always un destino sin barra provoca un salto extra');
});

test('todos los códigos son de redirección permanente', () => {
  const wrong = rules.filter((rule) => !['301', '308'].includes(rule.code));
  assert.deepEqual(wrong, [], 'solo 301 o 308: la landing cambió de URL y el cambio es definitivo');
});
