import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import { type FoundResidents, findResidents } from "@/dorms/found-residents";
import type { DormDay } from "@/dorms/resident-condition";

/**
 * What one opening of Dashboard asrama reads once, for every panel to
 * share. Each read is asked when a panel first needs it, and never again.
 */
export interface DashboardShared {
  /** The day the dorm rule is read on. */
  dormDay: () => Promise<DormDay>;
  /** The residents of the chosen dorms on that day. */
  residents: () => Promise<FoundResidents>;
}

/** A read asked the first time it is needed, whose answer is then kept. */
export function once<T>(read: () => Promise<T>): () => Promise<T> {
  let asked: Promise<T> | undefined;
  return () => {
    asked ??= read();
    return asked;
  };
}

/** The reads one opening of Dashboard asrama at a moment, on `dorms`, shares. */
export function shareDashboardReads(
  db: Database,
  moment: Date,
  dorms: readonly DormId[],
): DashboardShared {
  const dormDay = once(() => readDormDay(db, campusDay(moment)));
  const residents = once(async () => findResidents(db, dorms, await dormDay()));
  return { dormDay, residents };
}
