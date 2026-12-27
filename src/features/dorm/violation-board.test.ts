// Sample Tahun akademik of this file: 3156 to 3156.
// Sample NIMs of this file: 9982070000 to 9982070099.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { academicPeriods, dormViolationUploads } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { cancelViolation } from "./cancel-violation";
import { saveViolations } from "./save-violations";
import { EVERYONE } from "./test-records";
import {
  addTestAppeal,
  addTestViolation,
  addViolationActor,
  addViolationSetting,
  sentList,
  sentRow,
  startingTypeId,
  violationsUnder,
} from "./test-violations";
import { readAnnouncement } from "./violation-announcement";
import {
  readStudentViolations,
  readViolationNumbers,
  readViolationRekap,
} from "./violation-board";
import type { SentViolationRow } from "./violation-input";
import { violationStatus } from "./violation-status";

const inTestDatabase = withTestDatabase();

const ODD = { from: "3156-08-01", before: "3157-02-01" };
const EVEN = { from: "3157-02-01", before: null };
// 22:00 on campus on 3 February 3157.
const NOW = new Date("3157-02-03T15:00:00Z");

/** 10:00 on campus on a day, when the list of the day is saved. */
function morningOf(day: string): Date {
  return new Date(`${day}T10:00:00+07:00`);
}

interface Setting {
  ani: string;
  bea: string;
  cici: string;
}

/**
 * Two violations of Ani and one of Bea on 30 January, gone up; one of Ani
 * on 2 February, gone up; Ani and Cici on 3 February announced at 20:00,
 * in Masa advokasi; Dodi on 3 February waiting for 23:00; and Bea on
 * 1 February, cancelled before its hour.
 */
async function setUp(db: Database): Promise<Setting> {
  const setting = await addViolationSetting(
    db,
    3156,
    "Prodi Uji Rekap Pelanggaran",
    ["9982070001", "9982070002", "9982070003", "9982070004", "9982070005"],
  );
  await db.insert(academicPeriods).values({
    startYear: 3156,
    term: "even",
    startsOn: "3157-02-01",
    endsOn: "3157-07-31",
  });
  const [ani = "", bea = "", cici = ""] = setting.residents;
  const actor = await addViolationActor(db, "BAM Uji Rekap", ["bam_bphk"]);
  async function save(day: string, rows: SentViolationRow[], time = "21:00") {
    const key = crypto.randomUUID();
    const list = sentList(day, rows, { announceTime: time });
    const saved = await saveViolations(db, actor, key, list, morningOf(day));
    if (!saved.ok) throw new Error(saved.error);
    return key;
  }
  await save("3157-01-30", [
    sentRow(ani, setting.typeId),
    sentRow(ani, setting.typeId),
    sentRow(bea, setting.typeId),
  ]);
  await save("3157-02-02", [sentRow(ani, setting.typeId)]);
  await save(
    "3157-02-03",
    [sentRow(ani, setting.typeId), sentRow(cici, setting.typeId)],
    "20:00",
  );
  await save(
    "3157-02-03",
    [sentRow(setting.otherDorm, setting.typeId)],
    "23:00",
  );
  const cancelled = await save("3157-02-01", [sentRow(bea, setting.typeId)]);
  const [row] = await violationsUnder(db, cancelled);
  const undone = await cancelViolation(
    db,
    actor,
    row?.id ?? "",
    new Date("3157-02-01T11:00:00+07:00"),
  );
  if (!undone.ok) throw new Error(undone.error);
  return { ani, bea, cici };
}

/** A violation of Bea of 15 points from a violation file, on 3 February. */
async function addFromFile(db: Database, bea: string, announceTime: string) {
  const ki = await addViolationActor(db, "KI Uji Berkas", ["bam_compliance"]);
  const enteredAt = new Date("3157-02-03T20:00:00+07:00");
  const uploadId = crypto.randomUUID();
  await db.insert(dormViolationUploads).values({
    id: uploadId,
    fileName: "pelanggaran.csv",
    fingerprint: "a".repeat(64),
    enteredBy: ki.id,
    enteredAt,
  });
  await addTestViolation(db, bea, ki.id, "3157-02-03", {
    uploadId,
    bamId: `L-${announceTime}`,
    typeId: await startingTypeId(db),
    points: 15,
    announcedAt: new Date(`3157-02-03T${announceTime}:00+07:00`),
    enteredAt,
  });
}

