import type { Database } from "@/db/connect";
import type { AssignmentKey } from "./assignment-key";
import { whatStopsFix } from "./fix-check";
import { type GroupToStart, readLiveNumbers } from "./live-groups";
import { readMentorPool } from "./mentor-pool";
import { readPlaceableStudents } from "./placeable-students";
import type { DraftGroup } from "./stored-assignment";
import { EVERY_ROW } from "./visible-assignments";

/** A group of a complete draft, as it becomes a kelompok pengasuhan. */
export function groupToStart(group: DraftGroup): GroupToStart {
  if (group.mentor === null) {
    throw new Error("A complete draft holds a group without a mentor.");
  }
  return {
    id: group.id,
    studyProgramId: group.studyProgramId,
    entryPath: group.entryPath,
    number: group.number,
    name: group.name,
    mentorId: group.mentor.id,
    studentIds: group.members.map((member) => member.id),
  };
}

/** What stops the penetapan of these groups today, read at the server. */
export async function readWhatStops(
  tx: Database,
  key: AssignmentKey,
  groups: GroupToStart[],
): Promise<string | null> {
  const [{ allowed }, pool, liveNumbers] = await Promise.all([
    readPlaceableStudents(tx, EVERY_ROW, key),
    readMentorPool(tx),
    readLiveNumbers(tx, key.stage),
  ]);
  return whatStopsFix({
    groups,
    waitingIds: allowed.map((student) => student.id),
    offeredMentorIds: pool.map((mentor) => mentor.id),
    liveNumbers,
  });
}
