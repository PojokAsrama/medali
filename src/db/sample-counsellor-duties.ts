import type { DutyDay } from "@/features/counselling/duty-days";

/*
 * Made-up days on duty only, for the made-up Konselor accounts.
 */

/** A sample Konselor, by name, and the weekdays they are on duty. */
export interface SampleCounsellorDuty {
  name: string;
  days: DutyDay[];
  daysAgo: number;
}

/**
 * Indah Permatasari is on duty every weekday, and Yusuf Hidayat, who is
 * also Pegawai UPK, on Selasa and Kamis. Kepala Unit set both.
 */
export const SAMPLE_COUNSELLOR_DUTIES: SampleCounsellorDuty[] = [
  { name: "Indah Permatasari", days: [1, 2, 3, 4, 5], daysAgo: 14 },
  { name: "Yusuf Hidayat", days: [2, 4], daysAgo: 7 },
];
