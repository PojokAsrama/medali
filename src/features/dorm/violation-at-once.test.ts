// Sample NIMs of this file: 9982030000 to 9982030099.
import { describe, expect, it } from "vitest";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import type { Parsed } from "@/parsed";
import { cancelViolation } from "./cancel-violation";
import { switchViolationType } from "./save-violation-type";
import { saveViolations } from "./save-violations";
import { setViolationType, TYPE_NOT_OFFERED } from "./set-violation-type";
import {
  addTestViolation,
  addViolationActor,
  addViolationSetting,
  linesOf,
  sentList,
  sentRow,
  startingTypeId,
  type ViolationSetting,
  violationsUnder,
} from "./test-violations";
import { ALREADY_CANCELLED, TYPES_NOT_OFFERED } from "./violation-messages";

/*
 * Two presses at the same moment need two connections that both see the
 * saved rows. So these checks have a database of their own, dropped at
 * the end.
 */
const own = withOwnTestDatabase("pelanggaranasrama");

// 10:00 on campus on 12 October 2026.
const MOMENT = new Date("2026-10-12T03:00:00Z");
const TODAY = "2026-10-12";

let setting: ViolationSetting | undefined;

/** The residents, once for the file: angkatan 2026 lives in the dorm then. */
async function residents(): Promise<ViolationSetting> {
  setting ??= await addViolationSetting(
    own.db,
    2026,
    "Prodi Uji Pelanggaran Sekaligus",
    ["9982030001", "9982030002", "9982030003", "9982030004", "9982030005"],
  );
  return setting;
}

describe("Simpan dan jadwalkan publikasi pressed twice at the same moment", () => {
  it("keeps the list once: the second waits, then answers the same", async () => {
    const { residents: ids, typeId } = await residents();
    const actor = await addViolationActor(own.db, "BAM Uji Sekaligus", [
      "bam_bphk",
    ]);
    const key = crypto.randomUUID();
    const list = sentList(TODAY, [
      sentRow(ids[0] ?? "", typeId),
      sentRow(ids[1] ?? "", typeId),
    ]);

    const both = await own.atOnce(
      (db) => saveViolations(db, actor, key, list, MOMENT),
      (db) => saveViolations(db, actor, key, list, MOMENT),
    );

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(both.sooner);
    const kept = await violationsUnder(own.db, key);
    expect(kept).toHaveLength(2);
    for (const row of kept) {
      expect(await linesOf(own.db, row.id)).toHaveLength(1);
    }
  });
});

describe("two cancels of one violation at the same moment", () => {
  it("lets the first win whole: the second waits, then is refused, and the log has one cancel", async () => {
    const { residents: ids, typeId } = await residents();
    const recorder = await addViolationActor(own.db, "BAM Uji Batal A", [
      "bam_bphk",
    ]);
    const other = await addViolationActor(own.db, "BAM Uji Batal B", [
      "bam_compliance",
    ]);
    const key = crypto.randomUUID();
    const list = sentList(TODAY, [sentRow(ids[2] ?? "", typeId)]);
    const saved = await saveViolations(own.db, recorder, key, list, MOMENT);
    if (!saved.ok) throw new Error(saved.error);
    const [violation] = await violationsUnder(own.db, key);
    const id = violation?.id ?? "";

    const both = await own.atOnce(
      (db) => cancelViolation(db, recorder, id, MOMENT),
      (db) => cancelViolation(db, other, id, MOMENT),
    );

    expect(both.sooner).toEqual({ ok: true, value: null });
    expect(both.later).toEqual(ALREADY_CANCELLED);
    const [kept] = await violationsUnder(own.db, key);
    expect(kept?.cancelledBy).toBe(recorder.id);
    const lines = await linesOf(own.db, id);
    expect(lines.map((line) => line.action)).toEqual(["entered", "cancelled"]);
  });
});

describe("a type switched off at the same moment it is chosen", () => {
  it("is refused for a new list: the list waits for the switch, then is told the type is not offered", async () => {
    const { residents: ids } = await residents();
    const manager = await addViolationActor(own.db, "KI Uji Matikan A", [
      "bam_compliance",
    ]);
    const recorder = await addViolationActor(own.db, "BAM Uji Matikan A", [
      "bam_bphk",
    ]);
    const typeId = await startingTypeId(own.db, "Terlambat makan komando");
    const key = crypto.randomUUID();
    const list = sentList(TODAY, [sentRow(ids[0] ?? "", typeId)]);

    const both = await own.atOnce<Parsed<unknown>>(
      (db) => switchViolationType(db, manager, typeId, false),
      (db) => saveViolations(db, recorder, key, list, MOMENT),
    );

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(TYPES_NOT_OFFERED);
    expect(await violationsUnder(own.db, key)).toEqual([]);
    await switchViolationType(own.db, manager, typeId, true);
  });

  it("is refused for an old violation: the choice waits for the switch, then is told the type is not offered", async () => {
    const { residents: ids } = await residents();
    const manager = await addViolationActor(own.db, "KI Uji Matikan B", [
      "bam_compliance",
    ]);
    const recorder = await addViolationActor(own.db, "BAM Uji Matikan B", [
      "bam_bphk",
    ]);
    const typeId = await startingTypeId(own.db, "Terlambat ibadah komando");
    const violationId = await addTestViolation(
      own.db,
      ids[1] ?? "",
      recorder.id,
      "2026-10-05",
    );

    const both = await own.atOnce<Parsed<unknown>>(
      (db) => switchViolationType(db, manager, typeId, false),
      (db) => setViolationType(db, manager, violationId, typeId),
    );

    expect(both.sooner.ok).toBe(true);
    expect(both.later).toEqual(TYPE_NOT_OFFERED);
    const lines = await linesOf(own.db, violationId);
    expect(lines.map((line) => line.action)).not.toContain("typed");
    await switchViolationType(own.db, manager, typeId, true);
  });
});
