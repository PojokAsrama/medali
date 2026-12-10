// Sample Tahun akademik of this file: 7700 to 7700.
// Sample NIMs of this file: 9990090000 to 9990090099.
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormViolations, dormViolationTypes } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { NOT_ALLOWED_TO_MANAGE_TYPES } from "./save-violation-type";
import {
  ALREADY_TYPED,
  OWN_VIOLATION_TYPED_BY_OTHERS,
  setViolationType,
  TYPE_NOT_OFFERED,
} from "./set-violation-type";
import {
  addTestViolation,
  addViolationActor,
  addViolationSetting,
  linesOf,
} from "./test-violations";
import { readUntypedViolations } from "./untyped-violations";
import { VIOLATION_NOT_FOUND } from "./violation-messages";

const inTestDatabase = withTestDatabase();

const DAY = "7700-10-12";

function setUp(db: Database) {
  return addViolationSetting(db, 7700, "Prodi Uji Jenis Pelanggaran Lama", [
    "9990090001",
    "9990090002",
    "9990090003",
    "9990090004",
    "9990090005",
  ]);
}

async function typeNamed(db: Database, name: string) {
  const [type] = await db
    .select()
    .from(dormViolationTypes)
    .where(eq(dormViolationTypes.name, name));
  if (!type) throw new Error("The starting list has no such type.");
  return type;
}

async function violationOf(db: Database, id: string) {
  const [violation] = await db
    .select()
    .from(dormViolations)
    .where(eq(dormViolations.id, id));
  if (!violation) throw new Error("The violation is not there.");
  return violation;
}

/** An old violation of the first resident, recorded by BAM, with no type. */
async function oldViolation(db: Database) {
  const setting = await setUp(db);
  const bam = await addViolationActor(db, "BAM Uji Lama", ["bam_bphk"]);
  const studentId = setting.residents[0] ?? "";
  const id = await addTestViolation(db, studentId, bam.id, DAY);
  return { id, studentId, setting };
}

