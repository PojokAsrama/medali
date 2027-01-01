import {
  and,
  asc,
  between,
  count,
  eq,
  isNotNull,
  not,
  type SQL,
  sql,
} from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import {
  dormCleaningBreaks,
  dormCleaningDuties,
  dormCleaningPhotos,
} from "@/db/schema";
import type { Parsed } from "@/parsed";
import {
  type CleaningBreak,
  parseBreak,
  type SentBreak,
} from "./cleaning-break-input";
import { readDaysOffAfter } from "./cleaning-breaks";
import { lockPlace } from "./cleaning-duties";
import {
  breakSaved,
  CLEANING_NOT_ALLOWED,
  type FoundOnBreak,
} from "./cleaning-messages";
import { takenDaysAfter } from "./cleaning-repeat";
import { repeatDay } from "./cleaning-repeat-day";
import { NEVER_JUDGED } from "./cleaning-schedule";
import { lockRoom } from "./room-lock";

const HAS_PHOTO: SQL = sql`exists (select 1 from ${dormCleaningPhotos} where ${dormCleaningPhotos.dutyId} = ${dormCleaningDuties.id})`;

/** A "Pembersihan ulang" nobody has cleaned or judged yet. */
const REPEAT_TO_DO = and(
  isNotNull(dormCleaningDuties.repeatOf),
  NEVER_JUDGED,
  not(HAS_PHOTO),
);

function onBreak({ dorm, startsOn, endsOn }: CleaningBreak): SQL | undefined {
  return and(
    eq(dormCleaningDuties.dorm, dorm),
    between(dormCleaningDuties.day, startsOn, endsOn),
  );
}

/** How many duties on the days of a break meet a condition. */
async function countOnBreak(
  tx: Database,
  set: CleaningBreak,
  condition: SQL | undefined,
): Promise<number> {
  const [counted] = await tx
    .select({ duties: count() })
    .from(dormCleaningDuties)
    .where(and(onBreak(set), condition));
  return counted?.duties ?? 0;
}

/** A repeat on the days of a break. */
interface Repeat {
  id: string;
  placeId: string | null;
  roomId: string | null;
}

/** Each id once, in one order, so two changes never wait for each other. */
function inOrder(ids: (string | null)[]): string[] {
  return [...new Set(ids.filter((id) => id !== null))].sort();
}

/**
 * Holds the places and rooms of some repeats until the change ends: every
 * place before any room, as every other change does. Gives back the
 * repeats whose place and room are still there.
 */
async function holdSpots(tx: Database, repeats: Repeat[]): Promise<Repeat[]> {
  const held = new Set<string>();
  for (const id of inOrder(repeats.map((repeat) => repeat.placeId))) {
    if (await lockPlace(tx, id)) held.add(id);
  }
  for (const id of inOrder(repeats.map((repeat) => repeat.roomId))) {
    if (await lockRoom(tx, id)) held.add(id);
  }
  return repeats.filter(
    ({ placeId, roomId }) =>
      (placeId === null || held.has(placeId)) &&
      roomId !== null &&
      held.has(roomId),
  );
}

/** Moves one repeat past a break, or says false when it was done meanwhile. */
async function moveRepeat(
  tx: Database,
  { id, placeId, roomId }: Repeat,
  endsOn: string,
  daysOff: readonly string[],
): Promise<boolean> {
  if (roomId === null) return false;
  const taken = await takenDaysAfter(tx, { placeId }, roomId, endsOn);
  const moved = await tx
    .update(dormCleaningDuties)
    .set({ day: repeatDay(endsOn, [...taken, ...daysOff]) })
    .where(and(eq(dormCleaningDuties.id, id), REPEAT_TO_DO))
    .returning({ id: dormCleaningDuties.id });
  return moved.length > 0;
}

/**
 * Moves every "Pembersihan ulang" still to be done on the days of a break
 * to the first day after it on which its place, or own room, is free and
 * cleaning is not off, so a room that did not meet still cleans again.
 * Gives back how many moved.
 */
async function moveRepeats(
  tx: Database,
  set: CleaningBreak,
  today: string,
): Promise<number> {
  const repeats = await tx
    .select({
      id: dormCleaningDuties.id,
      placeId: dormCleaningDuties.placeId,
      roomId: dormCleaningDuties.roomId,
    })
    .from(dormCleaningDuties)
    .where(and(onBreak(set), REPEAT_TO_DO))
    .orderBy(
      asc(dormCleaningDuties.placeId),
      asc(dormCleaningDuties.day),
      asc(dormCleaningDuties.id),
    );
  if (repeats.length === 0) return 0;
  const daysOff = await readDaysOffAfter(tx, set.dorm, today);
  let moved = 0;
  for (const repeat of await holdSpots(tx, repeats)) {
    if (await moveRepeat(tx, repeat, set.endsOn, daysOff)) moved++;
  }
  return moved;
}

/**
 * What the days of a break hold already: the duties BAM judged and those
 * with photos that will not be judged, which stay, and the repeats, which
 * move past it.
 */
async function settleDuties(
  tx: Database,
  set: CleaningBreak,
  today: string,
): Promise<FoundOnBreak> {
  return {
    judged: await countOnBreak(tx, set, not(NEVER_JUDGED)),
    withProof: await countOnBreak(tx, set, and(NEVER_JUDGED, HAS_PHOTO)),
    moved: await moveRepeats(tx, set, today),
  };
}

/**
 * "Liburkan": turns cleaning off in a dorm from a first to a last day,
 * today or later, with a reason. Those days get no duty, take no proof
 * and no judgement. Nothing is erased: a duty made already is hidden
 * while the break holds, with its photos kept, and one BAM judged before
 * stays with its judgement. A "Pembersihan ulang" nobody did yet moves
 * past the break. The answer says so. `today` is the day on campus.
 */
export async function setCleaningBreak(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  sent: SentBreak,
  today = campusDay(),
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_cleaning")) return CLEANING_NOT_ALLOWED;
  const parsed = parseBreak(sent, today);
  if (!parsed.ok) return parsed;
  const set = parsed.value;
  const found = await db.transaction(async (tx) => {
    await tx.insert(dormCleaningBreaks).values({ ...set, setBy: actor.id });
    return settleDuties(tx, set, today);
  });
  return { ok: true, value: breakSaved(set, found) };
}
