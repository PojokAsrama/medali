/** One BAM - Aset & Logistik of a dorm, with the floor of their own room. */
export interface AssetStaff {
  studentId: string;
  name: string;
  floor: number | null;
}

/** The highest floor a room may be on. */
const TOP_FLOOR = 8;

/**
 * Who of a dorm's asset staff a damage is for: on a floor, those whose
 * own room is on it; outside, the one the reporter picked. With none of
 * those, all of them.
 */
export function responsibleStaff(
  damage: { floor: number | null; receiverId: string | null },
  staff: readonly AssetStaff[],
): readonly AssetStaff[] {
  const named = staff.filter((one) =>
    damage.floor === null
      ? one.studentId === damage.receiverId
      : one.floor === damage.floor,
  );
  return named.length > 0 ? named : staff;
}

/** The floors whose damage one of the asset staff is responsible for. */
export function floorsOf(
  studentId: string,
  staff: readonly AssetStaff[],
): number[] {
  const floors: number[] = [];
  for (let floor = 1; floor <= TOP_FLOOR; floor += 1) {
    const named = responsibleStaff({ floor, receiverId: null }, staff);
    if (named.some((one) => one.studentId === studentId)) floors.push(floor);
  }
  return floors;
}
