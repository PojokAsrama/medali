import { and, asc, eq, isNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormCleaningPlaces } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import type { Parsed } from "@/parsed";
import {
  CLEANING_NOT_ALLOWED,
  PASTE_FLOOR_REFUSED,
  pasteRefused,
} from "./cleaning-messages";
import { type PastedPlace, planPastedPlaces } from "./cleaning-paste";
import { parseDorm, parseStartsOn } from "./cleaning-place-input";
import { readCleaningPlaces } from "./cleaning-place-list";
import { writeNamed } from "./cleaning-places";
import { holdRoomsWithStudents } from "./rooms-with-students";

/** What "Tempel daftar tempat" sends, not trusted. */
export interface SentPaste {
  dorm: string;
  floor: string;
  /** The day the places start, for every line. */
  startsOn: string;
  list: string;
}

/** How many places were saved, and on which floor. */
export interface SavedPaste {
  floor: number;
  places: number;
}

/** The places of a dorm, held until the change ends. */
export async function holdPlacesOf(tx: Database, dorm: DormId) {
  await tx
    .select({ id: dormCleaningPlaces.id })
    .from(dormCleaningPlaces)
    .where(
      and(
        eq(dormCleaningPlaces.dorm, dorm),
        isNull(dormCleaningPlaces.deletedAt),
      ),
    )
    .orderBy(asc(dormCleaningPlaces.id))
    .for("update");
  return readCleaningPlaces(tx, [dorm]);
}

/** Keeps a place of a floor with its start: a new one, or one it has. */
export async function writePlace(
  step: Database,
  dorm: DormId,
  startsOn: string,
  { placeId, name, room }: PastedPlace,
): Promise<void> {
  const kept = { name, floor: room.floor, firstRoomId: room.id, startsOn };
  if (placeId === null) {
    await step.insert(dormCleaningPlaces).values({ dorm, ...kept });
    return;
  }
  await step
    .update(dormCleaningPlaces)
    .set(kept)
    .where(eq(dormCleaningPlaces.id, placeId));
}

/**
 * "Simpan daftar": saves the places of one floor from a pasted list, each
 * with the room it starts at. All of it or nothing: with one line that
 * cannot be saved, nothing is. A place the list does not name stays as it
 * was. `today` is the day on campus.
 */
export async function savePastedPlaces(
  db: Database,
  actor: Pick<Account, "roles">,
  sent: SentPaste,
  today = campusDay(),
): Promise<Parsed<SavedPaste>> {
  if (!may(actor.roles, "manage_dorm_cleaning")) return CLEANING_NOT_ALLOWED;
  const dorm = parseDorm(sent.dorm);
  if (!dorm.ok) return dorm;
  const startsOn = parseStartsOn(sent.startsOn);
  if (!startsOn.ok) return startsOn;

  return db.transaction(async (tx) => {
    const places = await holdPlacesOf(tx, dorm.value);
    const rooms = await holdRoomsWithStudents(tx, dorm.value, today);
    const floor = rooms.find(
      (room) => String(room.floor) === sent.floor,
    )?.floor;
    if (floor === undefined) return PASTE_FLOOR_REFUSED;
    const plan = planPastedPlaces(sent.list, { floor, places, rooms });
    const [fault] = plan.faults;
    if (fault) return pasteRefused(fault);
    const written = await writeNamed(tx, async (step) => {
      for (const place of plan.places) {
        await writePlace(step, dorm.value, startsOn.value, place);
      }
      return plan.places;
    });
    if (!written.ok) return written;
    return { ok: true, value: { floor, places: plan.places.length } };
  });
}
