/**
 * Typed content collections (Astro 6) for Clínica Dental Goi.
 *
 * Every MDX is validated against its Zod schema at build time, so a missing
 * field or an over-long meta description fails the build instead of shipping
 * broken metadata.
 *
 * Honesty convention: a fact that the clinic has not confirmed is either
 * omitted (`updated`), `null` in `src/data/clinic.ts`, or the literal marker
 * `[DATO REAL PENDIENTE]` inside the visible copy. Nothing is invented.
 *
 * File naming: `src/content/services/<slug>.mdx`. The entry id is the file
 * name (e.g. `implantes-dentales`), and the public URL for each id lives in
 * `src/lib/routes.ts` — the single source of truth for service routes.
 *
 * Town pages (`src/content/towns/<slug>.mdx`) follow the same rule: the file
 * name is the slug, the URL lives in `townPath()` and the prose lives in the
 * MDX body. Their frontmatter carries only verified data plus the neighbour
 * slugs that build the cross-link graph; the meta title and description are
 * derived in `src/layouts/TownLayout.astro` from those numbers.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Service pages (silos). One entry per public service URL.
 *
 * `intent` drives nothing at render time yet; it records whether the page
 * answers a broad question (`pillar`) or a specific buying question
 * (`transactional`), which is what the internal-link graph is built around.
 */
const services = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/services' }),
  schema: z.object({
    /** Short label: navigation, breadcrumbs and related-page cards. */
    title: z.string().min(1),
    /** The page's single `<h1>`. */
    h1: z.string().min(1),
    /** Meta description. Target 150–155 characters, never above 155. */
    description: z.string().min(1).max(155),
    /** Search intent the page is written for. */
    intent: z.enum(['pillar', 'transactional']),
    /**
     * Id of the parent pillar for a child page. Omitted on pillars, which are
     * the top level of their silo.
     */
    parent: z.string().min(1).optional(),
    /**
     * Last verified content review date. Omitted when there is no verified
     * date: a fake date is worse than no date.
     */
    updated: z.coerce.date().optional(),
    /** Questions answered on the page. Rendered as `<details>` + FAQPage. */
    faq: z
      .array(
        z.object({
          q: z.string().min(1),
          a: z.string().min(1),
        }),
      )
      .default([]),
    /** Ids of sibling/parent pages this page links to. No orphans allowed. */
    related: z.array(z.string().min(1)).default([]),
  }),
});

/**
 * Town pages: the five towns the clinic serves from its single site.
 *
 * There is no `address` field and there never will be: GOI has one sede in
 * Ciudad Real, and a town page is a destination page for people who travel
 * from that town — not a second clinic. The schema refuses anything that could
 * be read as a branch: every field is either a verified measurement (distance,
 * time, population), a road reference the route really uses, or the slug graph.
 *
 * `distanceKm`, `travelMinutes` and `population` are numbers so the build can
 * format them once; `populationYear` travels with the population because a
 * figure without its year ages into a wrong figure. `updated` is optional for
 * the same reason as in `services`: a fake review date is worse than none.
 *
 * The prose is the MDX body. Nothing in the frontmatter is copy: the layout
 * derives the `<h1>` and the meta description from `town` and the numbers.
 */
const towns = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/towns' }),
  schema: z.object({
    /** Display name of the municipality, as used in the `<h1>`. */
    town: z.string().min(1),
    /** URL slug, the same as the file name and the key of `townPath()`. */
    slug: z.string().regex(/^[a-z0-9-]+$/),
    /** Province the municipality belongs to. */
    province: z.string().min(1),
    /** Driving distance from the clinic, in km (one decimal). */
    distanceKm: z.number().positive(),
    /** Driving time from the clinic, in whole minutes. */
    travelMinutes: z.number().int().positive(),
    /** Population of the municipality. */
    population: z.number().int().positive(),
    /** Year the population figure belongs to. */
    populationYear: z.number().int().min(2000).max(2100),
    /** Road refs the route actually uses, in order. */
    roads: z.array(z.string().min(1)).min(1),
    /**
     * 2–3 other town slugs for the cross-link nav, closest in the distance
     * table. Fewer than two makes the town page an island; more than three
     * turns the nav into a link farm.
     */
    neighbours: z.array(z.string().min(1)).min(2).max(3),
    /** Last verified content review date. Omitted when there is no real date. */
    updated: z.coerce.date().optional(),
  }),
});

export const collections = { services, towns };
