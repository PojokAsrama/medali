import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  min,
  type SQL,
} from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import {
  dormCleaningBreaks,
  dormCleaningChanges,
  dormCleaningDuties,
  dormCleaningPhotos,
  dormCleaningPhotoTicks,
  dormCleaningPlaces,
  dormHealthStatusChanges,
  dormLeaves,
  dormRoomPlaces,
  dormRooms,
  dormViolations,
  students,
} from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import { COMMANDER_DORMS } from "@/dorms/floor-commanders";
import { roomDormInSql } from "@/dorms/resident-condition";
import { pageWithin } from "@/ui/list-pages";
import { careStays } from "./care-stays";
import type { ProofHours } from "./cleaning-proof-hours";
import { readProofHoursOn } from "./cleaning-proof-hours-store";
import {
  type AfterPhoto,
  CLEANING_TYPE_CODES,
  type CleaningTypes,
  MISS_MARKS,
  MISS_WORDS,
  missOf,
} from "./cleaning-proposal";
import { ownRoomWords, roomWords } from "./cleaning-rows";
import {
  DUTY_ROOM_NUMBER,
  DUTY_SHOWN,
  PLACE_OF_DUTY,
  ROOM_OF_DUTY,
} from "./cleaning-schedule";
import { AWAY_FROM_ROOM_STATUSES } from "./dorm-health-status-ids";
import {
  readSwitchChanges,
  type SwitchChange,
  wasFloorOpenAllOf,
} from "./floor-switches";
import type { LeaveSpan } from "./leave-cover";
import { APPROVED_STATUSES } from "./leave-ids";
import { spanOfHeld } from "./leave-store";
import type { OfferedType } from "./violation-draft";
import { VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import { firstProposedDay, type ViolationProposal } from "./violation-proposal";
import type { ViolationProposals } from "./violation-proposals";
import { readViolationTypes } from "./violation-types";

/*
 * The violations proposed from the cleaning duties of the floors that are
 * switched on. Nothing keeps a proposal: it is read from the duties and
 * their photos each time.
 */

/**
 * How long after the closing a day is proposed. A photo that came just in
 * time is kept only once it is uploaded.
 */
const UPLOADS_TAKE_MS = 5 * 60 * 1000;

/** A duty whose sending has closed, on a floor open all that time. */
interface ProposingDuty {
  id: string;
  day: string;
  dorm: DormId;
  roomId: string;
  /** The place and the room, as the list names them. */
  words: string;
  hours: ProofHours;
  span: LeaveSpan;
  isJudgedEarly: boolean;
}

interface KeptBreak {
  dorm: DormId;
  startsOn: string;
  endsOn: string;
  removedFrom: string | null;
  deletedAt: Date | null;
}

/** Every "Libur" that ends on a day or later, with those staff ended. */
function readBreaks(db: Database, since: string): Promise<KeptBreak[]> {
  return db
    .select({
      dorm: dormCleaningBreaks.dorm,
      startsOn: dormCleaningBreaks.startsOn,
      endsOn: dormCleaningBreaks.endsOn,
      removedFrom: dormCleaningBreaks.removedFrom,
      deletedAt: dormCleaningBreaks.deletedAt,
    })
    .from(dormCleaningBreaks)
    .where(gte(dormCleaningBreaks.endsOn, since));
}

/**
 * Whether a day is off in a dorm, or was still off when sending opened. A
 * duty that was judged shows on such a day too.
 */
function wasOffAt(
  breaks: readonly KeptBreak[],
  { dorm, day }: { dorm: DormId; day: string },
  opening: Date,
): boolean {
  return breaks.some(
    (each) =>
      each.dorm === dorm &&
      each.startsOn <= day &&
      each.endsOn >= day &&
      (each.removedFrom ?? day) <= day &&
      (each.deletedAt === null || each.deletedAt > opening),
  );
}

function readDuties(db: Database, now: Date) {
  return db
    .select({
      id: dormCleaningDuties.id,
      day: dormCleaningDuties.day,
      dorm: dormCleaningDuties.dorm,
      place: dormCleaningPlaces.name,
      roomId: dormRooms.id,
      roomNumber: DUTY_ROOM_NUMBER,
      floor: dormRooms.floor,
      createdBy: dormCleaningDuties.createdBy,
      createdAt: dormCleaningDuties.createdAt,
    })
    .from(dormCleaningDuties)
    .innerJoin(dormRooms, ROOM_OF_DUTY)
    .leftJoin(dormCleaningPlaces, PLACE_OF_DUTY)
    .where(
      and(
        gte(dormCleaningDuties.day, firstProposedDay(now)),
        lte(dormCleaningDuties.day, campusDay(now)),
        inArray(dormCleaningDuties.dorm, [...COMMANDER_DORMS]),
        DUTY_SHOWN,
      ),
    )
    .orderBy(asc(dormCleaningDuties.id));
}

type KeptDuty = Awaited<ReturnType<typeof readDuties>>[number];

/** The hours of each dorm on each of the days. */
async function readHours(db: Database, days: string[]) {
  const read = days.map(
    async (day) =>
      [day, await readProofHoursOn(db, COMMANDER_DORMS, day)] as const,
  );
  return new Map(await Promise.all(read));
}

/** When each of the duties that were judged was judged first. */
async function readFirstJudged(
  db: Database,
  dutyIds: string[],
): Promise<Map<string, Date>> {
  const rows = await db
    .select({
      dutyId: dormCleaningChanges.dutyId,
      at: min(dormCleaningChanges.changedAt),
    })
    .from(dormCleaningChanges)
    .where(inArray(dormCleaningChanges.dutyId, dutyIds))
    .groupBy(dormCleaningChanges.dutyId);
  return new Map(
    rows.flatMap(({ dutyId, at }) => (at === null ? [] : [[dutyId, at]])),
  );
}

/** What decides, beside the duty and its hours, whether it proposes. */
interface ProposingFacts {
  changes: SwitchChange[];
  breaks: KeptBreak[];
  judged: Map<string, Date>;
}

/**
 * Whether a duty was there in time to send for it. One staff gave by hand
 * has to be there when sending opens. The app makes those of a day at the
 * first visit, so one of the app has until batas tepat waktu.
 */
function wasGivenInTime(
  { day, createdBy, createdAt }: KeptDuty,
  hours: ProofHours,
  opening: Date,
): boolean {
  if (createdBy !== null) return createdAt <= opening;
  return createdAt <= new Date(`${day}T${hours.onTimeUntil}:00+07:00`);
}

/**
 * A duty as the proposals read it, or null for one that proposes nothing:
 * its sending has not closed, its floor was not on all that time, its day
 * is off or was when sending opened, or it was given too late.
 */
function proposingOf(
  duty: KeptDuty,
  hours: ProofHours,
  now: Date,
  facts: ProposingFacts,
): ProposingDuty | null {
  const { id, day, dorm, roomId, place, roomNumber } = duty;
  const { opensAt: startTime, closesAt: endTime } = hours;
  const span = spanOfHeld({ day, startTime, endTime });
  if (now.getTime() < span.end.getTime() + UPLOADS_TAKE_MS) return null;
  if (!wasFloorOpenAllOf(facts.changes, duty, day, span)) return null;
  if (wasOffAt(facts.breaks, duty, span.start)) return null;
  if (!wasGivenInTime(duty, hours, span.start)) return null;
  const judgedAt = facts.judged.get(id);
  const isJudgedEarly = judgedAt !== undefined && judgedAt <= span.end;
  const words =
    place === null
      ? ownRoomWords(roomNumber)
      : `${place} · ${roomWords(roomNumber)}`;
  return { id, day, dorm, roomId, words, hours, span, isJudgedEarly };
}

async function readProposingDuties(
  db: Database,
  now: Date,
): Promise<ProposingDuty[]> {
  const changes = await readSwitchChanges(db);
  if (changes.length === 0) return [];
  const [duties, breaks] = await Promise.all([
    readDuties(db, now),
    readBreaks(db, firstProposedDay(now)),
  ]);
  const [hours, judged] = await Promise.all([
    readHours(db, [...new Set(duties.map(({ day }) => day))]),
    readFirstJudged(
      db,
      duties.map(({ id }) => id),
    ),
  ]);
  return duties.flatMap((duty) => {
    const ofDorm = hours.get(duty.day)?.get(duty.dorm);
    if (ofDorm === undefined) return [];
    const read = proposingOf(duty, ofDorm, now, {
      changes,
      breaks,
      judged,
    });
    return read === null ? [] : [read];
  });
}

/** The photos after of the duties, with who is ticked, by the duty. */
async function readAfterPhotos(
  db: Database,
  dutyIds: string[],
): Promise<Map<string, AfterPhoto>> {
  const rows = await db
    .select({
      dutyId: dormCleaningPhotos.dutyId,
      sentAt: dormCleaningPhotos.sentAt,
      studentId: dormCleaningPhotoTicks.studentId,
    })
    .from(dormCleaningPhotos)
    .leftJoin(
      dormCleaningPhotoTicks,
      eq(dormCleaningPhotoTicks.photoId, dormCleaningPhotos.id),
    )
    .where(
      and(
        inArray(dormCleaningPhotos.dutyId, dutyIds),
        eq(dormCleaningPhotos.side, "after"),
      ),
    );
  const photos = new Map<string, { sentAt: Date; ticked: Set<string> }>();
  for (const { dutyId, sentAt, studentId } of rows) {
    const photo = photos.get(dutyId) ?? { sentAt, ticked: new Set<string>() };
    if (studentId !== null) photo.ticked.add(studentId);
    photos.set(dutyId, photo);
  }
  return photos;
}

/**
 * The room of each photo after a resident was ticked on, by the resident
 * and the day, also of floors that are off: who moved rooms since is
 * ticked in the room they left.
 */
async function readTickedRooms(
  db: Database,
  now: Date,
): Promise<Map<string, Set<string | null>>> {
  const rows = await db
    .select({
      studentId: dormCleaningPhotoTicks.studentId,
      day: dormCleaningDuties.day,
      roomId: dormCleaningDuties.roomId,
    })
    .from(dormCleaningPhotoTicks)
    .innerJoin(
      dormCleaningPhotos,
      eq(dormCleaningPhotos.id, dormCleaningPhotoTicks.photoId),
    )
    .innerJoin(
      dormCleaningDuties,
      eq(dormCleaningDuties.id, dormCleaningPhotos.dutyId),
    )
    .where(
      and(
        eq(dormCleaningPhotos.side, "after"),
        gte(dormCleaningDuties.day, firstProposedDay(now)),
      ),
    );
  const rooms = new Map<string, Set<string | null>>();
  for (const { studentId, day, roomId } of rows) {
    const key = `${studentId} ${day}`;
    rooms.set(key, (rooms.get(key) ?? new Set()).add(roomId));
  }
  return rooms;
}

/** The residents of the rooms today whom `which` holds, by name. */
async function readResidents(
  db: Database,
  roomIds: string[],
  which: SQL | undefined,
  now: Date,
) {
  const dormDay = await readDormDay(db, campusDay(now));
  return db
    .select({
      studentId: students.id,
      name: students.name,
      nim: students.nim,
      roomId: dormRoomPlaces.roomId,
    })
    .from(dormRoomPlaces)
    .innerJoin(students, eq(students.id, dormRoomPlaces.studentId))
    .innerJoin(dormRooms, eq(dormRooms.id, dormRoomPlaces.roomId))
    .where(
      and(
        inArray(dormRoomPlaces.roomId, roomIds),
        eq(roomDormInSql(dormDay), dormRooms.dorm),
        which,
      ),
    )
    .orderBy(asc(students.name), asc(students.nim));
}

/** A proposal with the time of sending it is about. */
interface Candidate {
  proposal: ViolationProposal;
  span: LeaveSpan;
}

/** A time a resident could not take part: on leave, or cared for elsewhere. */
interface Absence {
  studentId: string;
  from: Date;
  /** Null while it lasts. */
  until: Date | null;
}

/**
 * When the students were in isolation or inpatients. The list never says
 * that this is why someone is not on it: who schedules violations may not
 * see it there.
 */
async function readCareAway(
  db: Database,
  studentIds: string[],
): Promise<Absence[]> {
  const stays = careStays(
    db,
    inArray(dormHealthStatusChanges.studentId, studentIds),
  );
  return db
    .select({
      studentId: stays.studentId,
      from: stays.startedAt,
      until: stays.endedAt,
    })
    .from(stays)
    .where(inArray(stays.status, [...AWAY_FROM_ROOM_STATUSES]));
}

/** The approved leaves of the students that end after a moment. */
async function readLeaves(
  db: Database,
  studentIds: string[],
  now: Date,
): Promise<Absence[]> {
  const leaves = await db
    .select({
      studentId: dormLeaves.studentId,
      startsAt: dormLeaves.startsAt,
      endsAt: dormLeaves.endsAt,
      returnedAt: dormLeaves.returnedAt,
    })
    .from(dormLeaves)
    .where(
      and(
        inArray(dormLeaves.studentId, studentIds),
        inArray(dormLeaves.status, APPROVED_STATUSES),
        lt(dormLeaves.startsAt, now),
        gte(
          dormLeaves.endsAt,
          new Date(`${firstProposedDay(now)}T00:00:00+07:00`),
        ),
      ),
    );
  // Excused up to the return, when that was before the end of the leave.
  return leaves.map(({ studentId, startsAt, returnedAt, endsAt }) => ({
    studentId,
    from: startsAt,
    until: returnedAt !== null && returnedAt < endsAt ? returnedAt : endsAt,
  }));
}

/**
 * The violations of the students that keep a day of cleaning from being
 * proposed: one of the two types in force, however it was recorded, and
 * one scheduled from a proposal, also when it was removed later as a
 * wrong entry. One cancelled before its announcement keeps nothing.
 */
async function readRecorded(
  db: Database,
  studentIds: string[],
  typeIds: string[],
  now: Date,
): Promise<Set<string>> {
  const rows = await db
    .select({
      studentId: dormViolations.studentId,
      day: dormViolations.day,
      typeId: dormViolations.typeId,
      cleaningDutyId: dormViolations.cleaningDutyId,
      removedAt: dormViolations.removedAt,
    })
    .from(dormViolations)
    .where(
      and(
        inArray(dormViolations.studentId, studentIds),
        gte(dormViolations.day, firstProposedDay(now)),
        isNull(dormViolations.cancelledAt),
      ),
    );
  const recorded = rows.filter(
    ({ typeId, cleaningDutyId, removedAt }) =>
      cleaningDutyId !== null ||
      (removedAt === null && typeId !== null && typeIds.includes(typeId)),
  );
  return new Set(recorded.map(({ studentId, day }) => `${studentId} ${day}`));
}

/** The two types of cleaning that are on, and the keys of both. */
export async function readCleaningTypes(
  db: Database,
): Promise<{ types: CleaningTypes<OfferedType>; typeIds: string[] }> {
  const all = await readViolationTypes(db);
  const found = (code: string) => all.find((type) => type.code === code);
  const late = found(CLEANING_TYPE_CODES.late);
  const absent = found(CLEANING_TYPE_CODES.absent);
  const offered = (type: typeof late): OfferedType | null =>
    type?.active ? { id: type.id, name: type.name, points: type.points } : null;
  return {
    types: { late: offered(late), absent: offered(absent) },
    typeIds: [late, absent].flatMap((type) => (type ? [type.id] : [])),
  };
}

/** What the residents of the duties missed, each day once, without what excuses them. */
async function readCandidates(
  db: Database,
  duties: ProposingDuty[],
  types: CleaningTypes<OfferedType>,
  which: SQL | undefined,
  now: Date,
): Promise<Candidate[]> {
  const photos = await readAfterPhotos(
    db,
    duties.map(({ id }) => id),
  );
  const residents = await readResidents(
    db,
    [...new Set(duties.map(({ roomId }) => roomId))],
    which,
    now,
  );
  const tickedRooms = await readTickedRooms(db, now);
  const isTickedElsewhere = (studentId: string, day: string, roomId: string) =>
    [...(tickedRooms.get(`${studentId} ${day}`) ?? [])].some(
      (ticked) => ticked !== roomId,
    );
  const ofDay = new Map<
    string,
    (ProposingDuty & { after: AfterPhoto | null })[]
  >();
  for (const duty of duties) {
    const key = `${duty.roomId} ${duty.day}`;
    const after = photos.get(duty.id) ?? null;
    ofDay.set(key, [...(ofDay.get(key) ?? []), { ...duty, after }]);
  }
  const days = [...new Set(duties.map(({ day }) => day))].sort().reverse();
  return days.flatMap((day) =>
    residents.flatMap(({ roomId, studentId, name, nim }) => {
      const missed = missOf(studentId, ofDay.get(`${roomId} ${day}`) ?? []);
      if (missed === null) return [];
      if (isTickedElsewhere(studentId, day, roomId)) return [];
      const { duty, miss } = missed;
      const mark = MISS_MARKS[miss];
      const type = types[mark];
      if (type === null) return [];
      const proposal: ViolationProposal = {
        countId: duty.id,
        studentId,
        name,
        nim,
        dorm: duty.dorm,
        day,
        activityName: duty.words,
        mark,
        markWords: MISS_WORDS[miss],
        typeId: type.id,
        typeName: type.name,
        points: type.points,
      };
      return [{ proposal, span: duty.span }];
    }),
  );
}

/**
 * Every proposal from cleaning at `now` of the students `which` holds,
 * the latest day first, those of a day by name: who sent late or took no
 * part, on a floor switched on, with a type that is on, no approved leave,
 * isolation or inpatient care during the hours of sending, and nothing
 * recorded for it yet.
 */
export async function readCleaningProposalsOf(
  db: Database,
  which: SQL | undefined,
  now: Date,
): Promise<ViolationProposal[]> {
  const { types, typeIds } = await readCleaningTypes(db);
  if (types.late === null && types.absent === null) return [];
  const duties = await readProposingDuties(db, now);
  if (duties.length === 0) return [];
  const candidates = await readCandidates(db, duties, types, which, now);
  if (candidates.length === 0) return [];
  const studentIds = [
    ...new Set(candidates.map(({ proposal }) => proposal.studentId)),
  ];
  const [leaves, care, recorded] = await Promise.all([
    readLeaves(db, studentIds, now),
    readCareAway(db, studentIds),
    readRecorded(db, studentIds, typeIds, now),
  ]);
  const isExcused = ({ proposal, span }: Candidate) =>
    [...leaves, ...care].some(
      ({ studentId, from, until }) =>
        studentId === proposal.studentId &&
        from < span.end &&
        (until === null || until > span.start),
    );
  return candidates
    .filter((each) => !isExcused(each))
    .map(({ proposal }) => proposal)
    .filter(({ studentId, day }) => !recorded.has(`${studentId} ${day}`));
}

/** "Usulan pembersihan": a page of those proposals, 20 a page. */
export async function readCleaningProposals(
  db: Database,
  visible: SQL,
  now: Date,
  page: number,
): Promise<ViolationProposals> {
  const all = await readCleaningProposalsOf(db, visible, now);
  const shown = pageWithin(page, all.length, VIOLATIONS_PAGE_SIZE);
  const from = (shown - 1) * VIOLATIONS_PAGE_SIZE;
  return {
    rows: all.slice(from, from + VIOLATIONS_PAGE_SIZE),
    matching: all.length,
    page: shown,
  };
}
