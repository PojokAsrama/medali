import { and, asc, eq } from "drizzle-orm";
import { COMMANDER_DORMS, type CommanderDorm } from "@/dorms/floor-commanders";
import { rolesOf, saveBamRoles } from "@/features/accounts/save-bam-roles";
import type { Database } from "./connect";
import { SAMPLE_KORDUM_ROOM } from "./sample-dorms";
import { accounts, dormRoomPlaces, dormRooms, students } from "./schema";

/** The account of the first resident, by NIM, of the Kordum room of a dorm. */
async function kordumAccountOf(
  db: Database,
  dorm: CommanderDorm,
): Promise<string> {
  const [first] = await db
    .select({ id: accounts.id })
    .from(dormRoomPlaces)
    .innerJoin(dormRooms, eq(dormRooms.id, dormRoomPlaces.roomId))
    .innerJoin(students, eq(students.id, dormRoomPlaces.studentId))
    .innerJoin(accounts, eq(accounts.studentId, students.id))
    .where(
      and(eq(dormRooms.dorm, dorm), eq(dormRooms.number, SAMPLE_KORDUM_ROOM)),
    )
    .orderBy(asc(students.nim))
    .limit(1);
  if (!first) throw new Error(`No sample resident can be Kordum of ${dorm}.`);
  return first.id;
}

/**
 * Gives BAM - Kordum, beside the student role, to one resident of each
 * dorm with floor commanders, logged as given by `by`. Runs after the
 * residents are placed in their rooms.
 */
export async function addSampleKordums(
  db: Database,
  by: string,
): Promise<void> {
  for (const dorm of COMMANDER_DORMS) {
    const accountId = await kordumAccountOf(db, dorm);
    const before = await rolesOf(db, accountId);
    await saveBamRoles(db, accountId, before, ["bam_kordum"], by);
  }
}
