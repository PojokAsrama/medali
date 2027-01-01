import { and, asc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormCleaningPlaces, dormCleaningRollings } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import type { Parsed } from "@/parsed";
import { CLEANING_NOT_ALLOWED, rollingSaved } from "./cleaning-messages";
import { parseDorm } from "./cleaning-place-input";
import {
  type DatedRolling,
  nextRound,
  type Rolling,
  type RollingPlan,
  startAfterChange,
  withRolling,
} from "./cleaning-rolling";
import { parseRolling, type SentRolling } from "./cleaning-rolling-input";

/** The rolling plan of each of some dorms. */
export type RollingPlans = Map<DormId, DatedRolling[]>;

/** The rollings of some dorms that staff did not replace, by dorm. */
export async function readRollingPlans(
  db: Database,
  dorms: readonly DormId[],
): Promise<RollingPlans> {
  const plans: RollingPlans = new Map(dorms.map((dorm) => [dorm, []]));
  const rows = await db
    .select({
      dorm: dormCleaningRollings.dorm,
      startsOn: dormCleaningRollings.startsOn,
      weekday: dormCleaningRollings.weekday,
      backward: dormCleaningRollings.backward,
      jump: dormCleaningRollings.jump,
    })
    .from(dormCleaningRollings)
    .where(
      and(
        inArray(dormCleaningRollings.dorm, [...dorms]),
        isNull(dormCleaningRollings.replacedAt),
      ),
    )
    .orderBy(asc(dormCleaningRollings.startsOn));
  for (const { dorm, ...rolling } of rows) plans.get(dorm)?.push(rolling);
  return plans;
}

/** The rolling plan of one dorm. */
export async function readRollingPlan(
  db: Database,
  dorm: DormId,
): Promise<DatedRolling[]> {
  return (await readRollingPlans(db, [dorm])).get(dorm) ?? [];
}

/**
 * Holds how the places of a dorm move until the change ends, so a new
 * order of a floor and a new rolling are never saved at the same moment.
 */
export async function lockRolling(tx: Database, dorm: DormId): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('dorm_cleaning_rolling'), hashtext(${dorm}))`,
  );
}

/** Marks the rollings of a dorm that have not started as replaced. */
async function replaceUpcoming(
  tx: Database,
  dorm: DormId,
  replacedBy: string,
  today: string,
): Promise<void> {
  await tx
    .update(dormCleaningRollings)
    .set({ replacedAt: new Date(), replacedBy })
    .where(
      and(
        eq(dormCleaningRollings.dorm, dorm),
        gt(dormCleaningRollings.startsOn, today),
        isNull(dormCleaningRollings.replacedAt),
      ),
    );
}

/** Moves the starts set for the next round along with that round. */
async function moveStarts(
  tx: Database,
  dorm: DormId,
  plans: { before: RollingPlan; after: RollingPlan },
  today: string,
): Promise<void> {
  const places = await tx
    .select({
      id: dormCleaningPlaces.id,
      startsOn: dormCleaningPlaces.startsOn,
    })
    .from(dormCleaningPlaces)
    .where(
      and(
        eq(dormCleaningPlaces.dorm, dorm),
        gt(dormCleaningPlaces.startsOn, today),
        isNull(dormCleaningPlaces.deletedAt),
      ),
    )
    .orderBy(asc(dormCleaningPlaces.id))
    .for("no key update");
  const moved = places.filter(
    ({ startsOn }) =>
      startsOn !== null &&
      startAfterChange(startsOn, plans, today) !== startsOn,
  );
  if (moved.length === 0) return;
  await tx
    .update(dormCleaningPlaces)
    .set({ startsOn: nextRound(plans.after, today) })
    .where(
      inArray(
        dormCleaningPlaces.id,
        moved.map((place) => place.id),
      ),
    );
}

async function keepRolling(
  tx: Database,
  setBy: string,
  dorm: DormId,
  rolling: Rolling,
  today: string,
): Promise<string> {
  await lockRolling(tx, dorm);
  const before = await readRollingPlan(tx, dorm);
  const after = withRolling(before, rolling, today);
  const startsOn = after.at(-1)?.startsOn ?? today;
  await replaceUpcoming(tx, dorm, setBy, today);
  await tx
    .insert(dormCleaningRollings)
    .values({ dorm, ...rolling, startsOn, setBy });
  await moveStarts(tx, dorm, { before, after }, today);
  return startsOn;
}

/**
 * "Simpan perpindahan": sets how the places of a dorm move, from the
 * first day after `today`, the day on campus, on which they move that
 * way. Until then they move as before, and rooms keep their place. One
 * set earlier that has not started is replaced, and stays on record with
 * who replaced it. Gives back what to say, with the day it starts.
 */
export async function setRolling(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  sent: SentRolling,
  today = campusDay(),
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_cleaning")) return CLEANING_NOT_ALLOWED;
  const dorm = parseDorm(sent.dorm);
  if (!dorm.ok) return dorm;
  const rolling = parseRolling(sent);
  if (!rolling.ok) return rolling;
  const startsOn = await db.transaction((tx) =>
    keepRolling(tx, actor.id, dorm.value, rolling.value, today),
  );
  return { ok: true, value: rollingSaved(startsOn) };
}
