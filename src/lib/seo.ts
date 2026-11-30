/**
 * Utilidades SEO: meta tags por página y JSON-LD (Schema.org).
 *
 * Consumidas por `src/layouts/BaseLayout.astro` (meta head + structured data) y
 * por las páginas que inyectan schema específico (Dentist, MedicalWebPage,
 * Physician, BreadcrumbList, FAQPage).
 *
 * Regla del repo: este módulo NUNCA hardcodea un dominio. Toda URL se construye
 * resolviendo una ruta contra el `site` que recibe como argumento (el mismo
 * valor único de `astro.config.mjs`). Si un dato de la clínica es `null`, la
 * propiedad se omite del schema en lugar de emitirse vacía.
 *
 * Referencia de tipos: https://schema.org
 */

import { clinic, type Clinic, type Weekday } from '../data/clinic';

// ---------------------------------------------------------------------------
// Tipos públicos
// ---------------------------------------------------------------------------

/** Datos necesarios para generar el `<head>` SEO de una página. */
export interface MetaPage {
  /** Título de la página (se le añade " | Clínica Dental Goi" si no lo incluye). */
  title: string;
  /** Meta description (objetivo 150–160 caracteres). */
  description: string;
  /**
   * URL canónica. Absoluta; si se pasa una ruta relativa se resuelve contra
   * `site`. Por defecto: la raíz del sitio.
   */
  canonical?: string;
  /**
   * URL absoluta (o ruta) de la imagen Open Graph. Sin valor se usa la tarjeta
   * social por defecto de `public/og-goi.png` (1200×630).
   */
  ogImage?: string;
  /** Tipo Open Graph (por defecto `website`). */
  ogType?: string;
  /** Si es true, se emite `<meta name="robots" content="noindex, nofollow">`. */
  noindex?: boolean;
}

/** Descriptor de etiqueta de `<head>` que BaseLayout renderiza. */
export type MetaTag =
  | { kind: 'title'; content: string }
  | { kind: 'meta'; attr: 'name' | 'property'; key: string; content: string }
  | { kind: 'link'; rel: string; href: string; hreflang?: string };

/** Cualquier objeto serializable como JSON-LD. */
export type JsonLdSchema = Record<string, unknown>;

export interface BreadcrumbItem {
  name: string;
  /** URL absoluta del paso. */
  url: string;
}

export interface FAQItem {
  question: string;
  answer: string;
}

/** Página de contenido de salud firmada por el revisor médico. */
export interface MedicalPageInput {
  /** Ruta de la página, con barra final (p. ej. `/implantes-dentales/`). */
  path: string;
  name: string;
  description?: string;
}

// ---------------------------------------------------------------------------
// Constantes internas
// ---------------------------------------------------------------------------

const SCHEMA_CONTEXT = 'https://schema.org';

const BRAND_SUFFIX = ` | ${clinic.name}`;

const SCHEMA_DAYS: Record<Weekday, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

/**
 * `@id` (ruta, sin dominio) de la persona que revisa el contenido de salud.
 *
 * Se define una sola vez: el nodo `Physician` y el `reviewedBy` de cada
 * `MedicalWebPage` se construyen a partir de esta misma ruta, así Google
 * resuelve que es la misma persona en todas las páginas. La versión absoluta
 * se obtiene con `new URL(MEDICAL_REVIEWER_ID, site)`.
 */
export const MEDICAL_REVIEWER_ID = `/equipo/${clinic.doctor.slug}/#physician`;

/**
 * Tarjeta social por defecto (`public/og-goi.png`, 1200×630).
 *
 * A diferencia de los datos de la clínica, este valor SÍ se conoce: el fichero
 * está en el build, así que toda página sin imagen propia anuncia una tarjeta
 * real en vez de quedarse sin `og:image`.
 */
const DEFAULT_OG_IMAGE = '/og-goi.png';
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;

/** Texto alternativo de la tarjeta: nombra la clínica y su ciudad. */
const OG_IMAGE_ALT = `${clinic.name} — clínica dental en ${clinic.address.city}`;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resuelve una ruta contra el dominio único recibido como argumento. */
function absoluteUrl(site: string, path: string): string {
  return new URL(path, site).href;
}

/**
 * Devuelve una copia del objeto sin las propiedades cuyo valor es `null`,
 * `undefined` o cadena vacía: un dato desconocido no se emite.
 */
