import { ID_BAM_MAX_LENGTH } from "./violation-file-columns";

/*
 * The columns of the file of accepted appeals of BAM vercel and its
 * template. Read by the screen parts in the browser, so nothing here may
 * take from the database code.
 */

/**
 * The columns of a file of accepted appeals, in the order of the
 * template. It holds no name, NIM or appeal text, which could hold health
 * data.
 */
export const CLEARING_FILE_COLUMNS = [
  { title: "id_bam", others: [] },
  { title: "diterima_pada", others: [] },
] as const satisfies readonly { title: string; others: readonly string[] }[];

type ClearingFileColumn = (typeof CLEARING_FILE_COLUMNS)[number]["title"];

export const CLEARING_TEMPLATE_FILE_NAME = "templat-advokasi-diterima.csv";

/** What the columns take. */
export const CLEARING_FILE_NOTE = `id_bam: id pelanggaran dari BAM yang sudah diunggah ke Medali, paling banyak ${ID_BAM_MAX_LENGTH} karakter. diterima_pada: YYYY-MM-DD HH:MM waktu kampus saat advokasinya diterima, dari waktu diumumkan sampai sekarang. Baris yang sudah diputihkan dilewati, jadi berkas yang sama boleh diunggah lagi.`;

/** A made-up row that shows how a row is filled. */
const TEMPLATE_EXAMPLE: Record<ClearingFileColumn, string> = {
  id_bam: "L-20261228-0001",
  diterima_pada: "2026-12-29 20:15",
};

export function clearingTemplateCsv(): string {
  const titles = CLEARING_FILE_COLUMNS.map((column) => column.title);
  const example = titles.map((title) => TEMPLATE_EXAMPLE[title]);
  return `${titles.join(",")}\n${example.join(",")}\n`;
}
