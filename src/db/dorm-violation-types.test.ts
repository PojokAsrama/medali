import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "./connect";
import {
  accounts,
  dormViolationTypeChanges,
  dormViolationTypes,
} from "./schema";
import { withTestDatabase } from "./test-database";

const inTestDatabase = withTestDatabase();

/** The codes BAM vercel gives the starting list, in its order. */
const BAM_CODES = [
  "t_makan",
  "t_bersih",
  "t_upk",
  "t_apel",
  "t_ibadah",
  "i_telat",
  "r_makan",
  "r_atribut",
  "r_upk",
  "r_apel",
  "r_kamar",
  "r_jemur",
  "r_alaskaki",
  "r_ktm",
  "r_rapi",
  "r_lampu",
  "r_luar",
  "r_pakaian",
  "r_bersih",
  "r_ibadah",
  "r_tinggal",
  "r_pindah",
  "r_paket",
  "r_terlarang",
  "r_makankamar",
  "r_styrofoam",
  "r_ponsel",
  "s_tamu",
  "s_orang",
  "s_wewenang",
  "s_kendaraan",
  "s_hewan",
  "s_izin",
  "i_stamp",
  "b_kabur",
  "b_manipulasi",
  "ik_telat",
  "ik_stamp",
];

/** In a transaction of its own, so a refusal does not end the check's. */
function inOwnStep<Answer>(db: Database, step: (tx: Database) => Answer) {
  return db.transaction(async (tx) => step(tx));
}

function addType(
  db: Database,
  more: Partial<typeof dormViolationTypes.$inferInsert> = {},
) {
  return db
    .insert(dormViolationTypes)
    .values({
      code: "uji_tabel",
      name: "Jenis Uji Tabel Jenis Pelanggaran",
      level: "light",
      points: 2,
      followUp: "binsik",
      ...more,
    })
    .returning();
}

function startingList(db: Database) {
  return db
    .select({
      code: dormViolationTypes.code,
      name: dormViolationTypes.name,
      level: dormViolationTypes.level,
      points: dormViolationTypes.points,
      followUp: dormViolationTypes.followUp,
      active: dormViolationTypes.active,
    })
    .from(dormViolationTypes)
    .orderBy(asc(dormViolationTypes.position));
}

describe("the starting list of violation types", () => {
  it("holds the BAM list in its order with the two IK types last, every type on", async () => {
    await inTestDatabase(async (db) => {
      const list = await startingList(db);

      expect(list).toHaveLength(38);
      expect(list[0]).toEqual({
        code: "t_makan",
        name: "Terlambat makan komando",
        level: "late",
        points: 1,
        followUp: "binsik",
        active: true,
      });
      expect(list[5]).toEqual({
        code: "i_telat",
        name: "Terlambat kembali dari izin (ITMK)",
        level: "late",
        points: 1,
        followUp: "binsik",
        active: true,
      });
      expect(list[6]).toEqual({
        code: "r_makan",
        name: "Tidak mengikuti makan komando",
        level: "light",
        points: 5,
        followUp: "tks",
        active: true,
      });
      expect(list[33]).toEqual({
        code: "i_stamp",
        name: "Tidak mengumpulkan timestamp izin (ITMK)",
        level: "medium",
        points: 15,
        followUp: "tks",
        active: true,
      });
      expect(list[35]).toEqual({
        code: "b_manipulasi",
        name: "Manipulasi bukti, dokumen, atau sejenisnya",
        level: "heavy",
        points: 60,
        followUp: "tks",
        active: true,
      });
      expect(list[36]).toEqual({
        code: "ik_telat",
        name: "Terlambat kembali dari izin khusus (IK)",
        level: "late",
        points: 1,
        followUp: "binsik",
        active: true,
      });
      expect(list[37]).toEqual({
        code: "ik_stamp",
        name: "Tidak mengumpulkan timestamp izin khusus (IK)",
        level: "medium",
        points: 15,
        followUp: "tks",
        active: true,
      });
      expect(list.every((type) => type.active)).toBe(true);
    });
  });

  it("has 7 Terlambat types of 1 point, 21 Ringan, 8 Sedang and 2 Berat", async () => {
    await inTestDatabase(async (db) => {
      const list = await startingList(db);
      const levels = list.map((type) => type.level);

      expect(levels.filter((level) => level === "late")).toHaveLength(7);
      expect(levels.filter((level) => level === "light")).toHaveLength(21);
      expect(levels.filter((level) => level === "medium")).toHaveLength(8);
      expect(levels.filter((level) => level === "heavy")).toHaveLength(2);
      for (const type of list.filter((each) => each.level === "late")) {
        expect(type.points).toBe(1);
      }
    });
  });

  it("starts the four Sedang types the BAM list gives no points at 15", async () => {
    await inTestDatabase(async (db) => {
      const list = await startingList(db);
      const pointsOf = (name: string) =>
        list.find((type) => type.name === name)?.points;

      expect(
        pointsOf("Menerima tamu ke lingkungan PKN STAN tanpa izin UPK"),
      ).toBe(15);
      expect(
        pointsOf("Membawa orang lain selain penghuni asrama ke kamar"),
      ).toBe(15);
      expect(pointsOf("Membawa kendaraan tanpa izin")).toBe(15);
      expect(pointsOf("Membawa hewan peliharaan")).toBe(15);
    });
  });

  it("gives every type the code BAM vercel gives it", async () => {
    await inTestDatabase(async (db) => {
      const list = await startingList(db);

      expect(list.map((type) => type.code)).toEqual(BAM_CODES);
    });
  });
});

