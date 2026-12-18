import type {
  CounsellingHour,
  ScheduleStatus,
} from "@/mental-health/schedule-ids";
import type { SharingStatus } from "@/mental-health/sharing-ids";
import type { CaseStatus } from "./case-ids";
import type { ConsentStatus } from "./consent-ids";

/*
 * What the server sends Konselor of "Daftar mahasiswa" on Konseling. Read
 * by the screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** The two numbers above the list. */
export interface CounsellingNumbers {
  /** "Menunggu persetujuan": the consents that wait for the student. */
  waitingConsent: number;
  /** "Sesi 30 hari terakhir": the sessions held from 30 days ago up to today. */
  recentSessions: number;
}

/** The active schedule a row shows: its status, and its time once set. */
export interface ListSchedule {
  status: ScheduleStatus;
  day: string | null;
  hour: CounsellingHour | null;
}

/** The screening of a row: never its answers or its Keterangan. */
export interface ListScreening {
  /** "Skor SRQ-20": how many Ya answers, 0 to 20. */
  score: number;
  /** Ya to the question about ending one's life. */
  endingLife: boolean;
}

/** One student of "Daftar mahasiswa". */
export interface CounsellingStudentRow {
  studentId: string;
  name: string;
  nim: string;
  program: string;
  /** "Status": whether their counselling is Open or Closed. */
  status: CaseStatus;
  /** "Persetujuan": the consent, or null when never asked. */
  consent: ConsentStatus | null;
  /** How many sessions were written down. */
  sessions: number;
  /** "Sesi berikutnya" of the latest session while it has not passed. */
  nextDay: string | null;
  /** "Jadwal": the active schedule, or null without one. */
  schedule: ListSchedule | null;
  /** "Publikasi": the status of the latest sharing, or null for none. */
  sharing: SharingStatus | null;
  /** The WhatsApp number of the latest registration, digits from 62. */
  whatsapp: string | null;
  /** The screening of the latest registration that has one, or null. */
  screening: ListScreening | null;
}

export interface CounsellingStudentList {
  rows: CounsellingStudentRow[];
  /** How many students match the search and the filter. */
  matching: number;
  page: number;
}
