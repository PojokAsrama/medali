import { and, asc, eq, inArray, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormRoomPlaces, dormRooms, students } from "@/db/schema";
import { readDormCohorts } from "@/dorms/dorm-cohorts";
import type { DormId } from "@/dorms/dorms";
import { COMMANDER_DORMS } from "@/dorms/floor-commanders";
import { dormInSql, isPlaceRoomOf } from "@/dorms/resident-condition";
import { dormsOf } from "./activity-audience";
import type { Audience } from "./activity-ids";
import type { Participant } from "./count-view";

/**
 * The residents of these dorms on a day whom `which` picks, by name, by
 * the rule of who lives in which dorm. Each comes with the number of
 * their room in that dorm; a place left behind in another dorm does not
 * count.
 */
async function readResidents(
  db: Database,
  dorms: readonly DormId[],
  day: string,
  which?: SQL,
): Promise<Participant[]> {
  const dormCohorts = (await readDormCohorts(db, day)) ?? [];
  const dorm = dormInSql(dormCohorts);
  const rows = await db
    .select({
      id: students.id,
      name: students.name,
      nim: students.nim,
      dorm,
      room: dormRooms.number,
    })
    .from(students)
    .leftJoin(dormRoomPlaces, eq(dormRoomPlaces.studentId, students.id))
    .leftJoin(
      dormRooms,
      and(eq(dormRooms.id, dormRoomPlaces.roomId), isPlaceRoomOf(dorm)),
    )
    .where(and(inArray(dorm, [...dorms]), which))
    .orderBy(asc(students.name), asc(students.nim));

  const participants: Participant[] = [];
  for (const { dorm: livesIn, ...row } of rows) {
    if (livesIn !== null) participants.push({ ...row, dorm: livesIn });
  }
  return participants;
}

/**
 * The residents who take part in an activity for these Peserta on a day,
 * by name: the students who live on that day in a dorm the Peserta
 * covers.
 */
export function readParticipants(
  db: Database,
  audience: Audience,
  day: string,
): Promise<Participant[]> {
  return readResidents(db, dormsOf(audience), day);
}

/**
 * The residents who take part in an activity whose attendance the floor
 * commanders count, whatever its Peserta says: the Muslim residents of
 * Dana Rakca and Cipta Bakti on that day, by name.
 */
export function readCommanderParticipants(
  db: Database,
  day: string,
): Promise<Participant[]> {
  return readResidents(
    db,
    COMMANDER_DORMS,
    day,
    eq(students.religion, "islam"),
  );
}
