import { and, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormActivityVersions, students } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import { COMMANDER_DORMS } from "@/dorms/floor-commanders";
import { audiencesCovering, type Resident } from "./activity-audience";

/**
 * What decides which activities a student who lives in a dorm takes
 * part in: that dorm, their Agama and their study program.
 */
export async function readResident(
  db: Database,
  studentId: string,
  dorm: DormId,
): Promise<Resident> {
  const [student] = await db
    .select({
      religion: students.religion,
      studyProgramId: students.studyProgramId,
    })
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1);
  if (!student) throw new Error("The resident is not there.");
  return { dorm, ...student };
}

/**
 * The activity versions a resident takes part in, by the rule of
 * `takesPart`: one whose Peserta covers their dorm, or, for one whose
 * attendance the floor commanders fill, Dana Rakca and Cipta Bakti
 * whatever its Peserta says; and whose Agama peserta and Prodi peserta
 * are all or hold theirs.
 */
export function takenPartIn(resident: Resident): SQL | undefined {
  const version = dormActivityVersions;
  const inCommanderDorm = COMMANDER_DORMS.some((one) => one === resident.dorm);
  const ofDorm = or(
    and(
      eq(version.byFloorCommanders, false),
      inArray(version.audience, audiencesCovering(resident.dorm)),
    ),
    inCommanderDorm ? eq(version.byFloorCommanders, true) : undefined,
  );
  const allReligions = sql`cardinality(${version.religions}) = 0`;
  const ofReligion =
    resident.religion === null
      ? allReligions
      : or(
          allReligions,
          sql`${resident.religion}::religion = any(${version.religions})`,
        );
  const ofProgram = or(
    sql`cardinality(${version.studyProgramIds}) = 0`,
    sql`${resident.studyProgramId}::integer = any(${version.studyProgramIds})`,
  );
  return and(ofDorm, ofReligion, ofProgram);
}
