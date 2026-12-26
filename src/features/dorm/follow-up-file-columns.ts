import { ID_BAM_MAX_LENGTH } from "./violation-file-columns";

/*
 * The columns of the weekly follow-up file of BAM vercel and its
 * template. Read by the screen parts in the browser, so nothing here may
 * take from the database code.
 */

/** The columns of a follow-up file, in the order of the template. */
export const FOLLOW_UP_FILE_COLUMNS = [
  { title: "id_bam", others: [] },
  { title: "nim", others: [] },
  { title: "tindak_lanjut", others: [] },
  { title: "tanggal_laksana", others: [] },
  { title: "status", others: [] },
] as const satisfies readonly { title: string; others: readonly string[] }[];

type FollowUpFileColumn = (typeof FOLLOW_UP_FILE_COLUMNS)[number]["title"];

/** The one status the file holds: the follow-up was not carried out. */
export const NOT_CARRIED_OUT = "belum";

export const FOLLOW_UP_TEMPLATE_FILE_NAME =
  "templat-tindak-lanjut-mingguan.csv";

/** What the columns take. */
export const FOLLOW_UP_FILE_NOTE = `id_bam: id pelanggaran dari BAM yang sudah diunggah ke Medali, paling banyak ${ID_BAM_MAX_LENGTH} karakter. nim: NIM mahasiswa pelanggaran itu. tindak_lanjut: Binsik atau TKS, sama dengan catatan pelanggarannya. tanggal_laksana: YYYY-MM-DD, dari tanggal pelanggaran sampai hari ini. status: ${NOT_CARRIED_OUT}. Poin dan SP tidak berubah.`;

/** A made-up row that shows how a row is filled. */
const TEMPLATE_EXAMPLE: Record<FollowUpFileColumn, string> = {
  id_bam: "L-20261228-0001",
  nim: "4121239999",
  tindak_lanjut: "TKS",
  tanggal_laksana: "2027-01-02",
  status: NOT_CARRIED_OUT,
};

export function followUpTemplateCsv(): string {
  const titles = FOLLOW_UP_FILE_COLUMNS.map((column) => column.title);
  const example = titles.map((title) => TEMPLATE_EXAMPLE[title]);
  return `${titles.join(",")}\n${example.join(",")}\n`;
}
