import { asc, eq, inArray } from "drizzle-orm";
import type { DormId } from "@/dorms/dorms";
import {
  type ListedPlace,
  readCleaningPlaces,
} from "@/features/dorm/cleaning-place-list";
import { turnsOfRound } from "@/features/dorm/cleaning-turns";
import type { RoomWithStudents } from "@/features/dorm/rooms-with-students";
import type { Database } from "./connect";
import {
  SAMPLE_DUTY_DORMS,
  SAMPLE_PLACES_TO_SET,
  SAMPLE_SECTORS,
  SAMPLE_UNSET_DORMS,
  type SampleDutyDorm,
  sampleTurnsStart,
} from "./sample-cleaning-sectors";
import {
  SAMPLE_NOT_MET_NOTE,
  type SampleDuty,
  type SampleTurn,
  sampleCleaningDuties,
} from "./sample-dorm-cleaning";
import {
  dormCleaningChanges,
  dormCleaningDuties,
  dormCleaningPhotos,
  dormCleaningPhotoTicks,
  dormCleaningPlaces,
  dormRoomPlaces,
  dormRooms,
} from "./schema";
import { sampleAccount } from "./seed-dorm-leaves";

/** Who judges and validates the sample duties. */
interface SampleStaff {
  /** Pengelola Asrama, who validates them. */
  manager: string;
  /** BAM - Kerumahtanggaan, who judges them. */
  judge: string;
}

type DutyRow = typeof dormCleaningDuties.$inferInsert;
type ChangeRow = typeof dormCleaningChanges.$inferInsert;

/** The rooms of a dorm that have residents, by number. */
async function roomsWithResidents(
  db: Database,
  dorm: DormId,
): Promise<RoomWithStudents[]> {
  return db
    .selectDistinct({
      id: dormRooms.id,
      floor: dormRooms.floor,
      number: dormRooms.number,
    })
    .from(dormRooms)
    .innerJoin(dormRoomPlaces, eq(dormRoomPlaces.roomId, dormRooms.id))
    .where(eq(dormRooms.dorm, dorm))
    .orderBy(asc(dormRooms.number));
}

/** The students with a place in each of these rooms, by room id. */
async function residentsOf(
  db: Database,
  roomIds: string[],
): Promise<Map<string, string[]>> {
  const residents = new Map<string, string[]>();
  if (roomIds.length === 0) return residents;
  const places = await db
    .select({
      roomId: dormRoomPlaces.roomId,
      studentId: dormRoomPlaces.studentId,
    })
    .from(dormRoomPlaces)
    .where(inArray(dormRoomPlaces.roomId, roomIds))
    .orderBy(asc(dormRoomPlaces.studentId));
  for (const place of places) {
    const ofRoom = residents.get(place.roomId) ?? [];
    residents.set(place.roomId, [...ofRoom, place.studentId]);
  }
  return residents;
}

type PhotoRow = typeof dormCleaningPhotos.$inferInsert;
type TickRow = typeof dormCleaningPhotoTicks.$inferInsert;

/**
 * The proof of a sample duty judged Memenuhi: a photo before and a
 * photo after, sent by the first resident of its room with every
 * resident ticked, on time; the one that still waits for Pengelola
 * Asrama came late. Their files come with the sample photos.
 */
function proofOf(
  row: DutyRow,
  dutyId: string,
  residents: string[],
): { photos: PhotoRow[]; ticks: TickRow[] } {
  const [sentBy] = residents;
  if (row.result !== "met" || sentBy === undefined) {
    return { photos: [], ticks: [] };
  }
  const afterAt = row.status === "judged" ? "06:40" : "05:50";
  const after = {
    id: crypto.randomUUID(),
    dutyId,
    side: "after" as const,
    sentBy,
    sentAt: momentOn(row.day, afterAt),
  };
  return {
    photos: [
      {
        id: crypto.randomUUID(),
        dutyId,
        side: "before",
        sentBy,
        sentAt: momentOn(row.day, "05:20"),
      },
      after,
    ],
    ticks: residents.map((studentId) => ({ photoId: after.id, studentId })),
  };
}

