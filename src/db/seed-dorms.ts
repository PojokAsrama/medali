import { eq, inArray } from "drizzle-orm";
import { studentSemester } from "@/academic-periods/student-semester";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { COMMANDER_DORMS, type CommanderDorm } from "@/dorms/floor-commanders";
import { dormOf } from "@/dorms/resident-rule";
import type { Database } from "./connect";
import type { SamplePeriod } from "./sample-data";
import {
  SAMPLE_COMPANIONS,
  SAMPLE_ROOMS,
  type SamplePlace,
  sampleCommanderPlaces,
  sampleCommanderRooms,
  samplePlaces,
  sampleRoomKey,
} from "./sample-dorms";
import { dormCompanions, dormRoomPlaces, dormRooms, students } from "./schema";

type NewPlace = typeof dormRoomPlaces.$inferInsert;

/** The id of each resident of one dorm, by NIM. */
type Residents = Map<string, string>;

/** The sample rooms of a dorm: those of every dorm, and the commander rooms. */
function roomsOf(dorm: DormId) {
  const commanderDorm = COMMANDER_DORMS.find((one) => one === dorm);
  const commanderRooms = commanderDorm
    ? sampleCommanderRooms(commanderDorm)
    : [];
  return [...SAMPLE_ROOMS, ...commanderRooms].map(
    ({ floor, number, capacity }) => ({ dorm, floor, number, capacity }),
  );
}

async function addSampleRooms(db: Database): Promise<Map<string, string>> {
  const rooms = DORM_IDS.flatMap(roomsOf);
  const added = await db.insert(dormRooms).values(rooms).returning();
  return new Map(
    added.map((room) => [sampleRoomKey(room.dorm, room.number), room.id]),
  );
}

async function residentsByDorm(
  db: Database,
  period: SamplePeriod,
): Promise<Map<DormId, Residents>> {
  const found = new Map<DormId, Residents>();
  for (const student of await db.select().from(students)) {
    const semester = studentSemester(student.cohortYear, period);
    // The sample kakak pendamping live in no dorm by the usual rule, so
    // they get no place as residents.
    const dorm = dormOf(student, semester, null, null);
    if (dorm === null) continue;
    const residents = found.get(dorm) ?? new Map<string, string>();
    residents.set(student.nim, student.id);
    found.set(dorm, residents);
  }
  return found;
}

/** The NIMs of the sample students whose Agama is Islam. */
async function muslimNims(db: Database): Promise<Set<string>> {
  const found = await db
    .select({ nim: students.nim })
    .from(students)
    .where(eq(students.religion, "islam"));
  return new Set(found.map((student) => student.nim));
}

/**
 * The residents of a dorm put in its rooms: the first ones in the rooms
 * of every dorm, and in Dana Rakca and Cipta Bakti some of the others in
 * the floor commander rooms.
 */
function sampleSpots(
  dorm: DormId,
  residents: Residents,
  muslims: Set<string>,
): SamplePlace[] {
  const first = samplePlaces([...residents.keys()]);
  const commanderDorm = COMMANDER_DORMS.find((one) => one === dorm);
  if (!commanderDorm) return first;
  const taken = new Set(first.map((place) => place.nim));
  return [
    ...first,
    ...commanderSpots(commanderDorm, residents, taken, muslims),
  ];
}

function commanderSpots(
  dorm: CommanderDorm,
  residents: Residents,
  taken: Set<string>,
  muslims: Set<string>,
): SamplePlace[] {
  const unplaced = [...residents.keys()]
    .filter((nim) => !taken.has(nim))
    .map((nim) => ({ nim, isMuslim: muslims.has(nim) }));
  return sampleCommanderPlaces(dorm, unplaced);
}

function placesIn(
  dorm: DormId,
  residents: Residents,
  roomIds: Map<string, string>,
  muslims: Set<string>,
): NewPlace[] {
  return sampleSpots(dorm, residents, muslims).map((place) => {
    const roomId = roomIds.get(sampleRoomKey(dorm, place.roomNumber));
    const studentId = residents.get(place.nim);
    if (!roomId || !studentId) {
      throw new Error("A sample room place names no room or no student.");
    }
    return { roomId, studentId };
  });
}

async function addSampleCompanions(db: Database): Promise<void> {
  const nims = SAMPLE_COMPANIONS.map((companion) => companion.nim);
  const found = await db
    .select({ id: students.id, nim: students.nim })
    .from(students)
    .where(inArray(students.nim, nims));
  const idByNim = new Map(found.map((student) => [student.nim, student.id]));
  const companions = SAMPLE_COMPANIONS.map(({ nim, ...companion }) => {
    const studentId = idByNim.get(nim);
    if (!studentId)
      throw new Error("A sample kakak pendamping names no student.");
    return { ...companion, studentId };
  });
  await db.insert(dormCompanions).values(companions);
}

/**
 * Adds the sample rooms to each of the four dorms, and the floor
 * commander rooms to Dana Rakca and Cipta Bakti, puts some of the
 * residents of the running sample period into them, and names the sample
 * kakak pendamping.
 */
export async function addSampleDorms(
  db: Database,
  period: SamplePeriod,
): Promise<void> {
  const roomIds = await addSampleRooms(db);
  const residents = await residentsByDorm(db, period);
  const muslims = await muslimNims(db);
  const places = DORM_IDS.flatMap((dorm) =>
    placesIn(
      dorm,
      residents.get(dorm) ?? new Map<string, string>(),
      roomIds,
      muslims,
    ),
  );
  if (places.length > 0) await db.insert(dormRoomPlaces).values(places);
  await addSampleCompanions(db);
}
