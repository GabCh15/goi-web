// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';
import tailwind from '@tailwindcss/vite';

// TODO(dominio): este es el ÚNICO lugar del repo donde vive el dominio.
// Toda canónica, entrada del sitemap, URL de Open Graph y destino de
// `public/_redirects` se deriva de este valor. Al confirmar el dominio real,
// se cambia acá y en `public/robots.txt` (la línea `Sitemap:`) y en ningún
// otro sitio.
// Dominio de MUESTRA: el real no está definido todavía. Al confirmarlo se cambia
// acá, en src/data/clinic.ts (url) y en public/robots.txt; los tests fallan si
// divergen.
export const SITE = 'https://goi.example.com';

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
