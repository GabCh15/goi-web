// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';
import tailwind from '@tailwindcss/vite';

// TODO(dominio): este es el ÚNICO lugar del repo donde vive el dominio.
// Toda canónica, entrada del sitemap, URL de Open Graph y destino de
// `public/_redirects` se deriva de este valor.
// Hoy es el SUBDOMINIO DE PRUEBA: el sitio se expone ahí sólo para revisión,
// sin indexar (ver `src/lib/indexing.ts` y el README, «Exposición temporal sin
// indexar»). Al confirmar el dominio real de producción se cambia acá; es el
// único sitio donde se escribe el dominio, y los tests fallan si el build
// anuncia otro.
export const SITE = 'https://prueba-goi-seo.publiparadentistas.com';

// https://astro.build/config
export default defineConfig({
  site: SITE,
  output: 'static',
  // Con 'always' la canónica y el sitemap apuntan a `/ruta/`, que es la URL
  // que devuelve 200 en el hosting estático, y los destinos de `_redirects`
  // no encadenan un salto extra.
  trailingSlash: 'always',
  // Sitio monolingüe (es). `locales` alimenta `Astro.currentLocale`; sin
  // `routing` Astro no genera prefijos `/es/` ni redirecciones de idioma.
  i18n: {
    defaultLocale: 'es',
    locales: ['es'],
  },
  integrations: [
    sitemap({
      // Las tres legales llevan `noindex` mientras su texto es un esqueleto con
      // placeholders: anunciarlas en el sitemap sería pedir indexación de lo que
      // la propia página rechaza. Al aprobar los textos reales se quita el
      // `noindex` y se saca la ruta de esta lista.
      //
      // Mientras dure la exposición temporal (`TEMPORARY_NOINDEX`) todo el sitio
      // pide `noindex`, así que además `public/robots.txt` NO anuncia este
      // sitemap: se genera para el día que se abra la indexación, pero no se
      // invita a nadie a leerlo. `tests/noindex.test.mjs` lo comprueba.
      filter: (page) =>
        !['/aviso-legal/', '/privacidad/', '/cookies/']
          .includes(new URL(page).pathname),
    }),
    mdx(),
  ],
  vite: {
    // Astro 6 requiere Vite 7 — unificado vía "overrides" en package.json
    // (@tailwindcss/vite + astro comparten una sola copia de Vite 7).
    plugins: [tailwind()],
  },
  prefetch: {
    defaultStrategy: 'hover',
  },
  build: {
    inlineStylesheets: 'auto',
  },
});
