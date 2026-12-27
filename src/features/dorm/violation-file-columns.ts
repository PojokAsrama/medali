import { TYPE_POINTS_MAX, TYPE_POINTS_MIN } from "./violation-type-ids";

/*
 * The columns of a violation file of BAM vercel and its template. Read
 * by the screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** The columns of a violation file, in the order of the template. */
export const VIOLATION_FILE_COLUMNS = [
  { title: "id_bam", others: [] },
  { title: "nim", others: [] },
  { title: "kode_jenis", others: [] },
  { title: "tanggal", others: [] },
  { title: "diumumkan", others: [] },
  { title: "poin", others: [] },
  { title: "tindak_lanjut", others: [] },
] as const satisfies readonly { title: string; others: readonly string[] }[];

export type ViolationFileColumn =
  (typeof VIOLATION_FILE_COLUMNS)[number]["title"];

/** The most characters of BAM's own id of a violation. */
export const ID_BAM_MAX_LENGTH = 64;

export const VIOLATION_TEMPLATE_FILE_NAME = "templat-pelanggaran-asrama.csv";

/** What the columns take. */
export const VIOLATION_FILE_NOTE = `id_bam: id pelanggaran dari BAM, unik, paling banyak ${ID_BAM_MAX_LENGTH} karakter. kode_jenis: Kode pada Jenis pelanggaran. tanggal: YYYY-MM-DD, paling lambat hari ini. diumumkan: YYYY-MM-DD HH:MM waktu kampus, tidak sebelum tanggal dan paling lambat 7 hari setelah hari ini. poin: bilangan bulat dari ${TYPE_POINTS_MIN} sampai ${TYPE_POINTS_MAX.toLocaleString("id-ID")}. tindak_lanjut: Binsik, TKS, atau UPK. Poin dan tindak lanjut dicatat persis seperti di berkas. Advokasinya lewat BAM, jadi poinnya baru dihitung mulai lusa pukul 00:00 setelah diumumkan.`;

/** A made-up violation that shows how a row is filled. */
const TEMPLATE_EXAMPLE: Record<ViolationFileColumn, string> = {
  id_bam: "L-20261228-0001",
  nim: "4121239999",
  kode_jenis: "r_apel",
  tanggal: "2026-12-28",
  diumumkan: "2026-12-28 19:30",
  poin: "5",
  tindak_lanjut: "TKS",
};

export function violationTemplateCsv(): string {
  const titles = VIOLATION_FILE_COLUMNS.map((column) => column.title);
  const example = titles.map((title) => TEMPLATE_EXAMPLE[title]);
  return `${titles.join(",")}\n${example.join(",")}\n`;
}
