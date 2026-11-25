# Clínica Dental Goi — sitio web

Sitio estático (SEO-first) de la Clínica Dental Goi, en Ciudad Real. Clon
arquitectónico del sitio de `clinicas/fades/web/`: mismo patrón de datos,
misma fábrica de meta/JSON-LD, mismas convenciones de rutas.

Estado actual: **16 páginas construidas**. Home, los cuatro silos (9 páginas de
servicio), la página local, contacto, la ficha del doctor y tres legales que
siguen en `noindex` hasta tener texto real. Todo dato clínico no verificado es
`[DATO REAL PENDIENTE]` con su motivo escrito: no hay datos inventados.

## Exposición temporal sin indexar

El build se publica en `https://prueba-goi-seo.publiparadentistas.com` (rsync de
`dist/` a `/srv/otros/goi/dist`) para revisarlo en real, pero **todavía no debe
entrar en Google**. El `noindex` está en tres capas independientes para que no
dependa de un solo fichero:

| Capa                            | Dónde                                                                                                                                     | Qué hace                                          |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `<meta name="robots" content="noindex, nofollow">` en todas las páginas | `src/lib/indexing.ts` (`TEMPORARY_NOINDEX`), aplicado en `src/layouts/BaseLayout.astro`, el único `<head>` del sitio | cada página lo pide, incluida la home y las legales |
| `robots.txt` con `User-agent: *` + `Disallow: /` y **sin** `Sitemap:` | `public/robots.txt` | ningún rastreador recibe una invitación a indexar  |
| Auditoría del build             | `tests/noindex.test.mjs`                                                                                                                   | falla si una página sale sin el meta, si `robots.txt` permite o anuncia sitemap, o si el build menciona el dominio de muestra |

El sitemap se sigue generando (`dist/sitemap-index.xml`) porque es la lista de
rutas indexables que hará falta el día que se abra; lo que no se hace es
anunciarlo. No hay un 404 propio en el build: si se añade uno, hereda el meta
robots por `BaseLayout` como cualquier otra página.

### El día que se quiera indexar de verdad

1. `src/lib/indexing.ts` → `TEMPORARY_NOINDEX = false`.
2. `public/robots.txt` → `Allow: /` en lugar de `Disallow: /` y reponer
   `Sitemap: <SITE>/sitemap-index.xml` con el host de `SITE`.
3. `tests/noindex.test.mjs` → sobra entero; se borra (o se invierte para vigilar
   lo contrario).
4. `npm run build && npm test`, y comprobar en `dist/` que el sitemap vuelve a
   estar anunciado.

Opcional y fuera del repo: el servidor que sirve `/srv/otros/goi/dist` puede
añadir `X-Robots-Tag: noindex, nofollow` como cuarta capa. No sustituye a las
tres de arriba, que son las que viajan con el build.

## Stack

| Pieza            | Versión / decisión                                              |
| ---------------- | --------------------------------------------------------------- |
| Framework        | Astro 6 (`output: 'static'`)                                    |
| Estilos          | Tailwind CSS v4 vía `@tailwindcss/vite` (sin `tailwind.config.js`) |
| Contenido        | `@astrojs/mdx` (integrado, sin colecciones todavía)             |
| Sitemap          | `@astrojs/sitemap` → `dist/sitemap-index.xml`                   |
| Lenguaje         | TypeScript (`astro/tsconfigs/strict`)                           |
| Idioma           | `es` — sitio monolingüe, sin rutas `/es/`                       |
| Rutas            | `trailingSlash: 'always'` (toda URL termina en `/`)             |
| Tipografía       | Bricolage Grotesque / DM Sans / Nunito, **sin fuentes remotas**  |

## Estructura

