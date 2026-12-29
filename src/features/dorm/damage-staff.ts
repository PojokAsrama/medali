import { and, asc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { accountRoles, accounts, students } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import { readOwnRoom } from "@/dorms/student-room";
import type { AssetStaff } from "./damage-responsible";
import { readStudentDorm } from "./student-dorm";

/** The BAM - Aset & Logistik who live in a dorm on `day`, by name. */
export async function readAssetStaff(
  db: Database,
  dorm: DormId,
  day: string,
): Promise<AssetStaff[]> {
  const holders = await db
    .select({ studentId: students.id, name: students.name })
    .from(accountRoles)
    .innerJoin(accounts, eq(accounts.id, accountRoles.accountId))
    .innerJoin(students, eq(students.id, accounts.studentId))
    .where(and(eq(accountRoles.role, "bam_asset"), isNull(accounts.deletedAt)))
    .orderBy(asc(students.name));
  const staff: AssetStaff[] = [];
  for (const holder of holders) {
    if ((await readStudentDorm(db, holder.studentId, day)) !== dorm) continue;
    const room = await readOwnRoom(db, holder.studentId, dorm);
    staff.push({ ...holder, floor: room?.floor ?? null });
  }
  return staff;
}