/** Adds the proofs of the sample duties judged Memenuhi. */
async function addProofsOf(
  db: Database,
  rows: DutyRow[],
  added: Map<string, string>,
): Promise<void> {
  const residents = await residentsOf(
    db,
    rows.flatMap((row) => (row.roomId ? [row.roomId] : [])),
  );
  const proofs = rows.map((row) =>
    proofOf(
      row,
      idOf(added, keyOf(row)),
      residents.get(row.roomId ?? "") ?? [],
    ),
  );
  const photos = proofs.flatMap((proof) => proof.photos);
  const ticks = proofs.flatMap((proof) => proof.ticks);
  if (photos.length > 0) await db.insert(dormCleaningPhotos).values(photos);
  if (ticks.length > 0) await db.insert(dormCleaningPhotoTicks).values(ticks);
}

type PlaceRow = typeof dormCleaningPlaces.$inferInsert;

/** The sample places of a dorm that start at its rooms with residents. */
async function sectorRows(
  db: Database,
  dorm: SampleDutyDorm,
  startsOn: string,
): Promise<PlaceRow[]> {
  const rooms = await roomsWithResidents(db, dorm);
  return SAMPLE_SECTORS[dorm].flatMap((sector) => {
    const room = rooms.find((each) => each.number === sector.room);
    if (!room) return [];
    const { floor, id: firstRoomId } = room;
    return [{ dorm, name: sector.name, floor, firstRoomId, startsOn }];
  });
}

/** Adds the sample places of every dorm. */
async function addSamplePlaces(db: Database, today: string): Promise<void> {
  const places: PlaceRow[] = SAMPLE_UNSET_DORMS.flatMap((dorm) =>
    SAMPLE_PLACES_TO_SET.map((name) => ({ dorm, name })),
  );
  const startsOn = sampleTurnsStart(today);
  for (const dorm of SAMPLE_DUTY_DORMS) {
    places.push(...(await sectorRows(db, dorm, startsOn)));
  }
  await db.insert(dormCleaningPlaces).values(places);
}

/**
 * The sample places of a dorm with the room whose turn each is on a day,
 * in the order of the list of BAM.
 */
function turnsOn(
  dorm: SampleDutyDorm,
  places: ListedPlace[],
  rooms: RoomWithStudents[],
  day: string,
): SampleTurn[] {
  const turns = turnsOfRound(places, rooms, day);
  return SAMPLE_SECTORS[dorm].flatMap(({ name }) => {
    const place = places.find((each) => each.name === name);
    const room = place && turns.get(place.id);
    return room ? [{ place: name, roomNumber: room.number }] : [];
  });
}

/** A moment of a sample day on campus, such as 10.00. */
function momentOn(day: string, time: string): Date {
  return new Date(`${day}T${time}:00+07:00`);
}

/** What the judgement and the validation of a sample duty write on it. */
function assessmentOf(duty: SampleDuty, staff: SampleStaff): Partial<DutyRow> {
  if (duty.result === null) return {};
  const judged = {
    status: duty.status,
    result: duty.result,
    judgeNote: duty.result === "not_met" ? SAMPLE_NOT_MET_NOTE : "",
    judgedBy: staff.judge,
    judgedAt: momentOn(duty.day, "10:00"),
  };
  if (duty.status !== "validated") return judged;
  return {
    ...judged,
    validatedBy: staff.manager,
    validatedAt: momentOn(duty.day, "15:00"),
  };
}

/** The log lines of a sample duty: its judgement, then its validation. */
function changesOf(dutyId: string, row: DutyRow): ChangeRow[] {
  if (!row.result || !row.judgedBy || !row.judgedAt) return [];
  const judged: ChangeRow = {
    dutyId,
    changedBy: row.judgedBy,
    changedAt: row.judgedAt,
    step: "judged",
    result: row.result,
    note: row.judgeNote ?? "",
  };
  if (!row.validatedBy || !row.validatedAt) return [judged];
  const validated: ChangeRow = {
    dutyId,
    changedBy: row.validatedBy,
    changedAt: row.validatedAt,
    step: "validated",
    result: row.result,
    note: "",
  };
  return [judged, validated];
}

