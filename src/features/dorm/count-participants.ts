import { and, asc, eq, inArray, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormRoomPlaces, dormRooms, students } from "@/db/schema";
import { readDormCohorts } from "@/dorms/dorm-cohorts";
import { dormInSql, isPlaceRoomOf } from "@/dorms/resident-condition";
import { dormsReached } from "./activity-audience";
import type { Reach } from "./activity-ids";
import type { Participant } from "./count-view";

/**
 * The students of an activity's Agama peserta and Prodi peserta: all of
 * them for Semua agama and Semua prodi. One whose religion is not
 * recorded is of Semua agama only.
 */
function ofReligionsAndPrograms(reach: Reach): SQL | undefined {
  return and(
    reach.religions.length === 0
      ? undefined
      : inArray(students.religion, [...reach.religions]),
    reach.studyProgramIds.length === 0
      ? undefined
      : inArray(students.studyProgramId, [...reach.studyProgramIds]),
  );
}

/**
 * The residents who take part in an activity on a day, by name: the
 * students who live on that day in a dorm it is for, of its Agama
 * peserta and Prodi peserta, by the rule of `takesPart`. Each comes with
 * the number of their room in that dorm; a place left behind in another
 * dorm does not count.
 */
export async function readParticipants(
  db: Database,
  reach: Reach,
  day: string,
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
    .where(
      and(
        inArray(dorm, [...dormsReached(reach)]),
        ofReligionsAndPrograms(reach),
      ),
    )
    .orderBy(asc(students.name), asc(students.nim));

  const participants: Participant[] = [];
  for (const { dorm: livesIn, ...row } of rows) {
    if (livesIn !== null) participants.push({ ...row, dorm: livesIn });
  }
  return participants;
}
