ALTER TABLE "dorm_violation_types" ADD COLUMN "code" text;--> statement-breakpoint
-- Added by hand. Each type of the starting list takes the code BAM vercel
-- gives it, found by its exact name. The list is no sample data, so every
-- database gets it, the campus server included.
UPDATE "dorm_violation_types" AS "t" SET "code" = "c"."code"
FROM (VALUES
  ('t_makan', 'Terlambat makan komando'),
  ('t_bersih', 'Terlambat kegiatan pembersihan'),
  ('t_upk', 'Terlambat kegiatan wajib UPK (bintal, likici, mentoring, oraum, dll)'),
  ('t_apel', 'Terlambat apel dan/atau pengecekan'),
  ('t_ibadah', 'Terlambat ibadah komando'),
  ('i_telat', 'Terlambat kembali dari izin (ITMK)'),
  ('r_makan', 'Tidak mengikuti makan komando'),
  ('r_atribut', 'Tidak mengenakan atribut lengkap saat kegiatan'),
  ('r_upk', 'Tidak mengikuti kegiatan wajib UPK (bintal, likici, mentoring, oraum, dll)'),
  ('r_apel', 'Tidak mengikuti apel dan/atau pengecekan'),
  ('r_kamar', 'Berada di dalam kamar saat jam produktif'),
  ('r_jemur', 'Menjemur pakaian tidak sesuai tempat'),
  ('r_alaskaki', 'Menggunakan alas kaki tidak sesuai peraturan'),
  ('r_ktm', 'Tidak menggunakan KTM di lingkungan kampus yang bersifat rutin'),
  ('r_rapi', 'Tidak menjaga kerapian kamar & isinya'),
  ('r_lampu', 'Tidak menaati jadwal penggunaan lampu kamar'),
  ('r_luar', 'Berada di luar asrama di atas jam yang telah ditentukan'),
  ('r_pakaian', 'Memakai pakaian tidak sesuai ketentuan (ketat, tembus pandang, singlet, celana pendek, dll)'),
  ('r_bersih', 'Tidak mengikuti kegiatan pembersihan atau tidak memenuhi kriteria'),
  ('r_ibadah', 'Tidak mengikuti kegiatan ibadah komando'),
  ('r_tinggal', 'Meninggalkan kegiatan tanpa izin'),
  ('r_pindah', 'Berpindah kamar tanpa izin'),
  ('r_paket', 'Membawa makanan atau paket dari luar tanpa izin UPK (GoFood, jastip, dll)'),
  ('r_terlarang', 'Membawa barang terlarang (rokok, catokan, hair dryer, senjata tajam)'),
  ('r_makankamar', 'Mengonsumsi makanan berat di kamar'),
  ('r_styrofoam', 'Membawa makanan berbungkus styrofoam'),
  ('r_ponsel', 'Menggunakan ponsel saat seminar atau saat narasumber menyampaikan materi'),
  ('s_tamu', 'Menerima tamu ke lingkungan PKN STAN tanpa izin UPK'),
  ('s_orang', 'Membawa orang lain selain penghuni asrama ke kamar'),
  ('s_wewenang', 'Menyalahgunakan wewenang sebagai pengurus BAM'),
  ('s_kendaraan', 'Membawa kendaraan tanpa izin'),
  ('s_hewan', 'Membawa hewan peliharaan'),
  ('s_izin', 'Izin tidak sesuai prosedur'),
  ('i_stamp', 'Tidak mengumpulkan timestamp izin (ITMK)'),
  ('b_kabur', 'Meninggalkan asrama dan/atau lingkungan PKN STAN tanpa izin UPK'),
  ('b_manipulasi', 'Manipulasi bukti, dokumen, atau sejenisnya')
) AS "c" ("code", "name")
WHERE "t"."name" = "c"."name";--> statement-breakpoint
-- Added by hand. A type renamed or added by hand since the starting list
-- has no BAM code to take; it gets one made from its id, which BAM - KI
-- may change in "Jenis pelanggaran".
UPDATE "dorm_violation_types"
SET "code" = 'x' || left(replace("id"::text, '-', ''), 12)
WHERE "code" IS NULL;--> statement-breakpoint
ALTER TABLE "dorm_violation_types" ALTER COLUMN "code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_violation_types" ADD CONSTRAINT "dorm_violation_types_code_unique" UNIQUE("code");--> statement-breakpoint
ALTER TABLE "dorm_violation_types" ADD CONSTRAINT "dorm_violation_types_code_shape" CHECK ("dorm_violation_types"."code" ~ '^[a-z0-9_]{2,32}$');--> statement-breakpoint
-- Added by hand. The two types of BAM vercel for izin khusus (IK), after
-- the others of their level. A name already in the list keeps its row.
INSERT INTO "dorm_violation_types" ("code", "name", "level", "points", "follow_up") VALUES
  ('ik_telat', 'Terlambat kembali dari izin khusus (IK)', 'late', 1, 'binsik'),
  ('ik_stamp', 'Tidak mengumpulkan timestamp izin khusus (IK)', 'medium', 15, 'tks')
ON CONFLICT ("name") DO NOTHING;
