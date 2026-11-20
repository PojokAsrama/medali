/*
 * The columns of a file of historical character grades and its template.
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

/** The columns of a historical grade file, in the order of the template. */
export const HISTORICAL_FILE_COLUMNS = [
  { title: "nim", others: [] as string[] },
  { title: "kehadiran", others: [] as string[] },
  { title: "pengasuhan", others: [] as string[] },
  { title: "siku", others: [] as string[] },
  { title: "skpm", others: [] as string[] },
];

/** The most rows one file may hold: every student of one period. */
export const HISTORICAL_MAX_ROWS = 2000;

export const HISTORICAL_TEMPLATE_FILE_NAME = "templat-nilai-historis.csv";

/** What the columns take. */
export const HISTORICAL_FILE_NOTE =
  "Nilai 0–100, paling banyak 1 angka di belakang koma. SIKU bilangan bulat.";

/** A made-up student, with a decimal comma in quotes as a spreadsheet saves it. */
const TEMPLATE_EXAMPLE: readonly string[] = [
  "4121239999",
  '"85,5"',
  "80",
  "70",
  "75",
];

export function historicalTemplateCsv(): string {
  const titles = HISTORICAL_FILE_COLUMNS.map((column) => column.title);
  return `${titles.join(",")}\n${TEMPLATE_EXAMPLE.join(",")}\n`;
}