describe("a violation from a violation file", () => {
  it("is in Masa advokasi BAM once announced, and goes up at 00:00 two days later", async () => {
    await inTestDatabase(async (db) => {
      const { bea } = await setUp(db);
      await addFromFile(db, bea, "21:59");
      await addFromFile(db, bea, "23:00");

      expect(await readViolationNumbers(db, EVERYONE, NOW, EVEN)).toEqual({
        announcedToday: 3,
        inAppeal: 3,
        escalated: 1,
      });
      const even = await readViolationRekap(db, EVERYONE, NOW, EVEN, "", 1);
      expect(even.rows.find((row) => row.name.startsWith("Bea"))).toMatchObject(
        { escalated: 0, points: 0, inAppeal: 1 },
      );
      const counts = new Date("3157-02-05T00:00:00+07:00");
      const before = new Date(counts.getTime() - 1);
      const numbersAt = (at: Date) =>
        readViolationNumbers(db, EVERYONE, at, EVEN);
      const atOnce = await numbersAt(counts);
      expect((await numbersAt(before)).escalated).toBe(atOnce.escalated - 2);
      const later = await readViolationRekap(db, EVERYONE, counts, EVEN, "", 1);
      expect(
        later.rows.find((row) => row.name.startsWith("Bea")),
      ).toMatchObject({ points: 30 });
      const announced = await readAnnouncement(db, EVERYONE, NOW, null, 1);
      expect(announced.rows.filter((row) => row.fromFile)).toHaveLength(1);
    });
  });
});

describe("readViolationNumbers", () => {
  it("counts today's announcements, those in Masa advokasi, and those of the semester gone up, never a cancelled or waiting one", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);

      expect(await readViolationNumbers(db, EVERYONE, NOW, EVEN)).toEqual({
        announcedToday: 2,
        inAppeal: 2,
        escalated: 1,
      });
      expect(
        (await readViolationNumbers(db, EVERYONE, NOW, ODD)).escalated,
      ).toBe(3);
    });
  });

  it("counts Klarifikasi ke BAM as announced, never in Masa advokasi nor gone up", async () => {
    await inTestDatabase(async (db) => {
      const { bea } = await setUp(db);
      const actor = await addViolationActor(db, "BAM Uji KI", [
        "bam_compliance",
      ]);
      const announcedAt = new Date("3157-02-03T21:30:00+07:00");
      await addTestViolation(db, bea, actor.id, "3157-02-03", {
        punishment: "bam_clarification",
        reason: "Laporan kembali ditolak: Foto buram.",
        announcedAt,
        enteredAt: announcedAt,
      });
      const later = new Date("3157-03-03T21:30:00+07:00");

      expect(await readViolationNumbers(db, EVERYONE, NOW, EVEN)).toEqual({
        announcedToday: 3,
        inAppeal: 2,
        escalated: 1,
      });
      expect(
        (await readViolationNumbers(db, EVERYONE, later, EVEN)).escalated,
      ).toBe(4);
      const own = await readStudentViolations(db, EVERYONE, bea, NOW, EVEN, 1);
      expect(
        own?.rows.find((row) => row.punishment === "bam_clarification")?.points,
      ).toBe(0);
    });
  });

  it("moves a violation up exactly 3 hours after its announcement, and announces one at its hour", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      // 23:00 on campus on 3 February 3157.
      const later = new Date("3157-02-03T16:00:00Z");

      expect(await readViolationNumbers(db, EVERYONE, later, EVEN)).toEqual({
        announcedToday: 3,
        inAppeal: 1,
        escalated: 3,
      });
    });
  });
});

