import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { readCommandedFloor } from "./commanded-floor";
import { readCommanderDormsReached } from "./commander-dorms";
import {
  NO_SIGHT,
  type ReasonSight,
  seesEverywhere,
  seesReasonAt,
} from "./floor-choices";
import { readLivedInRoom } from "./own-room";

type Viewer = Pick<Account, "roles" | "studentId">;

/**
 * Where the account sees Haid and Mandi wajib as they are on `day`: the
 * floors of the dorms "see_floor_reasons" reaches, BAM - Kordum's own
 * dorm only, and the floor it commands that day.
 */
export async function readReasonSight(
  db: Database,
  viewer: Viewer,
  day: string,
): Promise<ReasonSight> {
  const dorms = await readCommanderDormsReached(
    db,
    viewer,
    "see_floor_reasons",
    day,
  );
  const floor = may(viewer.roles, "see_own_floor_reasons")
    ? await readCommandedFloor(db, viewer, day)
    : null;
  if (dorms.length === 0 && floor === null) return NO_SIGHT;
  return { dorms, floor };
}

/**
 * Those of the students whose Haid or Mandi wajib on `day` the sight
 * takes in, by the room each lived in that day. Each is read alone, so
 * this is for the few with such a mark.
 */
export async function readSeenStudents(
  db: Database,
  sight: ReasonSight,
  studentIds: readonly string[],
  day: string,
): Promise<Set<string>> {
  if (seesEverywhere(sight)) return new Set(studentIds);
  const seen = new Set<string>();
  if (sight.dorms.length === 0 && sight.floor === null) return seen;
  for (const id of studentIds) {
    const room = await readLivedInRoom(db, id, day);
    if (room === null) continue;
    if (seesReasonAt(sight, { dorm: room.dorm, room: room.number })) {
      seen.add(id);
    }
  }
  return seen;
}
