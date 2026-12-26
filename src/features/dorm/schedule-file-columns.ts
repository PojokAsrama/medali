import { ACTIVITY_CATEGORIES } from "./activity-ids";
import { CATEGORY_WORDS } from "./activity-words";

/*
 * The columns of the schedule file of BAM vercel and its template. Read
 * by the screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** The columns of a schedule file, in the order of the template. */
export const SCHEDULE_FILE_COLUMNS = [
  { title: "kode_kegiatan", others: [] },
  { title: "nama", others: [] },
  { title: "kategori", others: [] },
  { title: "hari", others: [] },
  { title: "mulai", others: [] },
  { title: "selesai", others: [] },
  { title: "lokasi", others: [] },
  { title: "agama", others: [] },
  { title: "berlaku_mulai", others: [] },
  { title: "berlaku_sampai", others: [] },
  { title: "tanpa_kegiatan", others: [] },
] as const satisfies readonly { title: string; others: readonly string[] }[];

export type ScheduleFileColumn =
  (typeof SCHEDULE_FILE_COLUMNS)[number]["title"];

/** The most characters a kode_kegiatan holds. */
export const BAM_CODE_MAX_LENGTH = 50;

export const SCHEDULE_TEMPLATE_FILE_NAME = "templat-jadwal-harian.csv";

const CATEGORY_NAMES = ACTIVITY_CATEGORIES.map(
  (category) => CATEGORY_WORDS[category],
).join(", ");

/** What the columns take. */
export const SCHEDULE_FILE_NOTE = `kode_kegiatan: kode dari BAM, paling banyak ${BAM_CODE_MAX_LENGTH} karakter, tetap sama di setiap berkas. kategori: ${CATEGORY_NAMES}. hari: 0 Minggu sampai 6 Sabtu, pisahkan dengan titik koma, contoh 2;3;4; kosong berarti setiap hari. mulai dan selesai: JJ:MM, contoh 06:30. lokasi, agama, berlaku_sampai dan tanpa_kegiatan boleh kosong; agama kosong berarti Semua agama. berlaku_mulai, berlaku_sampai dan tanpa_kegiatan: YYYY-MM-DD. tanpa_kegiatan berisi semua tanggal tanpa kegiatan mulai hari ini: tanggal yang tidak ada di berkas dihapus dari Medali. Untuk jam lain pada hari tertentu, tambah satu baris dengan kode yang sama, dengan hari, mulai dan selesai sendiri.`;

/** Made-up rows that show how a row, and other hours on a day, are filled. */
const TEMPLATE_EXAMPLES: Record<ScheduleFileColumn, string>[] = [
  {
    kode_kegiatan: "apel_pagi",
    nama: "Apel Pagi",
    kategori: CATEGORY_WORDS.roll_call,
    hari: "1;2;3;4;5",
    mulai: "06:30",
    selesai: "07:15",
    lokasi: "Lapangan Apel",
    agama: "",
    berlaku_mulai: "2026-12-28",
    berlaku_sampai: "",
    tanpa_kegiatan: "2027-01-01",
  },
  {
    kode_kegiatan: "apel_pagi",
    nama: "Apel Pagi",
    kategori: CATEGORY_WORDS.roll_call,
    hari: "6",
    mulai: "07:30",
    selesai: "08:15",
    lokasi: "Lapangan Apel",
    agama: "",
    berlaku_mulai: "2026-12-28",
    berlaku_sampai: "",
    tanpa_kegiatan: "2027-01-01",
  },
];

export function scheduleTemplateCsv(): string {
  const titles = SCHEDULE_FILE_COLUMNS.map((column) => column.title);
  const rows = TEMPLATE_EXAMPLES.map((example) =>
    titles.map((title) => example[title]).join(","),
  );
  return `${[titles.join(","), ...rows].join("\n")}\n`;
}
