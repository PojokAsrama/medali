import type { SQL } from "drizzle-orm";
import { mondayOf } from "@/academic-periods/weekdays";
import type { Database } from "@/db/connect";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import { type CleaningParams, shownDorms } from "./cleaning-address";
import { type KeptBreak, readBreaksFrom, readDaysOff } from "./cleaning-breaks";
import type { DutyProof } from "./cleaning-photo";
import {
  type CleaningPlace,
  type ListedPlace,
  readCleaningPlaces,
} from "./cleaning-place-list";
import { DEFAULT_PROOF_HOURS, type ProofHours } from "./cleaning-proof-hours";
import { readProofHoursOn } from "./cleaning-proof-hours-store";
import { readProofs } from "./cleaning-proof-store";
import { type OccupiedRoom, readOccupiedRoomsOf } from "./cleaning-rooms";
import {
  countDutiesOn,
  countScheduledRooms,
  type OwnRoomPage,
  readOwnRoomPage,
  readPlaceDutiesOn,
  readPlacesOn,
  type ScheduledDuty,
} from "./cleaning-schedule";
import {
  countWaiting,
  type RankingPage,
  readRanking,
  type WaitingCounts,
} from "./cleaning-scores";
import { type KeptRooms, turnsOfWeek } from "./cleaning-turns";
import { readWeekRooms } from "./cleaning-week-rooms";
import {
  type RoomWithStudents,
  readRoomsWithStudentsOf,
} from "./rooms-with-students";

/** What Jadwal pembersihan shows of one dorm on the date picked. */
export interface DormSchedule {
  dorm: DormId;
  /** The places that show on the date. */
  places: CleaningPlace[];
  /** The rooms with residents today, which can be given a duty. */
  rooms: OccupiedRoom[];
  ownRooms: OwnRoomPage;
  /** How many of those rooms clean their own room on the date. */
  scheduledRooms: number;
  /** The hours of sending proof on the date, by which a proof came on time. */
  proofHours: ProofHours;
  /** Why cleaning is off on the date, or null when it is not. */
  dayOff: string | null;
}

/** What the Pembersihan asrama screen shows to staff. */
export interface CleaningView {
  /** The places of the dorms shown that are not removed. */
  places: ListedPlace[];
  /** The rooms with students today of each dorm shown, which hold a place. */
  studentRooms: Map<DormId, RoomWithStudents[]>;
  /** The number of the room each place is in this week, by the place. */
  turns: Record<string, string>;
  /** The same for the week of the date picked, from today on. */
  turnsOnDay: Record<string, string>;
  /** The duties of the places on the date that show. */
  placeDuties: ScheduledDuty[];
  schedules: DormSchedule[];
  /** The days off of the dorms shown that run or are to come. */
  breaks: KeptBreak[];
  /** How many duties show on the date, of places and of own rooms. */
  dutiesOnDay: number;
  /** "Menunggu validasi" and "Pembersihan ulang", of every date. */
  waiting: WaitingCounts;
  ranking: RankingPage;
  /** The photos sent for each duty shown, by its id; none for a duty without. */
  proofs: Record<string, DutyProof>;
}

async function readDormSchedule(
  db: Database,
  dorm: DormId,
  params: CleaningParams,
  rooms: OccupiedRoom[],
  placesOnDay: CleaningPlace[],
  onDay: Pick<DormSchedule, "proofHours" | "dayOff">,
): Promise<DormSchedule> {
  const [ownRooms, scheduledRooms] = await Promise.all([
    readOwnRoomPage(db, dorm, params.day, params.page),
    countScheduledRooms(db, dorm, params.day, rooms),
  ]);
  const places = placesOnDay.filter((place) => place.dorm === dorm);
  return { dorm, places, rooms, ownRooms, scheduledRooms, ...onDay };
}

/**
 * The number of the room each place is in for the week of a day. A place
 * in `weekRooms` stays there: those count for this week only.
 */
function turnNumbers(
  places: ListedPlace[],
  studentRooms: Map<DormId, RoomWithStudents[]>,
  day: string,
  weekRooms?: KeptRooms,
): Record<string, string> {
  const numbers: Record<string, string> = {};
  for (const [dorm, rooms] of studentRooms) {
    const ofDorm = places.filter((place) => place.dorm === dorm);
    const turns = turnsOfWeek(ofDorm, rooms, mondayOf(day), weekRooms);
    for (const [placeId, room] of turns) {
      numbers[placeId] = room.number;
    }
  }
  return numbers;
}

/** The photos sent for the duties shown, of the senders `visible` holds. */
async function readShownProofs(
  db: Database,
  duties: ScheduledDuty[],
  visible: SQL,
): Promise<Record<string, DutyProof>> {
  const proofs = await readProofs(
    db,
    duties.map((duty) => duty.id),
    visible,
  );
  return Object.fromEntries(proofs);
}

/**
 * Reads what the screen shows: one date, and one page of the rooms that
 * clean their own room, with the photos sent for them by the students
 * `photosVisible` holds, or none where it is null. It only reads. The
 * rooms with residents are those of `today`, the day on campus.
 */
export async function loadCleaning(
  db: Database,
  params: CleaningParams,
  today: string,
  photosVisible: SQL | null,
): Promise<CleaningView> {
  const dorms = shownDorms(params);
  const dormDay = await readDormDay(db, today);
  const [
    places,
    studentRooms,
    roomsByDorm,
    placesOnDay,
    placeDuties,
    dutiesOnDay,
    waiting,
    ranking,
    hoursByDorm,
    weekRooms,
    breaks,
    daysOff,
  ] = await Promise.all([
    readCleaningPlaces(db, dorms),
    readRoomsWithStudentsOf(db, dorms, dormDay),
    readOccupiedRoomsOf(db, dorms, today),
    readPlacesOn(db, dorms, params.day),
    readPlaceDutiesOn(db, dorms, params.day),
    countDutiesOn(db, dorms, params.day),
    countWaiting(db, dorms),
    readRanking(db, dorms, params.scorePage),
    readProofHoursOn(db, dorms, params.day),
    readWeekRooms(db, dorms, today),
    readBreaksFrom(db, dorms, today),
    readDaysOff(db, dorms, params.day),
  ]);
  const schedules = await Promise.all(
    dorms.map((dorm) =>
      readDormSchedule(
        db,
        dorm,
        params,
        roomsByDorm.get(dorm) ?? [],
        placesOnDay,
        {
          proofHours: hoursByDorm.get(dorm) ?? DEFAULT_PROOF_HOURS,
          dayOff: daysOff.get(dorm) ?? null,
        },
      ),
    ),
  );
  const shown = [
    ...placeDuties,
    ...schedules.flatMap((schedule) => schedule.ownRooms.duties),
  ];
  const turns = turnNumbers(places, studentRooms, today, weekRooms);
  const proofs =
    photosVisible === null
      ? {}
      : await readShownProofs(db, shown, photosVisible);
  function turnsOn(day: string): Record<string, string> {
    if (day < today) return {};
    if (mondayOf(day) === mondayOf(today)) return turns;
    return turnNumbers(places, studentRooms, day);
  }

  return {
    places,
    studentRooms,
    turns,
    turnsOnDay: turnsOn(params.day),
    placeDuties,
    schedules,
    breaks,
    dutiesOnDay,
    waiting,
    ranking,
    proofs,
  };
}
