import type { PosterCategory } from "@/features/announcements/poster-ids";

/*
 * Made-up posters only. Days are counted from today, so there are always
 * some running.
 */

export interface SampleAnnouncement {
  title: string;
  category: PosterCategory;
  description: string | null;
  /** The first and the last day, in days from today; before today below 0. */
  startsIn: number;
  endsIn: number;
}

/** Two running, one still to come and one over. */
export const SAMPLE_ANNOUNCEMENTS: SampleAnnouncement[] = [
  {
    title: "Jujur sejak hal kecil",
    category: "character_campaign",
    description:
      "Kampanye Karakter bulan ini: kerjakan tugas sendiri, sebutkan sumber, dan akui kesalahan.",
    startsIn: -3,
    endsIn: 11,
  },
  {
    title: "Pekan kebersihan lingkungan kampus",
    category: "general",
    description: null,
    startsIn: -5,
    endsIn: 4,
  },
  {
    title: "Saling menghargai di kelas dan asrama",
    category: "character_campaign",
    description: "Dengarkan sampai selesai sebelum menanggapi.",
    startsIn: 12,
    endsIn: 26,
  },
  {
    title: "Tepat waktu itu menghormati",
    category: "character_campaign",
    description: null,
    startsIn: -30,
    endsIn: -16,
  },
];
