/**
 * Interruptor de la exposición temporal: el sitio se publica, pero no se
 * indexa.
 *
 * El dueño decidió exponer el build en
 * `https://prueba-goi-seo.publiparadentistas.com` para revisarlo en real, con
 * la condición de no entrar en Google todavía. Mientras esta constante sea
 * `true`, `BaseLayout` emite `<meta name="robots" content="noindex, nofollow">`
 * en TODAS las páginas, por encima de lo que pida cada página.
 *
 * El bloqueo es redundante a propósito, en tres capas independientes:
 *
 *   1. meta robots  → este interruptor, aplicado en `BaseLayout` (head único).
 *   2. robots.txt   → `Disallow: /` en `public/robots.txt`, sin `Sitemap:`.
 *   3. tests        → `tests/noindex.test.mjs` audita el build publicado.
 *
 * Para abrir la indexación de verdad hay que apagar las tres a la vez; el
 * README («Exposición temporal sin indexar») tiene la lista exacta, y el test
 * se pone en rojo si alguna se queda atrás.
 */
export const TEMPORARY_NOINDEX = true;
