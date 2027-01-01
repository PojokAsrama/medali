import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import type { DormId } from "@/dorms/dorms";
import type { Parsed } from "@/parsed";
import {
  type FloorRow,
  floorSeen,
  floorStart,
  readFloorRows,
} from "./cleaning-floor-table";
import {
  CLEANING_NOT_ALLOWED,
  FLOOR_CHANGED,
  floorHasMorePlaces,
  sectorRefused,
} from "./cleaning-messages";
import { holdPlacesOf, writePlace } from "./cleaning-paste-store";
import { parseDorm } from "./cleaning-place-input";
import { writeNamed } from "./cleaning-places";
import { nextRound } from "./cleaning-rolling";
import { lockRolling, readRollingPlan } from "./cleaning-rolling-store";
import { readHeldRooms, readRoundRooms } from "./cleaning-round-rooms";
import { holdRoomsWithStudents } from "./rooms-with-students";

/** What "Atur sektor" sends, not trusted. */
export interface SentFloor {
  dorm: string;
  floor: string;
  /** The day the screen said the new order starts. */
  startsOn: string;
  /** The floor the table was made of, as `floorSeen` writes it. */
  seen: string;
  rows: SentRow[];
}

export interface SentRow {
  roomId: string;
  /** The place the row came with, or empty for none. */
  placeId: string;
  name: string;
}

export interface SavedFloor {
  floor: number;
  places: number;
  startsOn: string;
}

/** The floor as it stands, held until the change ends. */
async function holdFloor(
  tx: Database,
  dorm: DormId,
  sentFloor: string,
  today: string,
) {
  await lockRolling(tx, dorm);
  const places = await holdPlacesOf(tx, dorm);
  const rooms = await holdRoomsWithStudents(tx, dorm, today);
  const plan = await readRollingPlan(tx, dorm);
  const kept = await readRoundRooms(tx, new Map([[dorm, plan]]), today);
  const floor = Number(sentFloor);
  const on = { floor, places, rooms };
  const startsOn = floorStart(on, new Set(kept.keys()), {
    plan,
    today,
    next: nextRound(plan, today),
  });
  return { on, startsOn };
}

/**
 * The rows sent, each with its room. Null unless they are exactly the
 * rooms with students of the floor, once each.
 */
function rowsOfRooms(
  sent: readonly SentRow[],
  { floor, rooms }: Awaited<ReturnType<typeof holdFloor>>["on"],
): FloorRow[] | null {
  const here = rooms.filter((room) => room.floor === floor);
  if (here.length === 0 || sent.length !== here.length) return null;
  const rows = here.flatMap((room) => {
    const row = sent.find((each) => each.roomId === room.id);
    if (!row) return [];
    return [{ room, placeId: row.placeId || null, name: row.name }];
  });
  return rows.length === here.length ? rows : null;
}

/**
 * "Simpan sektor": gives every room with students of a floor one place,
 * from the start of the next round, or at once on a floor that has none
 * yet. The places move on from this order. All of it or nothing: refused
 * when the rooms, the places or the start are not those the screen
 * showed, when a room has no place, or when a place has no room. `today`
 * is the day on campus.
 */
export async function saveFloorSectors(
  db: Database,
  actor: Pick<Account, "roles">,
  sent: SentFloor,
  today = campusDay(),
): Promise<Parsed<SavedFloor>> {
  if (!may(actor.roles, "manage_dorm_cleaning")) return CLEANING_NOT_ALLOWED;
  const dorm = parseDorm(sent.dorm);
  if (!dorm.ok) return dorm;

  return db.transaction(async (tx) => {
    const { on, startsOn } = await holdFloor(tx, dorm.value, sent.floor, today);
    const rows = rowsOfRooms(sent.rows, on);
    const isSame = sent.startsOn === startsOn && sent.seen === floorSeen(on);
    if (rows === null || !isSame) return FLOOR_CHANGED;
    const reading = readFloorRows(rows, on);
    const faulty = reading.rows.find((row) => row.fault !== null);
    if (faulty) return sectorRefused(faulty.room.number, faulty.fault ?? "");
    if (!reading.maySave) return floorHasMorePlaces(reading.left);
    const held = await readHeldRooms(tx, dorm.value, today);
    const written = await writeNamed(tx, async (step) => {
      for (const { room, placeId, name } of reading.rows) {
        const place = { room, placeId, name: name.trim() };
        await writePlace(step, dorm.value, { startsOn, held }, place);
      }
      return reading.rows;
    });
    if (!written.ok) return written;
    const { floor } = on;
    return { ok: true, value: { floor, places: rows.length, startsOn } };
  });
}
