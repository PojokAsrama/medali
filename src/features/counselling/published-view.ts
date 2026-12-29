import type { ScreeningLevel } from "@/mental-health/screening-ids";
import type { SharedData, SharingRecipient } from "@/mental-health/sharing-ids";

/*
 * What "Daftar Mahasiswa yang Dipublikasikan" shows Konselor. Read by
 * the screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** How many students "Daftar Mahasiswa yang Dipublikasikan" loads at a time. */
export const PUBLISHED_PAGE_SIZE = 20;

/** One student whose data is published now. */
export interface PublishedRow {
  studentId: string;
  name: string;
  nim: string;
  program: string;
  /** "Dipublikasikan untuk": the roles named on the sharing. */
  recipients: SharingRecipient[];
  /** What the student agreed to share. */
  data: SharedData[];
  /** "Tingkat" of the latest screening; null when not shared or not screened. */
  level: ScreeningLevel | null;
  publishedAt: Date;
}

export interface PublishedList {
  rows: PublishedRow[];
  /** Every student whose data is published now. */
  matching: number;
  page: number;
}
