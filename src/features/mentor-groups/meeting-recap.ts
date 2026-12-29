import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { Database } from "@/db/connect";
import { readFilledMeetings } from "@/mentoring/filled-meetings";
import { MEETINGS_PER_PERIOD } from "@/mentoring/meeting-ids";

/** The meetings held of each group that has any, by the id of the group. */
export type MeetingsHeld = ReadonlyMap<string, number>;

/**
 * The meetings these groups have held in the period that runs on a day,
 * today when none is given, or null while no period runs.
 */
export async function readMeetingsHeld(
  db: Database,
  groupIds: readonly string[],
  day?: string,
): Promise<MeetingsHeld | null> {
  const period = await readRunningPeriod(db, day);
  if (period === null) return null;
  return readFilledMeetings(db, groupIds, period.id);
}

/** "Rekap kehadiran" of a group, such as "2/4", or "-" while no period runs. */
export function shownMeetingRecap(
  held: MeetingsHeld | null,
  groupId: string,
): string {
  if (held === null) return "-";
  return `${held.get(groupId) ?? 0}/${MEETINGS_PER_PERIOD}`;
}
