/**
 * Which penetapan: the one of a Tahapan, 1 for Penanaman to 4 for
 * Pematangan, in an academic period, or a regrouping after it.
 */
export interface AssignmentKey {
  stage: number;
  periodId: string;
  /** 0 for the penetapan, and from 1 for each regrouping after it. */
  round: number;
}
