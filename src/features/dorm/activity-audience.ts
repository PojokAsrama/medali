import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { COMMANDER_DORMS } from "@/dorms/floor-commanders";
import type { Religion } from "@/religions";
import {
  AUDIENCES,
  type Audience,
  type Reach,
  TWO_DORMS,
} from "./activity-ids";

/*
 * Who an activity is for. A resident belongs to the dorm they live in, so
 * each Peserta is told as the dorms it covers. Read in the browser too,
 * so nothing here may take from the database code.
 */

const MEN_DORMS: readonly DormId[] = ["wismantara_putra", "dana_rakca"];
const WOMEN_DORMS: readonly DormId[] = ["wismantara_putri", "cipta_bakti"];
const BOTH_DORMS: readonly DormId[] = ["dana_rakca", "cipta_bakti"];

/** The dorms whose residents take part. */
export function dormsOf(audience: Audience): readonly DormId[] {
  if (audience === "all") return DORM_IDS;
  if (audience === "men") return MEN_DORMS;
  if (audience === "women") return WOMEN_DORMS;
  if (audience === TWO_DORMS) return BOTH_DORMS;
  return [audience];
}

/** Whether the residents of a dorm take part. */
export function covers(audience: Audience, dorm: DormId): boolean {
  return dormsOf(audience).includes(dorm);
}

/** Every Peserta that the residents of a dorm are part of. */
export function audiencesCovering(dorm: DormId): Audience[] {
  return AUDIENCES.filter((audience) => covers(audience, dorm));
}

/**
 * The dorms whose residents an activity is for: Dana Rakca and Cipta
 * Bakti when the floor commanders fill its attendance, whatever its
 * Peserta says, else those its Peserta covers.
 */
export function dormsReached(
  reach: Pick<Reach, "audience" | "byFloorCommanders">,
): readonly DormId[] {
  if (reach.byFloorCommanders) return COMMANDER_DORMS;
  return dormsOf(reach.audience);
}

/** Whether an activity is for the residents of any of the dorms. */
export function reachesAny(
  reach: Pick<Reach, "audience" | "byFloorCommanders">,
  dorms: readonly DormId[],
): boolean {
  return dormsReached(reach).some((dorm) => dorms.includes(dorm));
}

/** What decides whether a resident takes part in an activity. */
export interface Resident {
  dorm: DormId;
  /** Empty for a student whose Agama is not recorded. */
  religion: Religion | null;
  studyProgramId: number;
}

/**
 * Whether a resident takes part in an activity: they live in a dorm it
 * is for, and its Agama peserta and Prodi peserta are all or hold
 * theirs. One whose religion is not recorded takes part only in an
 * activity for Semua agama.
 */
export function takesPart(reach: Reach, resident: Resident): boolean {
  if (!dormsReached(reach).includes(resident.dorm)) return false;
  const { religions, studyProgramIds } = reach;
  const isOfReligion =
    religions.length === 0 ||
    (resident.religion !== null && religions.includes(resident.religion));
  if (!isOfReligion) return false;
  return (
    studyProgramIds.length === 0 ||
    studyProgramIds.includes(resident.studyProgramId)
  );
}

/** How many residents there are of one dorm, religion and study program. */
export interface ResidentGroup extends Resident {
  residents: number;
}

/** How many residents of the groups take part in an activity. */
export function countParticipants(
  groups: readonly ResidentGroup[],
  reach: Reach,
): number {
  let total = 0;
  for (const group of groups) {
    if (takesPart(reach, group)) total += group.residents;
  }
  return total;
}

/** How many residents each dorm has. */
export type ResidentsByDorm = Record<DormId, number>;

/** How many residents each dorm has, of the groups. */
export function residentsByDormOf(
  groups: readonly ResidentGroup[],
): ResidentsByDorm {
  const residents: ResidentsByDorm = {
    wismantara_putra: 0,
    wismantara_putri: 0,
    dana_rakca: 0,
    cipta_bakti: 0,
  };
  for (const group of groups) residents[group.dorm] += group.residents;
  return residents;
}
