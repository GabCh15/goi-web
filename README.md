# Clínica Dental Goi — sitio web

Sitio estático (SEO-first) de la Clínica Dental Goi, en Ciudad Real. Clon
arquitectónico del sitio de `clinicas/fades/web/`: mismo patrón de datos,
misma fábrica de meta/JSON-LD, mismas convenciones de rutas.

Estado actual: **16 páginas construidas**. Home, los cuatro silos (9 páginas de
servicio), la página local, contacto, la ficha del doctor y tres legales que
siguen en `noindex` hasta tener texto real. Todo dato clínico no verificado es
`[DATO REAL PENDIENTE]` con su motivo escrito: no hay datos inventados.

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
│   └── robots.txt          # Sitemap: debe coincidir con `site`
├── tests/
│   ├── site.test.mjs       # invariantes del dist/ compilado
│   ├── domain.test.mjs     # SITE == host de public/robots.txt
│   └── helpers/site.mjs    # lectura compartida de SITE y del build
├── .github/workflows/
│   ├── ci.yml              # check + build + test en cada push/PR
│   └── desplegar-vps.yml   # rsync de dist/ al VPS (secretos)
└── src/
    ├── data/clinic.ts      # fuente única de NAP y hechos de marca
    ├── layouts/BaseLayout.astro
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
- el sitemap lista exactamente las 13 URLs indexables y `robots.txt` anuncia
  `sitemap-index.xml` en el dominio de `SITE`;
- ninguna página publica `undefined`, `[object Object]` ni `NaN`;
- ninguna página referencia recursos de terceros, ni envía un `<form>`, ni
  incrusta un `<iframe>`;
- el copy publicado no tiene voseo (`entrá`, `tenés`, `querés`, `podés`,
  `sabés`, `mirá`, `andá`, `hacé`).

`tests/domain.test.mjs` extrae `SITE` de `astro.config.mjs` y exige que
`public/robots.txt` (la única copia inevitable, porque es un fichero estático)
anuncie el sitemap en ese mismo host. Si los dos valores se separan, el mensaje
nombra los dos.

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
ahí y el `Sitemap:` de `public/robots.txt` a la vez; `tests/domain.test.mjs`
frena el CI si se olvida uno de los dos.

## Reglas del proyecto

1. **El dominio vive en un único sitio.** La constante `SITE` de
   `astro.config.mjs` (marcada con `TODO(dominio)`) es la única fuente del
   dominio: canónicas, Open Graph, entradas del sitemap y destinos de
   `_redirects` se derivan de ella. `public/robots.txt` es la única excepción
   inevitable (es un fichero estático) y debe actualizarse a la vez. Nada de
   URLs absolutas escritas a mano en componentes, páginas o `seo.ts`.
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
