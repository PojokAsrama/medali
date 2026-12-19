/*
 * The fixed facts of a poster on Pengumuman. Read by the form in the
 * browser and by the table, so nothing here may take from the database
 * code.
 */

export const POSTER_CATEGORIES = ["character_campaign", "general"] as const;

export type PosterCategory = (typeof POSTER_CATEGORIES)[number];

export const CATEGORY_TITLES: Record<PosterCategory, string> = {
  character_campaign: "Kampanye Karakter",
  general: "Pengumuman umum",
};

export const TITLE_MAX_LENGTH = 120;
export const DESCRIPTION_MAX_LENGTH = 1000;

/** The most posters that may run on one day. */
export const POSTERS_PER_DAY_MAX = 5;
