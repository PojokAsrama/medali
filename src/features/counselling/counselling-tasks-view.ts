import type {
  CounsellingHour,
  ScheduleKind,
  ScheduleStatus,
} from "@/mental-health/schedule-ids";

/** How many rows each part of "Tugas Saya" shows at most. */
export const TASKS_SHOWN = 10;

/** How many days ahead "Sesi saya 7 hari ke depan" looks. */
export const UPCOMING_DAYS = 7;

/** One request or session on "Tugas Saya", without anything confidential. */
export interface ScheduleTask {
  id: string;
  name: string;
  nim: string;
  kind: ScheduleKind;
  status: ScheduleStatus;
  /** None while an assignment waits for its first time. */
  day: string | null;
  hour: CounsellingHour | null;
}

/** The first rows of a part, and how many there are in all. */
export interface TaskPart<Row> {
  rows: Row[];
  matching: number;
}

/** What waits for the Konselor reading it, among the schedules. */
export interface ScheduleTasks {
  /** "Pengajuan perlu dijadwalkan". */
  toSchedule: TaskPart<ScheduleTask>;
  /** "Sesi perlu diselesaikan". */
  toClose: TaskPart<ScheduleTask>;
  /** "Sesi saya 7 hari ke depan". */
  upcoming: TaskPart<ScheduleTask>;
}