function withoutUnknown(source: Record<string, unknown>): JsonLdSchema {
  return Object.fromEntries(
    Object.entries(source).filter(
      ([, value]) =>
        value !== null &&
        value !== undefined &&
        value !== '' &&
        !(Array.isArray(value) && value.length === 0),
    ),
  );
}

/** Referencia compacta al dentista (provider) para schemas anidados. */
function dentistRef(site: string, clinicData: Clinic): JsonLdSchema {
  return withoutUnknown({
    '@type': 'Dentist',
    '@id': absoluteUrl(site, '/#dentist'),
    name: clinicData.name,
    telephone: clinicData.phoneTel,
  });
}

/** Nodo de la persona revisora, referenciado por `@id` desde las páginas. */
function medicalReviewer(site: string) {
  return withoutUnknown({
    '@type': 'Person',
    '@id': absoluteUrl(site, MEDICAL_REVIEWER_ID),
    name: clinic.doctor.name,
    // motivo: cargo profesional no verificado; no se declara `jobTitle`.
    url: absoluteUrl(site, `/equipo/${clinic.doctor.slug}/`),
    /* Identificador profesional: el número de colegiado es lo que permite
       comprobar que quien firma el contenido existe y está habilitado. */
    identifier: clinic.doctor.collegiateNumber
      ? {
          '@type': 'PropertyValue',
          name: 'Número de colegiado',
          value: clinic.doctor.collegiateNumber,
        }
      : null,
  });
}

// ---------------------------------------------------------------------------
// Meta tags
// ---------------------------------------------------------------------------

/**
 * Genera las etiquetas del `<head>` SEO: title, description, canonical,
 * robots, Open Graph, Twitter Cards y hreflang (sitio monolingüe es-ES).
 *
 * @param page Datos de la página.
 * @param site Dominio canónico (el `site` de `astro.config.mjs`).
 */
export function generateMetaTags(page: MetaPage, site: string): MetaTag[] {
  const fullTitle = page.title.includes(clinic.name)
    ? page.title
    : `${page.title}${BRAND_SUFFIX}`;

  const canonical = page.canonical
    ? absoluteUrl(site, page.canonical)
    : absoluteUrl(site, '/');

  // La tarjeta social es un fichero que existe en el build, no un dato
  // desconocido: por eso siempre se emite. Las medidas solo se anuncian para
  // la tarjeta por defecto (1200×630); la de una página concreta no se conoce
  // desde aquí y no se inventa.
  const ogImage = absoluteUrl(site, page.ogImage ?? DEFAULT_OG_IMAGE);
  const ogImageIsDefault = page.ogImage === undefined;

  const tags: MetaTag[] = [
    { kind: 'title', content: fullTitle },
    { kind: 'meta', attr: 'name', key: 'description', content: page.description },
    { kind: 'link', rel: 'canonical', href: canonical },
    // Robótica de indexación explícita: indexable salvo `noindex`.
    {
      kind: 'meta',
      attr: 'name',
      key: 'robots',
      content: page.noindex ? 'noindex, nofollow' : 'index, follow',
    },
    // Open Graph
    { kind: 'meta', attr: 'property', key: 'og:site_name', content: clinic.name },
    { kind: 'meta', attr: 'property', key: 'og:title', content: fullTitle },
    { kind: 'meta', attr: 'property', key: 'og:description', content: page.description },
    { kind: 'meta', attr: 'property', key: 'og:type', content: page.ogType ?? 'website' },
    { kind: 'meta', attr: 'property', key: 'og:url', content: canonical },
    { kind: 'meta', attr: 'property', key: 'og:locale', content: 'es_ES' },
    { kind: 'meta', attr: 'property', key: 'og:image', content: ogImage },
    { kind: 'meta', attr: 'property', key: 'og:image:alt', content: OG_IMAGE_ALT },
    // Twitter Cards (la imagen se anuncia con la misma URL que Open Graph)
    { kind: 'meta', attr: 'name', key: 'twitter:card', content: 'summary_large_image' },
    { kind: 'meta', attr: 'name', key: 'twitter:title', content: fullTitle },
    { kind: 'meta', attr: 'name', key: 'twitter:description', content: page.description },
    { kind: 'meta', attr: 'name', key: 'twitter:image', content: ogImage },
    // hreflang — idioma único: es + x-default
    { kind: 'link', rel: 'alternate', href: canonical, hreflang: 'es' },
    { kind: 'link', rel: 'alternate', href: canonical, hreflang: 'x-default' },
  ];

  // Medidas del PNG por defecto, conocidas porque el fichero está en el build.
  if (ogImageIsDefault) {
    tags.push(
      { kind: 'meta', attr: 'property', key: 'og:image:width', content: `${OG_IMAGE_WIDTH}` },
      { kind: 'meta', attr: 'property', key: 'og:image:height', content: `${OG_IMAGE_HEIGHT}` },
    );
  }

  return tags;
}

