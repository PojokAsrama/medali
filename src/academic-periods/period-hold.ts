import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { academicPeriods } from "@/db/schema";
import type { AcademicPeriod } from "./academic-period";

/** Whether the last day of a period is before a day. */
export function hasEnded(period: { endsOn: string }, day: string): boolean {
  return period.endsOn < day;
}

/**
 * Reads a period and holds it until the transaction ends. Every change of
 * dates, every closing and every upload of historical grades starts here,
 * so two of them for one period never run at the same moment: the second
 * waits and then sees what the first one saved. The hold is the weaker
 * one, which lets other rows still name this period.
 */
export async function lockPeriod(
  tx: Database,
  id: string,
): Promise<AcademicPeriod | null> {
  const [period] = await tx
    .select()
    .from(academicPeriods)
    .where(eq(academicPeriods.id, id))
    .for("no key update");
  return period ?? null;
}