describe("setViolationType", () => {
  it.each(["bam_compliance", "bam_kabid_sisfo"] as RoleId[])(
    "lets %s pick the type of an old violation, which takes its points, with a line in the log",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { id } = await oldViolation(db);
        const actor = await addViolationActor(db, "Pengelola Jenis Uji", [
          role,
        ]);
        const type = await typeNamed(db, "Membawa hewan peliharaan");

        const typed = await setViolationType(db, actor, id, type.id);

        expect(typed).toEqual({
          ok: true,
          value: { typeName: "Membawa hewan peliharaan", points: 15 },
        });
        const after = await violationOf(db, id);
        expect(after.typeId).toBe(type.id);
        expect(after.points).toBe(15);
        expect(after.reason).toBe("Terlambat apel pagi");
        const lines = await linesOf(db, id);
        expect(lines.at(-1)).toMatchObject({
          action: "typed",
          changedBy: actor.id,
          typeId: type.id,
          points: 15,
        });
      });
    },
  );

  it.each([
    "bam_bphk",
    "bam_spiritual",
    "dorm_manager",
    "head_of_unit",
    "student",
  ] as RoleId[])(
    "refuses %s, and the violation stays Belum berjenis",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { id } = await oldViolation(db);
        const actor = await addViolationActor(db, "Bukan Pengelola", [role]);
        const type = await typeNamed(db, "Membawa hewan peliharaan");

        expect(await setViolationType(db, actor, id, type.id)).toEqual(
          NOT_ALLOWED_TO_MANAGE_TYPES,
        );
        expect((await violationOf(db, id)).typeId).toBeNull();
      });
    },
  );

  it("picks a type once: a second pick is refused and changes nothing", async () => {
    await inTestDatabase(async (db) => {
      const { id } = await oldViolation(db);
      const actor = await addViolationActor(db, "KI Uji Lama", [
        "bam_compliance",
      ]);
      const first = await typeNamed(db, "Membawa hewan peliharaan");
      const second = await typeNamed(db, "Terlambat makan komando");

      await setViolationType(db, actor, id, first.id);

      expect(await setViolationType(db, actor, id, second.id)).toEqual(
        ALREADY_TYPED,
      );
      expect((await violationOf(db, id)).points).toBe(15);
      const typedLines = (await linesOf(db, id)).filter(
        (line) => line.action === "typed",
      );
      expect(typedLines).toHaveLength(1);
    });
  });

  it("refuses a type that is off or not there", async () => {
    await inTestDatabase(async (db) => {
      const { id } = await oldViolation(db);
      const actor = await addViolationActor(db, "KI Uji Lama", [
        "bam_compliance",
      ]);
      const type = await typeNamed(db, "Membawa hewan peliharaan");
      await db
        .update(dormViolationTypes)
        .set({ active: false })
        .where(eq(dormViolationTypes.id, type.id));

      expect(await setViolationType(db, actor, id, type.id)).toEqual(
        TYPE_NOT_OFFERED,
      );
      expect(
        await setViolationType(db, actor, id, crypto.randomUUID()),
      ).toEqual(TYPE_NOT_OFFERED);
      expect((await violationOf(db, id)).typeId).toBeNull();
    });
  });

  it("refuses a cancelled violation, a removed one, one not there, and the actor's own", async () => {
    await inTestDatabase(async (db) => {
      const { id, studentId, setting } = await oldViolation(db);
      const type = await typeNamed(db, "Membawa hewan peliharaan");
      const own = await addViolationActor(
        db,
        "KI Uji Penghuni",
        ["bam_compliance", "student"],
        studentId,
      );
      const ki = await addViolationActor(db, "KI Uji Lama", ["bam_compliance"]);
      const bam = await addViolationActor(db, "BAM Uji Batal", ["bam_bphk"]);
      const cancelled = await addTestViolation(
        db,
        setting.residents[1] ?? "",
        bam.id,
        DAY,
        {
          cancelledBy: bam.id,
          cancelledAt: new Date(`${DAY}T20:30:00+07:00`),
        },
      );
      const removed = await addTestViolation(
        db,
        setting.residents[1] ?? "",
        bam.id,
        DAY,
        {
          removedBy: ki.id,
          removedAt: new Date(`${DAY}T22:00:00+07:00`),
          removalReason: "Salah memilih mahasiswa.",
        },
      );

      expect(await setViolationType(db, own, id, type.id)).toEqual(
        OWN_VIOLATION_TYPED_BY_OTHERS,
      );
      expect(await setViolationType(db, ki, cancelled, type.id)).toEqual(
        VIOLATION_NOT_FOUND,
      );
      expect(await setViolationType(db, ki, removed, type.id)).toEqual(
        VIOLATION_NOT_FOUND,
      );
      expect(
        await setViolationType(db, ki, crypto.randomUUID(), type.id),
      ).toEqual(VIOLATION_NOT_FOUND);
    });
  });

  it("leaves Klarifikasi ke BAM and a removed violation out of Pelanggaran belum berjenis, and refuses to type Klarifikasi ke BAM", async () => {
    await inTestDatabase(async (db) => {
      const { id, setting } = await oldViolation(db);
      const ki = await addViolationActor(db, "KI Uji Klarifikasi", [
        "bam_compliance",
      ]);
      const type = await typeNamed(db, "Membawa hewan peliharaan");
      const clarification = await addTestViolation(
        db,
        setting.residents[2] ?? "",
        ki.id,
        DAY,
        {
          punishment: "bam_clarification",
          reason: "Laporan kembali ditolak: Foto buram.",
        },
      );
      await addTestViolation(db, setting.residents[3] ?? "", ki.id, DAY, {
        removedBy: ki.id,
        removedAt: new Date(`${DAY}T22:00:00+07:00`),
        removalReason: "Salah memilih mahasiswa.",
      });

      const untyped = await readUntypedViolations(db, sql`true`, 1);

      expect(untyped.rows.map((row) => row.id)).toEqual([id]);
      expect(await setViolationType(db, ki, clarification, type.id)).toEqual(
        VIOLATION_NOT_FOUND,
      );
      expect((await violationOf(db, clarification)).typeId).toBeNull();
    });
  });
});