describe("readViolationRekap", () => {
  it("lists each student with an announced violation of the semester, the most points first", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);

      const even = await readViolationRekap(db, EVERYONE, NOW, EVEN, "", 1);
      const odd = await readViolationRekap(db, EVERYONE, NOW, ODD, "", 1);

      expect(
        even.rows.map((row) => [row.name, row.escalated, row.inAppeal]),
      ).toEqual([
        ["Ani Uji Pelanggaran", 1, 1],
        ["Cici Uji Pelanggaran", 0, 1],
      ]);
      expect(even.matching).toBe(2);
      expect(
        odd.rows.map((row) => [row.name, row.escalated, row.dorm]),
      ).toEqual([
        ["Ani Uji Pelanggaran", 2, "cipta_bakti"],
        ["Bea Uji Pelanggaran", 1, "cipta_bakti"],
      ]);
    });
  });

  it("finds a student by name or NIM", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);

      const byName = await readViolationRekap(
        db,
        EVERYONE,
        NOW,
        EVEN,
        "cici",
        1,
      );
      const byNim = await readViolationRekap(
        db,
        EVERYONE,
        NOW,
        EVEN,
        "9982070001",
        1,
      );

      expect(byName.rows.map((row) => row.name)).toEqual([
        "Cici Uji Pelanggaran",
      ]);
      expect(byNim.rows.map((row) => row.name)).toEqual([
        "Ani Uji Pelanggaran",
      ]);
    });
  });
});

describe("readStudentViolations", () => {
  it("gives one student's announced violations of the semester, the latest first", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea } = await setUp(db);

      const even = await readStudentViolations(db, EVERYONE, ani, NOW, EVEN, 1);
      const cancelledOnly = await readStudentViolations(
        db,
        EVERYONE,
        bea,
        NOW,
        EVEN,
        1,
      );

      expect(even?.rows.map((row) => row.day)).toEqual([
        "3157-02-03",
        "3157-02-02",
      ]);
      expect(even?.name).toBe("Ani Uji Pelanggaran");
      expect(cancelledOnly).toBeNull();
    });
  });
});

describe("readAnnouncement", () => {
  it("offers every day with an announced violation, shows the latest at first, and another day when asked", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);

      const first = await readAnnouncement(db, EVERYONE, NOW, null, 1);
      const asked = await readAnnouncement(db, EVERYONE, NOW, "3157-01-30", 1);
      const unknown = await readAnnouncement(db, EVERYONE, NOW, "x", 1);

      expect(first.days).toEqual([
        { day: "3157-02-03", count: 2 },
        { day: "3157-02-02", count: 1 },
        { day: "3157-01-30", count: 3 },
      ]);
      expect(first.day).toBe("3157-02-03");
      expect(first.rows.map((row) => row.name)).toEqual([
        "Ani Uji Pelanggaran",
        "Cici Uji Pelanggaran",
      ]);
      expect(asked.rows).toHaveLength(3);
      expect(unknown.day).toBe("3157-02-03");
    });
  });

  it("shows nothing before its hour", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      // 19:59 on campus on 3 February 3157.
      const before = new Date("3157-02-03T12:59:00Z");

      const shown = await readAnnouncement(db, EVERYONE, before, null, 1);

      expect(shown.day).toBe("3157-02-02");
    });
  });
});

/**
 * The setting of `setUp` with appeals: Ani's of 3 February waits, Cici's
 * of that day is rejected, and Bea's of 30 January was accepted.
 */
async function withAppeals(db: Database) {
  const setting = await setUp(db);
  const bam = await addViolationActor(db, "BAM Uji Rekap Advokasi", [
    "bam_compliance",
  ]);
  const decided = { decidedBy: bam.id, decidedAt: NOW };
  const announced = await readAnnouncement(db, EVERYONE, NOW, null, 1);
  const old = await readAnnouncement(db, EVERYONE, NOW, "3157-01-30", 1);
  const idOf = (rows: { id: string; name: string }[], name: string) =>
    rows.find((row) => row.name === name)?.id ?? "";
  await addTestAppeal(db, idOf(announced.rows, "Ani Uji Pelanggaran"));
  await addTestAppeal(db, idOf(announced.rows, "Cici Uji Pelanggaran"), {
    ...decided,
    status: "rejected",
    decisionNote: "Tidak ada izin.",
  });
  await addTestAppeal(db, idOf(old.rows, "Bea Uji Pelanggaran"), {
    ...decided,
    status: "accepted",
  });
  return setting;
}

