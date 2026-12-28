/**
 * The religions a student's Agama is kept as, in the order the forms
 * offer them. Read by the screen parts in the browser too, so nothing
 * here may take from the database code.
 */
export const RELIGIONS = [
  "islam",
  "protestant",
  "catholic",
  "hindu",
  "buddhist",
  "confucian",
] as const;

export type Religion = (typeof RELIGIONS)[number];