```
web/
├── astro.config.mjs        # site (dominio único), integraciones, vite
├── package.json
├── tsconfig.json
├── public/
│   └── robots.txt          # Disallow: / mientras dure el noindex temporal
├── tests/
│   ├── site.test.mjs       # invariantes del dist/ compilado
│   ├── noindex.test.mjs    # guardia de la exposición sin indexar
│   ├── domain.test.mjs     # SITE declarado una vez, sin copias a mano
│   └── helpers/site.mjs    # lectura compartida de SITE y del build
├── .github/workflows/
│   ├── ci.yml              # check + build + test en cada push/PR
│   └── desplegar-vps.yml   # rsync de dist/ al VPS (secretos)
└── src/
    ├── data/clinic.ts      # fuente única de NAP y hechos de marca
    ├── layouts/BaseLayout.astro
    ├── lib/indexing.ts     # TEMPORARY_NOINDEX (exposición sin indexar)
    ├── lib/seo.ts          # meta tags + builders de JSON-LD
    ├── pages/index.astro
    └── styles/global.css   # @import "tailwindcss" + tokens @theme
```

## Cómo ejecutarlo

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # genera dist/
npm run preview   # sirve dist/ en local
npm run check     # astro check (TypeScript en .astro y .ts)
npm test          # audita dist/ (requiere build previo)
npm run verify    # check + test, lo mismo que corre el CI
```

## Tests y despliegue

Dos suites de `node --test`, sin framework ni dependencias nuevas. Leen el
sitio **compilado**, no el fuente:

| Fichero                 | Qué guarda                                                          |
| ----------------------- | ------------------------------------------------------------------- |
| `tests/site.test.mjs`   | El sitio publicado, invariante por invariante (ver la lista abajo). |
| `tests/noindex.test.mjs`| Que el build siga sin pedir indexación (ver «Exposición temporal»). |
| `tests/domain.test.mjs` | Que el dominio se declare una sola vez.                             |

`tests/site.test.mjs` comprueba, con un test por invariante y un mensaje que
dice qué se rompió:

- las 16 rutas del inventario existen como `index.html`;
- cada página tiene **exactamente una** canónica, igual a su propia URL
  absoluta, y ninguna canónica se repite entre páginas;
- todo `href="/…"` interno resuelve a una ruta construida (los `/_astro/` son
  assets, no rutas);
- ningún `@id` se repite dentro del JSON-LD de una página;
- cada página de servicio declara `MedicalWebPage`, `FAQPage` y un `reviewedBy`
  como objeto; la ficha del doctor declara `Physician`; la home, `Dentist`;
- las tres legales llevan `noindex` y no aparecen en el sitemap;
- el sitemap lista exactamente las 13 URLs indexables (mientras dure la
  exposición temporal `robots.txt` no lo anuncia: eso lo audita
  `tests/noindex.test.mjs`);
- ninguna página publica `undefined`, `[object Object]` ni `NaN`;
- ninguna página referencia recursos de terceros, ni envía un `<form>`, ni
  incrusta un `<iframe>`;
- el copy publicado no tiene voseo (`entrá`, `tenés`, `querés`, `podés`,
  `sabés`, `mirá`, `andá`, `hacé`).

`tests/domain.test.mjs` extrae `SITE` de `astro.config.mjs` y exige que siga
siendo un origen https válido y que nadie vuelva a escribir el dominio a mano en
`public/robots.txt` (hoy ese fichero no lo menciona: durante la exposición
temporal bloquea el rastreo y no anuncia sitemap). Si los dos valores vuelven a
separarse, el mensaje nombra los dos.

`tests/noindex.test.mjs` audita las tres capas del `noindex` sobre el build: meta
robots en todas las páginas, `Disallow: /` sin `Allow:` ni `Sitemap:` en
`robots.txt`, y ningún `example.com` en `dist/`. Es el test que se pone rojo si
alguien expone el sitio sin querer.

**Los tests leen `dist/`, así que el build va primero.** Si `dist/` no existe,
la suite no revienta con un `ENOENT`: falla diciendo que hay que ejecutar
`npm run build`.

```bash
npm run build && npm test    # el orden importa
npm run check                # tipos; 0 errores antes de publicar
npm run verify               # check + test, exactamente lo que corre el CI
```

`GOI_DIST=<ruta>` apunta la suite a otra copia del build (por ejemplo para
comprobar que un invariante roto hace fallar el test sin tocar `dist/` ni
`src/`). Sin la variable se audita el `dist/` del paquete.

El inventario de rutas es **una sola lista**: la constante `ROUTES` al principio
de `tests/site.test.mjs`. Un silo nuevo se añade ahí (con su `kind`) y de esa
misma tabla salen las páginas de servicio, las legales y el sitemap esperado.

### Integración continua y despliegue

- `.github/workflows/ci.yml` — en cada push a cualquier rama y en cada pull
  request: `npm ci`, `npm run check`, `npm run build`, `npm test`. Cualquier
  paso en rojo deja el job en rojo. No despliega.
- `.github/workflows/desplegar-vps.yml` — en push a `main` y a mano
  (`workflow_dispatch`): compila, pasa los tests y sincroniza `dist/` en el
  servidor por `rsync` sobre `ssh`. Si falta algún secreto, el job **se salta**
  (no falla), que es lo que pasa en un fork.

Secretos que necesita el despliegue (Settings → Secrets and variables →
Actions), los cuatro obligatorios y **sin valores por defecto**:

| Secreto       | Para qué                                                        |
| ------------- | --------------------------------------------------------------- |
| `VPS_HOST`    | host o IP del servidor                                          |
| `VPS_USER`    | usuario SSH dueño del directorio de publicación                 |
| `VPS_SSH_KEY` | llave privada de ese usuario, propia de este repo               |
| `VPS_PATH`    | ruta absoluta del servidor donde se publica el build (`root` del servidor web) |

La ruta remota no está escrita en ningún sitio: sale de `VPS_PATH`. El `rsync`
va con `--delete`, así que ese directorio tiene que estar dedicado al build.

**Y el dominio sigue viviendo en `astro.config.mjs`**: es la única fuente de
canónicas, Open Graph y sitemap. Al confirmar el dominio real se cambia `SITE`
ahí y nada más; `public/robots.txt` ya no lo repite.

## Reglas del proyecto

1. **El dominio vive en un único sitio.** La constante `SITE` de
   `astro.config.mjs` (marcada con `TODO(dominio)`) es la única fuente del
   dominio: canónicas, Open Graph, entradas del sitemap y destinos de
   `_redirects` se derivan de ella. `public/robots.txt` tampoco lo escribe a
   mano: durante la exposición temporal no lo necesita (bloquea el rastreo y no
   anuncia sitemap) y el README dice cómo se repone el día que se abra la
   indexación. Nada de URLs absolutas escritas a mano en componentes, páginas o
   `seo.ts`.
2. **El logo es monocromo.** Una sola tinta (`--color-field` sobre claro,
   `--color-paper` sobre la banda verde). Sin degradados, sin sombras, sin
   versiones a color.
3. **Dato clínico desconocido = `null`.** Todo valor no verificado (NIF,
   WhatsApp, coordenadas, horario, perfiles sociales, dominio) vive en
   `src/data/clinic.ts` como `null` con un comentario `// motivo:`, o como
   `[DATO REAL PENDIENTE]` si es texto. Los builders de `src/lib/seo.ts` omiten
   las propiedades desconocidas en vez de emitir cadenas vacías: es preferible
   un schema incompleto a uno con datos falsos.
4. **Tokens visuales cerrados.** La paleta y los radios de `global.css` son los
   aprobados; no se añaden colores ad hoc en componentes. Las utilidades de
   Tailwind v4 se derivan de `@theme` (`bg-field`, `text-ink`,
   `rounded-card`, `font-display`, …).
5. **Foco accesible siempre.** `global.css` da contorno de 2px `--color-field`
   sobre fondo claro y 2px `--color-paper` dentro de la banda verde: cualquier
   contenedor con `bg-field` debe llevar además la clase marcadora `on-field`.
6. **Sin terceros en el `<head>`.** Nada de analytics, píxeles, mapas
   embebidos ni fuentes remotas. Si se añade un script, es una decisión
   explícita con su nota de consentimiento.
