import type { CounsellingTopic } from "@/mental-health/schedule-ids";
import type { FollowUp, SessionKind } from "@/mental-health/session-ids";

/*
 * Made-up counselling sessions only, for the made-up students.
 */

/** A session the sample Konselor wrote down for a sample student. */
export interface SampleSession {
  nim: string;
  /** How many days before today it was held and written down. */
  daysAgo: number;
  /**
   * Written when the student's Selesai session was marked, `daysAgo`: it
   * takes the day of that session.
   */
  forDoneSchedule: boolean;
  kind: SessionKind;
  topic: CounsellingTopic;
  notes: string;
  followUp: FollowUp;
  /** How many days after today "Sesi berikutnya" falls, when one is set. */
  nextInDays: number | null;
  /**
   * The notes it was first written with, when it was changed the day
   * after; null for one never changed.
   */
  firstNotes: string | null;
  /**
   * Whether the student is asked to evaluate it; false for one written
   * before evaluations were asked.
   */
  asksEvaluation: boolean;
  /** The evaluation the student sent the day after, or null for none. */
  evaluation: SampleEvaluation | null;
}

/** "Evaluasi Penyelenggaraan Konseling" a sample student sent. */
export interface SampleEvaluation {
  /** A score of 1 to 5 for each of the nine statements, in order. */
  scores: number[];
  suggestion: string;
}

function session(
  nim: string,
  daysAgo: number,
  rest: Partial<SampleSession> = {},
): SampleSession {
  return {
    nim,
    daysAgo,
    forDoneSchedule: false,
    kind: "individual_in_person",
    topic: "emotions_and_stress",
    notes: "Mahasiswa bercerita tentang kesehariannya. Suasana hati stabil.",
    followUp: "monitoring",
    nextInDays: null,
    firstNotes: null,
    asksEvaluation: false,
    evaluation: null,
    ...rest,
  };
}

/**
 * Fikri Wibowo met Konselor every three days before he withdrew his
 * consent 6 days ago: 11 sessions, so "Riwayat sesi" loads more, and can
 * be read but not changed.
 */
const FIKRI_SESSIONS: SampleSession[] = Array.from({ length: 11 }, (_, place) =>
  session("9900230006", 37 - place * 3, {
    kind: place % 2 === 0 ? "individual_in_person" : "individual_online",
    notes: `Pertemuan ke-${place + 1}. Mahasiswa berlatih mengatur waktu belajar dan istirahat.`,
    followUp: "next_session",
  }),
);

/**
 * Bayu Santoso's Selesai session was written down when it was marked,
 * and changed the day after; a later one sets the next session. Citra
 * Nasution had one group session, and Dimas Halim one session after he
 * registered, so all three can be asked to share it. Nanda Gunawan had
 * one with a next session set, which he shared. Every other student has
 * none. Bayu has not yet evaluated his two sessions, the oldest first;
 * Citra, Dimas and Nanda each evaluated theirs, so the running semester
 * holds the three evaluations its recap needs. Fikri's sessions were
 * written before evaluations were asked.
 */
export const SAMPLE_SESSIONS: SampleSession[] = [
  session("9900240002", 11, {
    forDoneSchedule: true,
    topic: "academic",
    notes:
      "Mahasiswa cemas menghadapi ujian. Disepakati jadwal belajar harian.",
    followUp: "next_session",
    firstNotes: "Mahasiswa cemas menghadapi ujian.",
    asksEvaluation: true,
  }),
  session("9900240002", 5, {
    kind: "individual_online",
    topic: "academic",
    notes: "Jadwal belajar berjalan. Tidur lebih teratur.",
    followUp: "next_session",
    nextInDays: 7,
    asksEvaluation: true,
  }),
  session("9900250003", 9, {
    kind: "group",
    topic: "campus_adjustment",
    notes: "Sesi kelompok tentang adaptasi kampus. Mahasiswa aktif berbagi.",
    followUp: "closed",
    asksEvaluation: true,
    evaluation: {
      scores: [4, 4, 5, 5, 4, 5, 5, 4, 5],
      suggestion:
        "Sesi kelompok sangat membantu. Mohon jadwal sesi kelompok diumumkan lebih awal.",
    },
  }),
  session("9900240004", 4, {
    topic: "family",
    notes: "Mahasiswa bercerita tentang kabar keluarga di kampung halaman.",
    followUp: "monitoring",
    asksEvaluation: true,
    evaluation: {
      scores: [2, 3, 4, 4, 5, 4, 4, 4, 5],
      suggestion:
        "Informasi layanan konseling belum banyak diketahui mahasiswa. Mohon dipublikasikan lewat grup angkatan.",
    },
  }),
  session("9900240014", 8, {
    topic: "academic",
    notes: "Mahasiswa menyusun ulang jadwal belajar menjelang ujian.",
    followUp: "next_session",
    nextInDays: 6,
    asksEvaluation: true,
    evaluation: {
      scores: [3, 2, 3, 4, 4, 4, 5, 4, 4],
      suggestion:
        "Cara mendaftar konseling perlu dijelaskan lebih sederhana. Konselor sudah ramah dan jelas.",
    },
  }),
  ...FIKRI_SESSIONS,
];
