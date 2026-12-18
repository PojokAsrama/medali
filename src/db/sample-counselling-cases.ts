/*
 * Made-up closings of counselling only, for the made-up students.
 */

/** A sample student whose counselling Konselor closed, some days ago. */
export interface SampleClosedCase {
  nim: string;
  daysAgo: number;
}

/**
 * Mega Saragih came to her one session, and her counselling was closed
 * after it. Every other sample student is Open.
 */
export const SAMPLE_CLOSED_CASES: SampleClosedCase[] = [
  { nim: "9900250013", daysAgo: 3 },
];
