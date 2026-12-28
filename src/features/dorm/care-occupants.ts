import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { dormHealthStatuses, students } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import { dormInSql } from "@/dorms/resident-condition";
import type { CareRoom } from "./care-room-ids";
import { readCareRooms } from "./care-rooms";
import { careStays, logOfStudentsIn } from "./care-stays";
import { residentsIn } from "./dorm-health";

export interface CareOccupant {
  studentId: string;
  name: string;
  nim: string;
  since: Date;
}

/** Who is in one room now, as an account may know it. */
export interface CareRoomNow {
  /** Null for the residents in Isolasi Asrama with no room yet. */
  room: CareRoom | null;
  /** Those the account may see by name, the longest there first. */
  occupants: CareOccupant[];
  /** Whether someone is in it whom the account may not see. */
  hasOthers: boolean;
}

const IN_ISOLATION = sql`(
  select ${dormHealthStatuses.studentId} from ${dormHealthStatuses}
  where ${dormHealthStatuses.status} = 'dorm_isolation'
    and ${dormHealthStatuses.removedAt} is null
)`;

/** Every resident in Isolasi Asrama now; a name only of those within reach. */
async function readOccupants(
  db: Database,
  actor: AccountForAccess,
  today: string,
) {
  const reach = visibleTo(rowLimitForAction(actor, "view_dorm_health_notes"));
  const dorm = dormInSql(await readDormDay(db, today));
  const stays = careStays(db, logOfStudentsIn(IN_ISOLATION));
  return db
    .select({
      studentId: students.id,
      name: sql<string | null>`case when ${reach} then ${students.name} end`,
      nim: sql<string | null>`case when ${reach} then ${students.nim} end`,
      roomId: dormHealthStatuses.roomId,
      setAt: dormHealthStatuses.changedAt,
      startedAt: stays.startedAt,
    })
    .from(dormHealthStatuses)
    .innerJoin(students, eq(students.id, dormHealthStatuses.studentId))
    .leftJoin(
      stays,
      and(eq(stays.studentId, students.id), isNull(stays.endedAt)),
    )
    .where(
      and(
        eq(dormHealthStatuses.status, "dorm_isolation"),
        isNull(dormHealthStatuses.removedAt),
        residentsIn({ dorm }, { kind: "all" }),
      ),
    )
    .orderBy(asc(stays.startedAt), asc(students.name));
}

type FoundOccupant = Awaited<ReturnType<typeof readOccupants>>[number];

function roomNow(
  room: CareRoom | null,
  found: readonly FoundOccupant[],
): CareRoomNow {
  const occupants: CareOccupant[] = [];
  let hasOthers = false;
  for (const { studentId, name, nim, setAt, startedAt } of found) {
    if (name === null || nim === null) hasOthers = true;
    else occupants.push({ studentId, name, nim, since: startedAt ?? setAt });
  }
  return { room, occupants, hasOthers };
}

/**
 * "Sedang ditempati", for an account with the right to read the list of
 * sick residents: each room with who is in it now and since when, and
 * last those in Isolasi Asrama with no room on the list, when there are
 * any. Of a resident the account may not see, as one who is no mentee of
 * a Pengasuh, it learns only that the room is taken. Null, with nothing
 * read, for any other account.
 */
export async function readRoomsNow(
  db: Database,
  actor: AccountForAccess,
  today: string,
): Promise<CareRoomNow[] | null> {
  if (!may(actor.roles, "view_dorm_health_notes")) return null;
  const [rooms, found] = await Promise.all([
    readCareRooms(db),
    readOccupants(db, actor, today),
  ]);
  const listed = new Set(rooms.map((room) => room.id));
  const now = rooms.map((room) =>
    roomNow(
      room,
      found.filter((each) => each.roomId === room.id),
    ),
  );
  const { occupants } = roomNow(
    null,
    found.filter((each) => each.roomId === null || !listed.has(each.roomId)),
  );
  if (occupants.length === 0) return now;
  return [...now, { room: null, occupants, hasOthers: false }];
}
