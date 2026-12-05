import type { students } from "@/db/schema";
import type { DormId } from "./dorms";

/** What the rule needs to know of a student. */
export type ResidentFacts = Pick<
  typeof students.$inferSelect,
  "status" | "entryPath" | "sex" | "isInternational" | "isSeedling"
>;

/**
 * Where Pengelola Asrama decided by hand that a student lives: in `dorm`,
 * or in none ("Non asrama") when it is null.
 */
export interface ChosenDorm {
  dorm: DormId | null;
}

/** Penanaman, the Tahapan a Reguler student spends in the dorm. */
export const DORM_STAGE = 1;

/**
 * Whether a Tahapan is the one a Reguler student spends in the dorm. None
 * is while no academic period runs, when the Tahapan is given as null.
 */
export function isDormStage(stage: number | null): boolean {
  return stage === DORM_STAGE;
}

/**
 * The dorm a student lives in, or null for a student who does not live in
 * one. Only an active student is a resident: an active kakak pendamping
 * in the dorm they serve, and no other; else where a choice made by hand
 * puts them; else Reguler in Tahapan Penanaman, Internasional and
 * Pembibitan too, in Dana Rakca or Cipta Bakti; else Internasional and
 * Pembibitan in any other Tahapan in Wismantara. `stage` is the student's
 * own Tahapan, null while no academic period runs. `companionDorm` is the dorm of their kakak pendamping duty
 * while it is Aktif, and null otherwise. `chosen` is the choice made by
 * hand, null without one.
 */
export function dormOf(
  student: ResidentFacts,
  stage: number | null,
  companionDorm: DormId | null,
  chosen: ChosenDorm | null,
): DormId | null {
  if (student.status !== "active") return null;
  if (companionDorm !== null) return companionDorm;
  if (chosen !== null) return chosen.dorm;
  const isMan = student.sex === "male";
  if (student.entryPath === "regular" && isDormStage(stage)) {
    return isMan ? "dana_rakca" : "cipta_bakti";
  }
  if (student.isInternational || student.isSeedling) {
    return isMan ? "wismantara_putra" : "wismantara_putri";
  }
  return null;
}