function rowsOf(
  dorm: DormId,
  duties: SampleDuty[],
  ids: { places: Map<string, string>; rooms: Map<string, string> },
  staff: SampleStaff,
): DutyRow[] {
  return duties.map((duty) => {
    const placeId = ids.places.get(duty.place);
    const roomId = ids.rooms.get(duty.roomNumber);
    if (!placeId || !roomId) {
      throw new Error("A sample cleaning duty names no place or no room.");
    }
    const { day, roomNumber } = duty;
    return {
      day,
      dorm,
      placeId,
      roomId,
      roomNumber,
      // Who validated the duty a repeat is of; the app made the others.
      createdBy: duty.repeatOf === null ? null : staff.manager,
      // The app makes those of a day early that day, before sending opens.
      ...(duty.repeatOf === null && { createdAt: momentOn(day, "00:05") }),
      ...assessmentOf(duty, staff),
    };
  });
}

/** What tells the sample duties of a dorm apart: a place has one a day. */
function keyOf(duty: {
  day: string;
  placeId?: string | null | undefined;
}): string {
  return `${duty.day} ${duty.placeId ?? ""}`;
}

/** The id of the added duty that has a key. */
function idOf(added: Map<string, string>, key: string): string {
  const id = added.get(key);
  if (id === undefined) throw new Error("A sample duty was not added.");
  return id;
}

/**
 * Adds the duties of one dorm, then the repeats with the duty each one
 * repeats, then the log of their judgements and validations.
 */
async function addDutiesOf(
  db: Database,
  dorm: SampleDutyDorm,
  today: string,
  staff: SampleStaff,
): Promise<void> {
  const rooms = await roomsWithResidents(db, dorm);
  const places = await readCleaningPlaces(db, [dorm]);
  const duties = sampleCleaningDuties(today, (day) =>
    turnsOn(dorm, places, rooms, day),
  );
  const first = duties.filter((duty) => duty.repeatOf === null);
  if (first.length === 0) return;
  const ids = {
    places: new Map(places.map((place) => [place.name, place.id])),
    rooms: new Map(rooms.map((room) => [room.number, room.id])),
  };
  const firstRows = rowsOf(dorm, first, ids, staff);
  const inserted = await db
    .insert(dormCleaningDuties)
    .values(firstRows)
    .returning({
      id: dormCleaningDuties.id,
      day: dormCleaningDuties.day,
      placeId: dormCleaningDuties.placeId,
    });
  const added = new Map(inserted.map((duty) => [keyOf(duty), duty.id]));

  const repeats = duties.filter((duty) => duty.repeatOf !== null);
  const repeatRows = rowsOf(dorm, repeats, ids, staff).map((row, index) => {
    const repeated = duties[repeats[index]?.repeatOf ?? -1];
    if (!repeated) throw new Error("A sample repeat names no duty.");
    const [repeatedRow] = rowsOf(dorm, [repeated], ids, staff);
    if (!repeatedRow) throw new Error("A sample repeat names no duty.");
    return { ...row, repeatOf: idOf(added, keyOf(repeatedRow)) };
  });
  if (repeatRows.length > 0) {
    await db.insert(dormCleaningDuties).values(repeatRows);
  }

  const changes = firstRows.flatMap((row) =>
    changesOf(idOf(added, keyOf(row)), row),
  );
  if (changes.length > 0) await db.insert(dormCleaningChanges).values(changes);
  await addProofsOf(db, firstRows, added);
}

/**
 * Adds the sample cleaning places to every dorm, those of Dana Rakca and
 * Cipta Bakti each with its floor and the room that holds it in week 1,
 * and in these two the duties of the three days before today as the app
 * makes them: the first few of each day judged by the sample BAM -
 * Kerumahtanggaan and validated, but one that waits, with the repeat of
 * each one not met, and the photos before and photos after of each one
 * met. The duties of today are left to the app, which makes them once
 * someone signs in. Run after the sample rooms are filled. `today` is
 * today on campus.
 */
export async function addSampleDormCleaning(
  db: Database,
  today: string,
): Promise<void> {
  const staff = {
    manager: await sampleAccount(db, "dorm_manager"),
    judge: await sampleAccount(db, "bam_household"),
  };
  await addSamplePlaces(db, today);
  for (const dorm of SAMPLE_DUTY_DORMS) {
    await addDutiesOf(db, dorm, today, staff);
  }
}
