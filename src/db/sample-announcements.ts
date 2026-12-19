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
  /** The names of the study programs it is for; empty for every student. */
  studyPrograms: string[];
}

/** Two running for all, one for a single prodi, one to come and one over. */
export const SAMPLE_ANNOUNCEMENTS: SampleAnnouncement[] = [
  {
    title: "Jujur sejak hal kecil",
    category: "character_campaign",
    description:
      "Kampanye Karakter bulan ini: kerjakan tugas sendiri, sebutkan sumber, dan akui kesalahan.",
    startsIn: -3,
    endsIn: 11,
    studyPrograms: [],
  },
  {
    title: "Pekan kebersihan lingkungan kampus",
    category: "general",
    description: null,
    startsIn: -5,
    endsIn: 4,
    studyPrograms: [],
  },
  {
    title: "Kelas berbagi D3 Pajak",
    category: "general",
    description: "Belajar bersama kakak tingkat setiap Jumat sore.",
    startsIn: -1,
    endsIn: 8,
    studyPrograms: ["D3 Pajak"],
  },
  {
    title: "Saling menghargai di kelas dan asrama",
    category: "character_campaign",
    description: "Dengarkan sampai selesai sebelum menanggapi.",
    startsIn: 12,
    endsIn: 26,
    studyPrograms: [],
  },
  {
    title: "Tepat waktu itu menghormati",
    category: "character_campaign",
    description: null,
    startsIn: -30,
    endsIn: -16,
    studyPrograms: [],
  },
];