// ---------------------------------------------------------------------------
// JSON-LD — Schema.org
// ---------------------------------------------------------------------------

/**
 * `Dentist` para la home y las páginas de contacto/zona.
 *
 * Omite `geo`, `openingHoursSpecification`, `sameAs` y `email` mientras sean
 * `null` en `src/data/clinic.ts`: publicar coordenadas u horarios supuestos
 * envía datos falsos a Google.
 */
export function generateDentistSchema(
  site: string,
  clinicData: Clinic = clinic,
): JsonLdSchema {
  /* Un día con dos tramos (mañana y tarde) produce dos especificaciones, que es
     como schema.org representa un horario partido. */
  const openingHoursSpecification = clinicData.hours
    ? (Object.entries(clinicData.hours) as [Weekday, { opens: string; closes: string }[] | null][])
        .filter(([, ranges]) => ranges !== null)
        .flatMap(([day, ranges]) =>
          ranges!.map((range) => ({
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: SCHEMA_DAYS[day],
            opens: range.opens,
            closes: range.closes,
          })),
        )
    : null;

  return withoutUnknown({
    '@context': SCHEMA_CONTEXT,
    '@type': 'Dentist',
    '@id': absoluteUrl(site, '/#dentist'),
    name: clinicData.name,
    legalName: clinicData.legalName,
    url: absoluteUrl(site, '/'),
    telephone: clinicData.phoneTel,
    email: clinicData.email,
    medicalSpecialty: clinicData.medicalSpecialty,
    address: withoutUnknown({
      '@type': 'PostalAddress',
      streetAddress: clinicData.address.street,
      postalCode: clinicData.address.postalCode,
      addressLocality: clinicData.address.city,
      addressRegion: clinicData.address.province,
      addressCountry: clinicData.address.countryCode,
    }),
    geo: clinicData.geo
      ? {
          '@type': 'GeoCoordinates',
          latitude: clinicData.geo.latitude,
          longitude: clinicData.geo.longitude,
        }
      : null,
    openingHoursSpecification,
    areaServed: clinicData.areaServed.map((name) => ({ '@type': 'City', name })),
    sameAs: clinicData.sameAs,
  });
}

/** `Physician` — el doctor que firma el contenido. */
export function generatePhysicianSchema(site: string): JsonLdSchema {
  return withoutUnknown({
    '@context': SCHEMA_CONTEXT,
    // The spread carries `@type: 'Person'`, so the specific type must come last.
    ...medicalReviewer(site),
    '@type': 'Physician',
    medicalSpecialty: clinic.doctor.medicalSpecialty,
    worksFor: dentistRef(site, clinic),
  });
}

/**
 * `MedicalWebPage` con `reviewedBy` → el revisor médico.
 *
 * Va en las páginas de contenido de salud, no sobre el `Dentist`: `Dentist` es
 * una organización y no admite `reviewedBy`.
 *
 * Sin `lastReviewed` a propósito: no hay fecha de revisión verificada y una
 * fecha inventada es peor que ninguna.
 */
export function generateMedicalWebPageSchema(
  site: string,
  page: MedicalPageInput,
): JsonLdSchema {
  return withoutUnknown({
    '@context': SCHEMA_CONTEXT,
    '@type': 'MedicalWebPage',
    '@id': absoluteUrl(site, `${page.path}#medical-webpage`),
    url: absoluteUrl(site, page.path),
    name: page.name,
    description: page.description,
    inLanguage: 'es-ES',
    isPartOf: { '@type': 'WebSite', '@id': absoluteUrl(site, '/#website') },
    reviewedBy: medicalReviewer(site),
    about: dentistRef(site, clinic),
  });
}

/** `BreadcrumbList` — migas de pan para navegación y rich results. */
export function generateBreadcrumbSchema(items: BreadcrumbItem[]): JsonLdSchema {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/** `FAQPage` con `mainEntity[]` — para páginas con sección de preguntas. */
export function generateFAQSchema(questions: FAQItem[]): JsonLdSchema {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'FAQPage',
    mainEntity: questions.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}
