import type { SQL } from "drizzle-orm";

/**
 * What the filters of the list read that is looked up before the list:
 * the day, which angkatan is where now, and who the score filters let
 * through.
 */
export interface ListCohorts {
  /**
   * The students the predikat and grade choices let through, or nothing
   * while neither is chosen. Worked out first, because the grade reads
   * its scheme and parts before it can be asked.
   */
  scored?: SQL | undefined;
  /** The campus day the Tahapan filter and each row's semester are read on. */
  day: string;
  /**
   * The angkatan years in a semester that lives in the dorm, for the
   * Asrama filter and tag. None while no academic period runs.
   */
  dorms: number[];
}
