// Sample NIMs of this file: 9989790000 to 9989790099.
import { describe, expect, it } from "vitest";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { correctDisciplinePenalty } from "./correct-discipline-penalty";
import type { SentCorrection } from "./penalty-input";
import { PENALTY_OUTDATED } from "./penalty-messages";
import {
  addTestPenalty,
  penaltyAt,
  penaltyLinesOf,
} from "./test-discipline-penalties";
import {
  addNoteActor,
  addNotePeriods,
  addNoteStudents,
} from "./test-violation-notes";

/*
 * Two changes at the same moment need two connections that both see the
 * saved rows. So this check has a database of its own, dropped at the
 * end.
 */
const own = withOwnTestDatabase("ubahhukuman");

// 10:00 on campus on 20 October 2026.
const MOMENT = new Date("2026-10-20T03:00:00Z");

describe("Ubah of one penalty saved by two people at the same moment", () => {
  it("keeps the first: the second waits, is refused, and gets the values the first kept", async () => {
    await addNotePeriods(own.db, 2026);
    const { studentIds } = await addNoteStudents(
      own.db,
      "Prodi Uji Ubah Sekaligus",
      "Mahasiswa Uji Ubah Sekaligus",
      ["9989790001"],
    );
    const studentId = studentIds[0] ?? "";
    const officer = await addNoteActor(own.db, "Pembina Uji Ubah Sekaligus", [
      "discipline_officer",
    ]);
    const head = await addNoteActor(own.db, "Kepala Uji Ubah Sekaligus", [
      "head_of_unit",
    ]);
    const id = await addTestPenalty(
      own.db,
      studentId,
      officer.id,
      "2026-10-12",
    );
    function sentWith(description: string): SentCorrection {
      return {
        studentId,
        category: "light",
        level: "1",
        day: "2026-10-12",
        description,
        decisionNumber: "",
        socialWorkForms: ["grounds"],
        socialWorkOther: "",
        socialWorkPlace: "campus",
        socialWorkStart: "2026-10-12",
      };
    }

    const both = await own.atOnce(
      (db) =>
        correctDisciplinePenalty(
          db,
          officer,
          id,
          1,
          sentWith("Uraian dari Pembina"),
          MOMENT,
        ),
      (db) =>
        correctDisciplinePenalty(
          db,
          head,
          id,
          1,
          sentWith("Uraian dari Kepala Unit"),
          MOMENT,
        ),
    );

    expect(both.sooner).toEqual(
      expect.objectContaining({
        ok: true,
        value: expect.objectContaining({ version: 2 }),
      }),
    );
    expect(both.later).toEqual({
      ...PENALTY_OUTDATED,
      current: expect.objectContaining({
        description: "Uraian dari Pembina",
        version: 2,
      }),
    });
    expect((await penaltyAt(own.db, id))?.description).toBe(
      "Uraian dari Pembina",
    );
    expect(await penaltyLinesOf(own.db, id)).toHaveLength(2);
  });
});
