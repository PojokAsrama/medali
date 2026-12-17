import { and, asc, desc, gt, inArray, lte } from "drizzle-orm";
import { daysAfter } from "@/academic-periods/days-after";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormCleaningProofHours } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import type { Parsed } from "@/parsed";
import { PROOF_HOURS_NOT_ALLOWED, proofHoursSaved } from "./cleaning-messages";
import { parseDorm } from "./cleaning-place-input";
import {
  DEFAULT_PROOF_HOURS,
  type ProofHours,
  parseProofHours,
  type SentProofHours,
  toMinute,
} from "./cleaning-proof-hours";

/** Hours that start on a day: what "Jam kirim bukti" lists as upcoming. */
export interface DatedProofHours extends ProofHours {
  startsOn: string;
}

/** "Jam kirim bukti" of one dorm: the hours of today and those set to come. */
export interface DormProofHours {
  dorm: DormId;
  current: ProofHours;
  upcoming: DatedProofHours[];
}

const HOURS = {
  dorm: dormCleaningProofHours.dorm,
  startsOn: dormCleaningProofHours.startsOn,
  opensAt: dormCleaningProofHours.opensAt,
  onTimeUntil: dormCleaningProofHours.onTimeUntil,
  closesAt: dormCleaningProofHours.closesAt,
};

/** The hours of a row, to the minute as the rules compare them. */
function hoursOf(row: ProofHours): ProofHours {
  return {
    opensAt: toMinute(row.opensAt),
    onTimeUntil: toMinute(row.onTimeUntil),
    closesAt: toMinute(row.closesAt),
  };
}

/**
 * The hours of each of the dorms on `day`: those of the row that starts
 * latest on or before it, else 05.00, 06.00 and 09.00. One read.
 */
export async function readProofHoursOn(
  db: Database,
  dorms: readonly DormId[],
  day: string,
): Promise<Map<DormId, ProofHours>> {
  const hours = new Map<DormId, ProofHours>(
    dorms.map((dorm) => [dorm, DEFAULT_PROOF_HOURS]),
  );
  if (dorms.length === 0) return hours;
  const rows = await db
    .selectDistinctOn([dormCleaningProofHours.dorm], HOURS)
    .from(dormCleaningProofHours)
    .where(
      and(
        inArray(dormCleaningProofHours.dorm, [...dorms]),
        lte(dormCleaningProofHours.startsOn, day),
      ),
    )
    .orderBy(
      asc(dormCleaningProofHours.dorm),
      desc(dormCleaningProofHours.startsOn),
    );
  for (const row of rows) hours.set(row.dorm, hoursOf(row));
  return hours;
}

/** The hours of one dorm on `day`. */
export async function readProofHours(
  db: Database,
  dorm: DormId,
  day: string,
): Promise<ProofHours> {
  const hours = await readProofHoursOn(db, [dorm], day);
  return hours.get(dorm) ?? DEFAULT_PROOF_HOURS;
}

/**
 * "Jam kirim bukti" of each of the dorms: the hours of `today`, the day
 * on campus, and the hours set to start after it, the soonest first.
 */
export async function readDormProofHours(
  db: Database,
  dorms: readonly DormId[],
  today: string,
): Promise<DormProofHours[]> {
  if (dorms.length === 0) return [];
  const [current, later] = await Promise.all([
    readProofHoursOn(db, dorms, today),
    db
      .select(HOURS)
      .from(dormCleaningProofHours)
      .where(
        and(
          inArray(dormCleaningProofHours.dorm, [...dorms]),
          gt(dormCleaningProofHours.startsOn, today),
        ),
      )
      .orderBy(asc(dormCleaningProofHours.startsOn)),
  ]);
  return dorms.map((dorm) => ({
    dorm,
    current: current.get(dorm) ?? DEFAULT_PROOF_HOURS,
    upcoming: later
      .filter((row) => row.dorm === dorm)
      .map((row) => ({ startsOn: row.startsOn, ...hoursOf(row) })),
  }));
}

/** What "Simpan jam" sends for one dorm, not trusted. */
export interface SentDormProofHours extends SentProofHours {
  dorm: string;
}

/**
 * "Simpan jam" of "Jam kirim bukti": sets the hours of a dorm from the day
 * after `today`, the day on campus, so the duties of today keep the hours
 * they started with. Saved again before that day, it replaces what was
 * set for it. Only BAM - BPHK and BAM - Kabid Sisfo may. Gives back what
 * to say, with the day it starts.
 */
export async function setProofHours(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  sent: SentDormProofHours,
  today: string,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_cleaning_proof_hours")) {
    return PROOF_HOURS_NOT_ALLOWED;
  }
  const dorm = parseDorm(sent.dorm);
  if (!dorm.ok) return dorm;
  const hours = parseProofHours(sent);
  if (!hours.ok) return hours;
  const startsOn = daysAfter(today, 1);
  const row = {
    dorm: dorm.value,
    startsOn,
    ...hours.value,
    setBy: actor.id,
    setAt: new Date(),
  };
  await db
    .insert(dormCleaningProofHours)
    .values(row)
    .onConflictDoUpdate({
      target: [dormCleaningProofHours.dorm, dormCleaningProofHours.startsOn],
      set: {
        opensAt: row.opensAt,
        onTimeUntil: row.onTimeUntil,
        closesAt: row.closesAt,
        setBy: row.setBy,
        setAt: row.setAt,
      },
    });
  return { ok: true, value: proofHoursSaved(startsOn) };
}
