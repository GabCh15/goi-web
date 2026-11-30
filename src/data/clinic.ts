/**
 * Clínica Dental Goi — datos NAP (Name, Address, Phone) y hechos de marca.
 *
 * Fuente única de verdad: la consumen `src/lib/seo.ts` (JSON-LD), el layout y
 * las páginas. Ningún componente debe repetir un teléfono, una dirección o un
 * nombre de marca por su cuenta.
 *
 * Convención de honestidad de datos: un valor que no está verificado es `null`
 * con un comentario `// motivo:` que explica por qué falta, o el marcador
 * `[DATO REAL PENDIENTE]` cuando se trata de contenido textual. Nunca se
 * inventa un dato clínico, fiscal ni de contacto.
 */

/** Horario de un día concreto en formato 24h (HH:mm). */
export interface DayHours {
  opens: string;
  closes: string;
}

export type Weekday =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

/** Cada día puede tener varios tramos (mañana y tarde) o ninguno. */
export type WeekHours = Record<Weekday, DayHours[] | null>;

/** Coordenadas geográficas de la clínica. */
export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

export interface ClinicAddress {
  /** Vía y número, incluido el local. */
  street: string;
  city: string;
  /** ISO 3166-1 alpha-2. */
  countryCode: string;
  /** Provincia. `null` si no está confirmada por la clínica. */
  province: string | null;
  /** Código postal. `null` si no está confirmado por la clínica. */
  postalCode: string | null;
}

/** Persona que firma médicamente el contenido del sitio. */
export interface ClinicDoctor {
  name: string;
  /** Segmento de URL para su página de equipo (sin barras). */
  slug: string;
  /**
   * Especialidad según el enumerado de schema.org. `Dentistry` es la
   * clasificación genérica de una clínica dental, no una especialidad
   * declarada por el doctor; si la clínica confirma una especialidad concreta
   * (p. ej. `Orthodontic`), se sustituye aquí.
   */
  medicalSpecialty: string;
  /**
   * Número de colegiado. Obligatorio en la publicidad sanitaria: sin él la
   * página del doctor no puede pasar del marcador pendiente.
   */
  collegiateNumber: string | null;
  /**
   * Años de ejercicio declarados por el propio doctor. Es una afirmación suya,
   * no una cifra derivada de una fecha de inicio que no consta.
   */
  yearsOfExperience: number | null;
}

/** Persona del equipo que no firma contenido médico. */
export interface TeamMember {
  name: string;
  /** Puesto real, tal como lo declara la clínica. */
  role: string;
}

export interface Clinic {
  /** Nombre comercial. */
  name: string;
  /** Nombre legal / descriptivo de la sociedad. */
  legalName: string;
  /**
   * NIF/CIF de la sociedad.
   * `null` — motivo: no verificado en ninguna fuente de la clínica.
   */
  nif: string | null;
  /** Dominio canónico del sitio. `null` hasta confirmar el dominio real. */
  url: string | null;
  address: ClinicAddress;
  /** Teléfono tal como se muestra en pantalla. */
  phone: string;
  /** Teléfono en formato `tel:` (E.164, sin espacios). */
  phoneTel: string;
  /**
   * WhatsApp de la clínica.
   * `null` — motivo: no verificado; no se asume que el móvil de contacto
   * tenga WhatsApp activo.
   */
  whatsapp: string | null;
  /**
   * Email de contacto.
   * `null` — motivo: no verificado.
   */
  email: string | null;
  /**
   * Coordenadas geográficas.
   * `null` — motivo: no verificadas; una coordenada supuesta en `Dentist`
   * envía a Google Maps a un punto equivocado.
   */
  geo: GeoCoordinates | null;
  /**
   * Horario semanal.
   * `null` — motivo: horario no confirmado por la clínica. Un horario
   * inventado en el JSON-LD produce datos incorrectos en Google.
   */
  hours: WeekHours | null;
  /** Ciudad(es) servidas para el `areaServed` del schema. */
  areaServed: string[];
  /**
   * Perfiles sociales y de ficha de empresa (`sameAs`).
   * `null` — motivo: no hay perfiles verificados todavía.
   */
  sameAs: string[] | null;
  /** Clasificación genérica para `medicalSpecialty`. */
  medicalSpecialty: string;
  /** Especialista que revisa el contenido de salud. */
  doctor: ClinicDoctor;
  /** Equipo completo, del material de la clínica y su perfil profesional. */
  team: TeamMember[];
}