describe("a violation type", () => {
  it("is refused a Kode that is not 2 to 32 lowercase letters, digits or _", async () => {
    await inTestDatabase(async (db) => {
      for (const code of ["a", "R_apel", "r-apel", "a".repeat(33)]) {
        await expect(
          inOwnStep(db, (tx) => addType(tx, { code })),
        ).rejects.toThrow();
      }
    });
  });

  it("is refused a Kode another type has", async () => {
    await inTestDatabase(async (db) => {
      await expect(
        inOwnStep(db, (tx) => addType(tx, { code: "r_apel" })),
      ).rejects.toThrow();
    });
  });

  it("is refused a name under 3 or over 200 letters", async () => {
    await inTestDatabase(async (db) => {
      for (const name of ["ab", "a".repeat(201)]) {
        await expect(
          inOwnStep(db, (tx) => addType(tx, { name })),
        ).rejects.toThrow();
      }
    });
  });

  it("is refused points under 1 or over 1000", async () => {
    await inTestDatabase(async (db) => {
      for (const points of [0, -1, 1001]) {
        await expect(
          inOwnStep(db, (tx) => addType(tx, { points })),
        ).rejects.toThrow();
      }
      await expect(addType(db, { points: 1000 })).resolves.toHaveLength(1);
    });
  });

  it("is refused a name another type has", async () => {
    await inTestDatabase(async (db) => {
      await expect(
        inOwnStep(db, (tx) =>
          addType(tx, { name: "Membawa hewan peliharaan" }),
        ),
      ).rejects.toThrow();
    });
  });

  it("comes after the starting list and is on", async () => {
    await inTestDatabase(async (db) => {
      const [added] = await addType(db);
      const list = await startingList(db);

      expect(added?.active).toBe(true);
      expect(list.at(-1)?.name).toBe("Jenis Uji Tabel Jenis Pelanggaran");
    });
  });
});

describe("the log of violation types", () => {
  async function addLine(db: Database): Promise<string> {
    const [account] = await db
      .insert(accounts)
      .values({ name: "Akun Uji Tabel Jenis Pelanggaran" })
      .returning();
    const [type] = await addType(db);
    if (!account || !type) throw new Error("The records were not added.");
    const [line] = await db
      .insert(dormViolationTypeChanges)
      .values({
        typeId: type.id,
        changedBy: account.id,
        action: "added",
        after: {
          code: type.code,
          name: type.name,
          level: type.level,
          points: type.points,
          followUp: type.followUp,
          active: true,
        },
      })
      .returning();
    if (!line) throw new Error("The log line was not added.");
    return line.id;
  }

  it("cannot be changed", async () => {
    await inTestDatabase(async (db) => {
      const id = await addLine(db);

      await expect(
        inOwnStep(db, (tx) =>
          tx
            .update(dormViolationTypeChanges)
            .set({ action: "changed" })
            .where(eq(dormViolationTypeChanges.id, id)),
        ),
      ).rejects.toThrow();
    });
  });

  it("cannot be deleted", async () => {
    await inTestDatabase(async (db) => {
      const id = await addLine(db);

      await expect(
        inOwnStep(db, (tx) =>
          tx
            .delete(dormViolationTypeChanges)
            .where(eq(dormViolationTypeChanges.id, id)),
        ),
      ).rejects.toThrow();
    });
  });
});
