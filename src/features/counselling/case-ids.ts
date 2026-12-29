/*
 * The fixed facts of a student's counselling status. Read by the screen
 * parts in the browser and by the table definitions, so nothing here may
 * take from the database code.
 */

/** Open and Closed. A student whose counselling was never closed is Open. */
export const CASE_STATUSES = ["open", "closed"] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];
