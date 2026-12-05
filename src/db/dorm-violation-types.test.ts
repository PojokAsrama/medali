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
  it("holds the BAM list in its order, every type on", async () => {
    await inTestDatabase(async (db) => {
      const list = await startingList(db);

      expect(list).toHaveLength(36);
      expect(list[0]).toEqual({
        name: "Terlambat makan komando",
        level: "late",
        points: 1,
        followUp: "binsik",
        active: true,
      });
      expect(list[5]).toEqual({
        name: "Terlambat kembali dari izin (ITMK)",
        level: "late",
        points: 1,
        followUp: "binsik",
        active: true,
      });
      expect(list[6]).toEqual({
        name: "Tidak mengikuti makan komando",
        level: "light",
        points: 5,
        followUp: "tks",
        active: true,
      });
      expect(list[33]).toEqual({
        name: "Tidak mengumpulkan timestamp izin (ITMK)",
        level: "medium",
        points: 15,
        followUp: "tks",
        active: true,
      });
      expect(list.at(-1)).toEqual({
        name: "Manipulasi bukti, dokumen, atau sejenisnya",
        level: "heavy",
        points: 60,
        followUp: "tks",
        active: true,
      });
      expect(list.every((type) => type.active)).toBe(true);
    });
  });

  it("has 6 Terlambat types of 1 point, 21 Ringan, 7 Sedang and 2 Berat", async () => {
    await inTestDatabase(async (db) => {
      const list = await startingList(db);
      const levels = list.map((type) => type.level);

      expect(levels.filter((level) => level === "late")).toHaveLength(6);
      expect(levels.filter((level) => level === "light")).toHaveLength(21);
      expect(levels.filter((level) => level === "medium")).toHaveLength(7);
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
});

describe("a violation type", () => {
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