export const clinic: Clinic = {
  name: 'Clínica Dental Goi',
  legalName: 'Grupo Odontológico Integral',
  // motivo: NIF/CIF no verificado en ninguna fuente de la clínica.
  nif: null,
  // motivo: dominio de producción sin confirmar. El build no usa este campo: la
  // fábrica de `src/lib/seo.ts` deriva toda URL absoluta de `site`, que hoy es el
  // subdominio de PRUEBA `https://prueba-goi-seo.publiparadentistas.com`
  // (`astro.config.mjs`). Cuando el humano confirme el dominio real, se cambia
  // `SITE` y nada más: es el único sitio donde vive el dominio.
  url: null,
  address: {
    street: 'Calle Alamillo Alto 4, local 2',
    city: 'Ciudad Real',
    countryCode: 'ES',
    // Provincia del registro de OpenStreetMap para esta calle (ISO3166-2 ES-CR).
    province: 'Ciudad Real',
    // Código postal del registro de OpenStreetMap para esta calle.
    /* El material de la clínica usa 13002 en las cuatro menciones de su
       dirección; OpenStreetMap devuelve 13001 para el centroide de la calle.
       Se publica el de la clínica y queda por confirmar. */
    postalCode: '13002',
  },
  /**
   * Fijo de la clínica. Lo confirman la ficha de Google, el registro de
   * odontólogos conveniados de la SESCAM (2022) y su propio sitio. El móvil
   * 687 55 98 36 es el canal de WhatsApp, no el teléfono de la clínica.
   */
  phone: '+34 926 03 13 81',
  phoneTel: '+34926031381',
  whatsapp: '+34 687 55 98 36',
  email: 'info@clinicadentalgoi.es',
  // Centroide de la calle en OpenStreetMap (way 66650277). NO es el portal
  // exacto: OSM no tiene el número 4 de esta vía, devuelve la calle entera.
  // Sirve para que el schema sitúe la clínica en la calle correcta y no en otra
  // ciudad; reemplazar por el pin exacto cuando la clínica lo confirme.
  geo: { latitude: 38.9848439, longitude: -3.9315934 },
  /**
   * Horario de la ficha de Google, confirmado también por el directorio de
   * Páginas Amarillas y por su sitio: lunes a jueves partido con cierre a las
   * 21:00, viernes continuo hasta las 17:00, sábado de 10:00 a 14:00 y domingo
   * cerrado.
   */
  hours: {
    monday: [{ opens: '09:00', closes: '14:00' }, { opens: '16:00', closes: '21:00' }],
    tuesday: [{ opens: '09:00', closes: '14:00' }, { opens: '16:00', closes: '21:00' }],
    wednesday: [{ opens: '09:00', closes: '14:00' }, { opens: '16:00', closes: '21:00' }],
    thursday: [{ opens: '09:00', closes: '14:00' }, { opens: '16:00', closes: '21:00' }],
    friday: [{ opens: '09:00', closes: '17:00' }],
    saturday: [{ opens: '10:00', closes: '14:00' }],
    sunday: null,
  },
  areaServed: ['Ciudad Real'],
  /** Perfiles públicos de la clínica y del doctor, para el `sameAs` del schema. */
  sameAs: [
    'https://www.clinicadentalgoi.es/',
    'https://www.doctoralia.es/perfil/javier-martinez-balda',
  ],
  medicalSpecialty: 'Dentistry',
  doctor: {
    name: 'Dr. Javier Martínez Balda',
    slug: 'javier-martinez-balda',
    medicalSpecialty: 'Dentistry',
    /** Perfil profesional del doctor (Doctoralia): 13 es el colegio de Ciudad Real. */
    collegiateNumber: '13012812',
    /** «Con 24 años de experiencia», en su propio perfil profesional. */
    yearsOfExperience: 24,
  },
  /**
   * El equipo, según la página «Equipo profesional» de su web y el perfil
   * público de Patricia Gómez Lleras. Importante: Patricia es licenciada en
   * Bioanálisis y directora clínica, no odontóloga; presentarla como «doctora»
   * sería una titulación que no tiene.
   */
  team: [
    { name: 'Patricia Gómez Lleras', role: 'Directora clínica · planificación de tratamientos' },
    { name: 'Celia Sepúlveda Bolaños', role: 'Higienista bucodental' },
    /* Vicky sustituye a Ángeles Parrilla Corrales, que ya no está en el equipo.
       El puesto está pendiente de confirmar: no se le atribuye uno que no conste. */
    { name: 'Vicky Salcedo', role: 'Equipo de clínica dental' },
  ],
};
