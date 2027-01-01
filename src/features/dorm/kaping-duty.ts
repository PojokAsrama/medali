import { and, eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormCompanions } from "@/db/schema";

/** Whether a student is an active kakak pendamping. */
export async function isActiveKaping(
  db: Database,
  studentId: string | null,
): Promise<boolean> {
  if (studentId === null) return false;
  const [found] = await db
    .select({ studentId: dormCompanions.studentId })
    .from(dormCompanions)
    .where(
      and(
        eq(dormCompanions.studentId, studentId),
        eq(dormCompanions.isActive, true),
      ),
    );
  return found !== undefined;
}
