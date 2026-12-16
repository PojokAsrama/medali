import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormDay } from "@/dorms/resident-condition";

/**
 * What one opening of Dashboard asrama reads once, for every panel to
 * share. Each read is asked when a panel first needs it, and never again.
 */
export interface DashboardShared {
  /** The day the dorm rule is read on. */
  dormDay: () => Promise<DormDay>;
}

/** A read asked the first time it is needed, whose answer is then kept. */
function once<T>(read: () => Promise<T>): () => Promise<T> {
  let asked: Promise<T> | undefined;
  return () => {
    asked ??= read();
    return asked;
  };
}

/** The reads one opening of Dashboard asrama at a moment shares. */
export function shareDashboardReads(
  db: Database,
  moment: Date,
): DashboardShared {
  return { dormDay: once(() => readDormDay(db, campusDay(moment))) };
}
