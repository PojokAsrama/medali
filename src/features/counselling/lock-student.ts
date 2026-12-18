import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";

/**
 * Locks the student, so of two registrations, or two calls, at the same
 * moment the second waits until the first is kept and then finds it.
 */
export async function lockStudent(
  tx: Database,
  studentId: string,
): Promise<boolean> {
  const [found] = await tx
    .select({ id: students.id })
    .from(students)
    .where(eq(students.id, studentId))
    .for("no key update");
  return found !== undefined;
}
