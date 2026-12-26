// Sample NIMs of this file: 9986990000 to 9986990099.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { STARTING_LIMITS } from "@/health-notes/fitness-ids";
import { addTestNote } from "@/health-notes/test-health";
import { changeDormHealthStatus } from "./change-dorm-health-status";
import { readDormHealthList, readDormHealthNumbers } from "./dorm-health";
import {
  DORM_HEALTH_START,
  type DormHealthParams,
} from "./dorm-health-address";
import { NOTES_ALREADY_REMOVED } from "./dorm-health-removal-words";
import { NOT_IN_DORM_HEALTH_LIST } from "./dorm-health-status-words";
import { readStatusesOf } from "./dorm-health-statuses";
import { NO_MARK } from "./mental-health-mark-input";
import { keepMark } from "./mental-health-marks";
import { removeDormHealthNotes } from "./remove-dorm-health-notes";
import {
  addHealthActor,
  addHealthGroup,
  addHealthScores,
  type HealthActor,
} from "./test-health";

const inTestDatabase = withTestDatabase();

const TODAY = "2026-10-16";

function change(
  db: Database,
  actor: HealthActor,
  studentId: string,
  status: string,
) {
  return changeDormHealthStatus(
    db,
    actor,
    studentId,
    status,
    STARTING_LIMITS,
    TODAY,
  );
}

function remove(db: Database, actor: HealthActor, studentId: string) {
  return removeDormHealthNotes(db, actor, studentId, STARTING_LIMITS, TODAY);
}

async function read(
  db: Database,
  actor: HealthActor,
  params: Partial<DormHealthParams> = {},
) {
  const found = await readDormHealthList(
    db,
    actor,
    { ...DORM_HEALTH_START, ...params },
    STARTING_LIMITS,
    TODAY,
  );
  if (found === null) throw new Error("The list was not read.");
  return found;
}

async function idsFor(
  db: Database,
  actor: HealthActor,
  params: Partial<DormHealthParams> = {},
) {
  const { list } = await read(db, actor, params);
  return list.rows.map((row) => row.id);
}

async function setUp(db: Database) {
  const programId = await addTestProgram(db, "Prodi Uji Status Hidup");
  const studentId = await addTestStudent(db, programId, {
    nim: "9986990001",
    name: "Sari Status Hidup",
    isSeedling: true,
  });
  const kepala = await addHealthActor(db, "Kepala Uji Status Hidup", [
    "head_of_unit",
  ]);
  return { programId, studentId, kepala };
}

/** Isolasi Asrama, then a newer note with no category and no illness. */
async function droppedByNote(db: Database) {
  const { programId, studentId, kepala } = await setUp(db);
  await addTestNote(db, kepala, {
    studentId,
    savedAt: new Date("2026-10-12T03:00:00Z"),
    category: "attention",
  });
  const isolated = await change(db, kepala, studentId, "dorm_isolation");
  expect(isolated).toMatchObject({ ok: true });
  await addTestNote(db, kepala, {
    studentId,
    savedAt: new Date("2026-10-14T03:00:00Z"),
  });
  return { programId, studentId, kepala };
}

/** Isolasi Asrama on a low fitness score alone, then a better score. */
async function droppedByScore(db: Database) {
  const { programId, studentId, kepala } = await setUp(db);
  const group = await addHealthGroup(db, programId, [studentId]);
  await addHealthScores(db, kepala, group, [{ studentId, score: 10 }]);
  const isolated = await change(db, kepala, studentId, "dorm_isolation");
  expect(isolated).toMatchObject({ ok: true });
  await addHealthScores(
    db,
    kepala,
    group,
    [{ studentId, score: 95 }],
    "2026-10-15",
  );
  return { studentId, kepala };
}

describe.each([
  ["a newer note without a category", droppedByNote],
  ["a better fitness score", droppedByScore],
])("a live status after %s", (_, dropped) => {
  it("keeps the resident on the list and in its numbers, for the search and the status filter too", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, kepala } = await dropped(db);

      const { list, statuses } = await read(db, kepala);

      expect(list.rows.map((row) => row.id)).toEqual([studentId]);
      expect(statuses).toEqual({ [studentId]: "dorm_isolation" });
      expect(list.numbers).toMatchObject({
        listed: 1,
        attention: 0,
        medical: 0,
      });
      const found = {
        query: "Status Hidup",
        status: "dorm_isolation",
      } as const;
      expect(await idsFor(db, kepala, found)).toEqual([studentId]);
      expect(await idsFor(db, kepala, { status: "none" })).toEqual([]);
    });
  });

  it("can still be set to Sembuh, and the resident then leaves the list", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, kepala } = await dropped(db);

      const answer = await change(db, kepala, studentId, "recovered");

      expect(answer).toMatchObject({ ok: true });
      expect(await readStatusesOf(db, [studentId])).toEqual({
        [studentId]: "recovered",
      });
      expect(await idsFor(db, kepala)).toEqual([]);
      const late = await change(db, kepala, studentId, "self_care");
      expect(late).toEqual(NOT_IN_DORM_HEALTH_LIST);
    });
  });

  it("can still be removed with Hapus, once, and the resident then leaves the list", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, kepala } = await dropped(db);

      const answer = await remove(db, kepala, studentId);

      expect(answer).toMatchObject({ ok: true });
      expect(await readStatusesOf(db, [studentId])).toEqual({});
      expect(await idsFor(db, kepala)).toEqual([]);
      const again = await remove(db, kepala, studentId);
      expect(again).toEqual(NOTES_ALREADY_REMOVED);
    });
  });
});

describe("a live status and what each role reads", () => {
  it("counts the resident for Direktur, who sees numbers only", async () => {
    await inTestDatabase(async (db) => {
      const { programId, kepala } = await droppedByNote(db);
      const nims = ["02", "03", "04", "05", "06"];
      for (const end of nims) {
        const studentId = await addTestStudent(db, programId, {
          nim: `99869900${end}`,
          name: `Penghuni Status Hidup ${end}`,
          isSeedling: true,
        });
        await addTestNote(db, kepala, {
          studentId,
          savedAt: new Date("2026-10-12T03:00:00Z"),
          category: end === "06" ? null : "good",
        });
      }
      const director = await addHealthActor(db, "Direktur Status Hidup", [
        "director",
      ]);

      const found = await readDormHealthNumbers(
        db,
        director,
        STARTING_LIMITS,
        TODAY,
      );

      expect(found?.counts).toMatchObject({ residents: 6, listed: 5 });
    });
  });

  it("shows a resident with a mark to BAM - BPHK by the status alone, and nothing of the mark", async () => {
    await inTestDatabase(async (db) => {
      const { studentId, kepala } = await setUp(db);
      await keepMark(db, kepala.id, {
        key: crypto.randomUUID(),
        studentId,
        before: NO_MARK,
        after: { category: "refer", observation: "Rahasia pengamatan." },
      });
      const bphk = await addHealthActor(db, "BPHK Status Hidup", ["bam_bphk"]);
      expect(await idsFor(db, bphk)).toEqual([]);
      await change(db, kepala, studentId, "self_care");

      const found = await read(db, bphk);

      expect(found.list.rows.map((row) => row.id)).toEqual([studentId]);
      expect(found.statuses).toEqual({ [studentId]: "self_care" });
      expect(found.marks).toBeNull();
      expect(JSON.stringify(found)).not.toContain("Rahasia");
    });
  });
});
