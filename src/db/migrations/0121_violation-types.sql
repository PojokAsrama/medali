CREATE TYPE "public"."dorm_violation_follow_up" AS ENUM('binsik', 'tks', 'upk');--> statement-breakpoint
CREATE TYPE "public"."dorm_violation_level" AS ENUM('late', 'light', 'medium', 'heavy');--> statement-breakpoint
CREATE TYPE "public"."dorm_violation_type_change_action" AS ENUM('added', 'changed', 'switched_off', 'switched_on');--> statement-breakpoint
ALTER TYPE "public"."dorm_violation_change_action" ADD VALUE 'typed';--> statement-breakpoint
CREATE TABLE "dorm_violation_type_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type_id" uuid NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"action" "dorm_violation_type_change_action" NOT NULL,
	"before" jsonb,
	"after" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dorm_violation_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"level" "dorm_violation_level" NOT NULL,
	"points" integer NOT NULL,
	"follow_up" "dorm_violation_follow_up" NOT NULL,
	"position" integer GENERATED ALWAYS AS IDENTITY (sequence name "dorm_violation_types_position_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"active" boolean DEFAULT true NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dorm_violation_types_name_unique" UNIQUE("name"),
	CONSTRAINT "dorm_violation_types_name_length" CHECK (char_length("dorm_violation_types"."name") between 3 and 200),
	CONSTRAINT "dorm_violation_types_points_in_range" CHECK ("dorm_violation_types"."points" between 1 and 1000)
);
--> statement-breakpoint
ALTER TABLE "dorm_violation_changes" ADD COLUMN "type_id" uuid;--> statement-breakpoint
ALTER TABLE "dorm_violation_changes" ADD COLUMN "points" integer;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD COLUMN "type_id" uuid;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD COLUMN "points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "dorm_violation_type_changes" ADD CONSTRAINT "dorm_violation_type_changes_type_id_dorm_violation_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."dorm_violation_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_violation_type_changes" ADD CONSTRAINT "dorm_violation_type_changes_changed_by_accounts_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dorm_violation_type_changes_type" ON "dorm_violation_type_changes" USING btree ("type_id");--> statement-breakpoint
ALTER TABLE "dorm_violation_changes" ADD CONSTRAINT "dorm_violation_changes_type_id_dorm_violation_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."dorm_violation_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_type_id_dorm_violation_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."dorm_violation_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dorm_violation_changes" ADD CONSTRAINT "dorm_violation_changes_type_only_when_typed" CHECK (("dorm_violation_changes"."action"::text = 'typed') = ("dorm_violation_changes"."type_id" is not null) and ("dorm_violation_changes"."type_id" is null) = ("dorm_violation_changes"."points" is null));--> statement-breakpoint
ALTER TABLE "dorm_violations" ADD CONSTRAINT "dorm_violations_points_of_type" CHECK (("dorm_violations"."type_id" is null and "dorm_violations"."points" = 0) or ("dorm_violations"."type_id" is not null and "dorm_violations"."points" between 1 and 1000));--> statement-breakpoint
CREATE FUNCTION refuse_dorm_violation_type_change_edit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The log of violation types cannot be changed or deleted.';
END;
$$;--> statement-breakpoint
CREATE TRIGGER dorm_violation_type_changes_cannot_change
BEFORE UPDATE OR DELETE ON dorm_violation_type_changes
FOR EACH ROW EXECUTE FUNCTION refuse_dorm_violation_type_change_edit();--> statement-breakpoint
CREATE TRIGGER dorm_violation_type_changes_cannot_be_emptied
BEFORE TRUNCATE ON dorm_violation_type_changes
FOR EACH STATEMENT EXECUTE FUNCTION refuse_dorm_violation_type_change_edit();--> statement-breakpoint
-- The starting list of "Jenis pelanggaran" is the BAM list, which may be
-- public. It is no sample data, so every database gets it, the campus
-- server included, in this order. The four Sedang types the BAM list
-- gives no points start at 15, like the other Sedang types.
INSERT INTO dorm_violation_types (name, level, points, follow_up) VALUES
  ('Terlambat makan komando', 'late', 1, 'binsik'),
  ('Terlambat kegiatan pembersihan', 'late', 1, 'binsik'),
  ('Terlambat kegiatan wajib UPK (bintal, likici, mentoring, oraum, dll)', 'late', 1, 'binsik'),
  ('Terlambat apel dan/atau pengecekan', 'late', 1, 'binsik'),
  ('Terlambat ibadah komando', 'late', 1, 'binsik'),
  ('Terlambat kembali dari izin (ITMK)', 'late', 1, 'binsik'),
  ('Tidak mengikuti makan komando', 'light', 5, 'tks'),
  ('Tidak mengenakan atribut lengkap saat kegiatan', 'light', 2, 'binsik'),
  ('Tidak mengikuti kegiatan wajib UPK (bintal, likici, mentoring, oraum, dll)', 'light', 5, 'tks'),
  ('Tidak mengikuti apel dan/atau pengecekan', 'light', 5, 'tks'),
  ('Berada di dalam kamar saat jam produktif', 'light', 10, 'tks'),
  ('Menjemur pakaian tidak sesuai tempat', 'light', 2, 'binsik'),
  ('Menggunakan alas kaki tidak sesuai peraturan', 'light', 2, 'binsik'),
  ('Tidak menggunakan KTM di lingkungan kampus yang bersifat rutin', 'light', 2, 'binsik'),
  ('Tidak menjaga kerapian kamar & isinya', 'light', 2, 'binsik'),
  ('Tidak menaati jadwal penggunaan lampu kamar', 'light', 2, 'binsik'),
  ('Berada di luar asrama di atas jam yang telah ditentukan', 'light', 15, 'tks'),
  ('Memakai pakaian tidak sesuai ketentuan (ketat, tembus pandang, singlet, celana pendek, dll)', 'light', 2, 'binsik'),
  ('Tidak mengikuti kegiatan pembersihan atau tidak memenuhi kriteria', 'light', 5, 'tks'),
  ('Tidak mengikuti kegiatan ibadah komando', 'light', 5, 'tks'),
  ('Meninggalkan kegiatan tanpa izin', 'light', 5, 'tks'),
  ('Berpindah kamar tanpa izin', 'light', 2, 'tks'),
  ('Membawa makanan atau paket dari luar tanpa izin UPK (GoFood, jastip, dll)', 'light', 10, 'tks'),
  ('Membawa barang terlarang (rokok, catokan, hair dryer, senjata tajam)', 'light', 30, 'upk'),
  ('Mengonsumsi makanan berat di kamar', 'light', 2, 'tks'),
  ('Membawa makanan berbungkus styrofoam', 'light', 2, 'tks'),
  ('Menggunakan ponsel saat seminar atau saat narasumber menyampaikan materi', 'light', 2, 'binsik'),
  ('Menerima tamu ke lingkungan PKN STAN tanpa izin UPK', 'medium', 15, 'upk'),
  ('Membawa orang lain selain penghuni asrama ke kamar', 'medium', 15, 'upk'),
  ('Menyalahgunakan wewenang sebagai pengurus BAM', 'medium', 45, 'upk'),
  ('Membawa kendaraan tanpa izin', 'medium', 15, 'upk'),
  ('Membawa hewan peliharaan', 'medium', 15, 'tks'),
  ('Izin tidak sesuai prosedur', 'medium', 15, 'tks'),
  ('Tidak mengumpulkan timestamp izin (ITMK)', 'medium', 15, 'tks'),
  ('Meninggalkan asrama dan/atau lingkungan PKN STAN tanpa izin UPK', 'heavy', 90, 'upk'),
  ('Manipulasi bukti, dokumen, atau sejenisnya', 'heavy', 60, 'tks');