describe("the numbers and lists with appeals", () => {
  it("count Advokasi diproses as in the appeal time, a rejected appeal as gone up, and an accepted one never", async () => {
    await inTestDatabase(async (db) => {
      await withAppeals(db);

      expect(await readViolationNumbers(db, EVERYONE, NOW, EVEN)).toEqual({
        announcedToday: 2,
        inAppeal: 1,
        escalated: 2,
      });
      expect(
        (await readViolationNumbers(db, EVERYONE, NOW, ODD)).escalated,
      ).toBe(2);
      // A year later Ani's appeal still waits, so hers never goes up.
      const later = new Date("3158-02-03T15:00:00Z");
      expect(
        (await readViolationNumbers(db, EVERYONE, later, EVEN)).inAppeal,
      ).toBe(1);
    });
  });

  it("give the rekap Tercatat, Proses advokasi and Advokasi diterima per student", async () => {
    await inTestDatabase(async (db) => {
      await withAppeals(db);

      const even = await readViolationRekap(db, EVERYONE, NOW, EVEN, "", 1);
      const odd = await readViolationRekap(db, EVERYONE, NOW, ODD, "", 1);

      const counts = (rekap: typeof even) =>
        rekap.rows.map((row) => [
          row.name,
          row.escalated,
          row.inAppeal,
          row.accepted,
        ]);
      expect(counts(even)).toEqual([
        ["Ani Uji Pelanggaran", 1, 1, 0],
        ["Cici Uji Pelanggaran", 1, 0, 0],
      ]);
      expect(counts(odd)).toEqual([
        ["Ani Uji Pelanggaran", 2, 0, 0],
        ["Bea Uji Pelanggaran", 0, 0, 1],
      ]);
    });
  });

  it("give each student the points of the violations that count, without an accepted appeal, with a rejected one", async () => {
    await inTestDatabase(async (db) => {
      await withAppeals(db);

      const even = await readViolationRekap(db, EVERYONE, NOW, EVEN, "", 1);
      const odd = await readViolationRekap(db, EVERYONE, NOW, ODD, "", 1);

      const points = (rekap: typeof even) =>
        rekap.rows.map((row) => [row.name, row.points]);
      expect(points(even)).toEqual([
        ["Ani Uji Pelanggaran", 1],
        ["Cici Uji Pelanggaran", 1],
      ]);
      expect(points(odd)).toEqual([
        ["Ani Uji Pelanggaran", 2],
        ["Bea Uji Pelanggaran", 0],
      ]);
    });
  });

  it("puts the most points first, before the most Tercatat, and counts an old one Belum berjenis as 0", async () => {
    await inTestDatabase(async (db) => {
      const { bea } = await setUp(db);
      const bam = await addViolationActor(db, "BAM Uji Poin", ["bam_bphk"]);
      const hewan = await startingTypeId(db, "Membawa hewan peliharaan");
      await addTestViolation(db, bea, bam.id, "3157-01-29", {
        typeId: hewan,
        points: 15,
      });
      await addTestViolation(db, bea, bam.id, "3157-01-28");

      const odd = await readViolationRekap(db, EVERYONE, NOW, ODD, "", 1);

      expect(
        odd.rows.map((row) => [row.name, row.escalated, row.points]),
      ).toEqual([
        ["Bea Uji Pelanggaran", 3, 16],
        ["Ani Uji Pelanggaran", 2, 2],
      ]);
    });
  });

  it("read only the result of an appeal for each row, the same status the counts give", async () => {
    await inTestDatabase(async (db) => {
      await withAppeals(db);

      const announced = await readAnnouncement(db, EVERYONE, NOW, null, 1);
      const old = await readAnnouncement(db, EVERYONE, NOW, "3157-01-30", 1);
      const statuses = [...announced.rows, ...old.rows].map((row) => [
        row.name,
        violationStatus(row.announcedAt, row.appeal, NOW, row.fromFile),
      ]);

      expect(statuses).toEqual([
        ["Ani Uji Pelanggaran", "appeal_waiting"],
        ["Cici Uji Pelanggaran", "escalated"],
        ["Ani Uji Pelanggaran", "escalated"],
        ["Ani Uji Pelanggaran", "escalated"],
        ["Bea Uji Pelanggaran", "appeal_accepted"],
      ]);
      for (const row of announced.rows) {
        expect(JSON.stringify(row)).not.toContain("Saya sedang izin");
      }
    });
  });
});
