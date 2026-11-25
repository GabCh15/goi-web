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

export const collections = { services };
