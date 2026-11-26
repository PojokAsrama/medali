import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { AUDIENCES, type Audience, TWO_DORMS } from "./activity-ids";

/*
 * Who an activity is for. A resident belongs to the dorm they live in, so
 * each Peserta is told as the dorms it covers.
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

/** How many residents each dorm has. */
export type ResidentsByDorm = Record<DormId, number>;

/**
 * How many residents take part in an activity: the Muslim residents of
 * Dana Rakca and Cipta Bakti when the floor commanders fill its
 * attendance, else those of the dorms its Peserta covers.
 */
export function countParticipants(
  residents: ResidentsByDorm,
  commanderParticipants: number,
  activity: { audience: Audience; byFloorCommanders: boolean },
): number {
  if (activity.byFloorCommanders) return commanderParticipants;
  return countAudience(residents, activity.audience);
}

/** How many residents take part. */
export function countAudience(
  residents: ResidentsByDorm,
  audience: Audience,
): number {
  let total = 0;
  for (const dorm of dormsOf(audience)) total += residents[dorm];
  return total;
}
