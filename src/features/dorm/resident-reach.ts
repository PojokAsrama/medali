import { and, eq, inArray, or, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormActivityVersions, students } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import { COMMANDER_DORMS } from "@/dorms/floor-commanders";
import { audiencesCovering } from "./activity-audience";

/** Whether a student's Agama is Islam. */
export async function readIsMuslim(
  db: Database,
  studentId: string,
): Promise<boolean> {
  const [student] = await db
    .select({ religion: students.religion })
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1);
  return student?.religion === "islam";
}

/**
 * The activity versions a resident of a dorm takes part in: those whose
 * Peserta covers the dorm, but for an activity whose attendance the floor
 * commanders fill, which is for the Muslim residents of Dana Rakca and
 * Cipta Bakti only, whatever its Peserta says.
 */
export function takenPartIn(dorm: DormId, isMuslim: boolean): SQL | undefined {
  const usual = and(
    eq(dormActivityVersions.byFloorCommanders, false),
    inArray(dormActivityVersions.audience, audiencesCovering(dorm)),
  );
  const inCommanderDorm = COMMANDER_DORMS.some((one) => one === dorm);
  if (!isMuslim || !inCommanderDorm) return usual;
  return or(usual, eq(dormActivityVersions.byFloorCommanders, true));
}
