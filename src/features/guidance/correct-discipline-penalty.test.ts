// Sample Tahun akademik of this file: 7460 to 7460.
// Sample NIMs of this file: 9989780000 to 9989780099.

import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { correctDisciplinePenalty } from "./correct-discipline-penalty";
import { DAY_IN_FUTURE, DAY_IN_NO_PERIOD } from "./note-input";
import { readPenaltyDetail } from "./penalty-detail-read";
import {
  DAY_AFTER_RECORDED,
  DESCRIPTION_TOO_SHORT,
  NEEDS_OTHER_FORM,
  NEEDS_SOCIAL_WORK_FORM,
  type SentCorrection,
  START_BEFORE_DAY,
} from "./penalty-input";
import {
  FIXED_PARTS,
  NOT_ALLOWED_TO_CORRECT,
  PENALTY_NOT_FOUND,
  PENALTY_OUTDATED,
  PLACE_NEEDS_AGENCY,
  STATUS_IS_SET,
} from "./penalty-messages";
import {
  addTestPenalty,
  NO_SOCIAL_WORK,
  penaltyAt,
  penaltyLinesOf,
} from "./test-discipline-penalties";
import {
  addNoteActor,
  addNotePeriods,
  addNoteStudents,
} from "./test-violation-notes";

const inTestDatabase = withTestDatabase();

const DAY = "7460-10-12";

// 10:00 on campus on 20 October 7460.
const MOMENT = new Date("7460-10-20T03:00:00Z");

interface Setting {
  officer: AccountForAccess;
  studentId: string;
  id: string;
}

/** A Ringan pertama penalty recorded on DAY, with the academic periods of 7460. */
async function setting(
  db: Database,
  nim: string,
  more: Parameters<typeof addTestPenalty>[4] = {},
): Promise<Setting> {
  await addNotePeriods(db, 7460);
  const officer = await addNoteActor(db, "Pembina Uji Ubah", [
    "discipline_officer",
  ]);
  const { studentIds } = await addNoteStudents(
    db,
    `Prodi Uji Ubah ${nim}`,
    "Mahasiswa Uji Ubah",
    [nim],
  );
  const studentId = studentIds[0] ?? "";
  const id = await addTestPenalty(db, studentId, officer.id, DAY, more);
  return { officer, studentId, id };
}

/** The penalty as addTestPenalty keeps it, sent back with some parts changed. */
function sentOf(
  studentId: string,
  changes: Partial<SentCorrection> = {},
): SentCorrection {
  return {
    studentId,
    category: "light",
    level: "1",
    day: DAY,
    description: "Terlambat mengikuti apel pagi tiga kali",
    decisionNumber: "",
    socialWorkForms: ["grounds"],
    socialWorkOther: "",
    socialWorkPlace: "campus",
    socialWorkStart: DAY,
    ...changes,
  };
}

describe("correctDisciplinePenalty", () => {
  it.each([["discipline_officer"], ["head_of_unit"]] as const)(
    "lets %s correct the date, the description, the decree number and the kerja sosial, and logs who, when, before and after",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { studentId, id } = await setting(db, "9989780001");
        const actor = await addNoteActor(db, "Pengubah Uji", [role]);

        const answer = await correctDisciplinePenalty(
          db,
          actor,
          id,
          1,
          sentOf(studentId, {
            day: "7460-10-10",
            description: "  Terlambat apel pagi empat kali  ",
            decisionNumber: "KEP-01/7460",
            socialWorkForms: ["traffic", "other"],
            socialWorkOther: "Membersihkan masjid",
            socialWorkPlace: "outside",
            socialWorkStart: "7460-10-15",
          }),
          MOMENT,
        );

        const after = {
          day: "7460-10-10",
          description: "Terlambat apel pagi empat kali",
          decisionNumber: "KEP-01/7460",
          socialWorkForms: ["traffic", "other"],
          socialWorkOther: "Membersihkan masjid",
          socialWorkPlace: "outside",
          socialWorkStartsOn: "7460-10-15",
          socialWorkEndsOn: "7460-10-21",
        };
        expect(answer).toEqual({
          ok: true,
          value: expect.objectContaining({ ...after, version: 2 }),
        });
        expect(await penaltyAt(db, id)).toEqual(
          expect.objectContaining({
            ...after,
            studentId,
            category: "light",
            level: 1,
            status: "imposed",
            version: 2,
          }),
        );
        const lines = await penaltyLinesOf(db, id);
        expect(lines).toHaveLength(2);
        expect(lines[1]).toEqual(
          expect.objectContaining({
            changedBy: actor.id,
            action: "corrected",
            statusBefore: "imposed",
            statusAfter: "imposed",
            correctionBefore: {
              day: DAY,
              description: "Terlambat mengikuti apel pagi tiga kali",
              decisionNumber: "",
              socialWorkForms: ["grounds"],
              socialWorkOther: "",
              socialWorkPlace: "campus",
              socialWorkStartsOn: DAY,
              socialWorkEndsOn: "7460-10-18",
            },
            correctionAfter: after,
          }),
        );
        expect(lines[1]?.changedAt).toBeInstanceOf(Date);
      });
    },
  );

  it("keeps the length of the kerja sosial when Mulai moves", async () => {
    await inTestDatabase(async (db) => {
      const { officer, studentId, id } = await setting(db, "9989780002");

      await correctDisciplinePenalty(
        db,
        officer,
        id,
        1,
        sentOf(studentId, { socialWorkStart: "7460-10-30" }),
        MOMENT,
      );

      expect((await penaltyAt(db, id))?.socialWorkEndsOn).toBe("7460-11-05");
    });
  });

  it.each([
    [
      "an Uraian under 5 letters",
      { description: "Ab  " },
      DESCRIPTION_TOO_SHORT,
    ],
    ["no Bentuk kerja sosial", { socialWorkForms: [] }, NEEDS_SOCIAL_WORK_FORM],
    [
      '"lainnya" without its text',
      { socialWorkForms: ["other"], socialWorkOther: " " },
      NEEDS_OTHER_FORM,
    ],
    ["a Tanggal in the future", { day: "7460-10-21" }, DAY_IN_FUTURE],
    [
      "a Tanggal in no academic period",
      { day: "7460-07-20" },
      DAY_IN_NO_PERIOD,
    ],
    [
      "a Mulai before the Tanggal",
      { day: DAY, socialWorkStart: "7460-10-11" },
      START_BEFORE_DAY,
    ],
    [
      "a Tanggal after the day the penalty was recorded",
      { day: "7460-10-13", socialWorkStart: "7460-10-13" },
      DAY_AFTER_RECORDED,
    ],
  ] as [string, Partial<SentCorrection>, string][])(
    "refuses %s as Simpan pelanggaran does, and keeps nothing",
    async (_case, changes, error) => {
      await inTestDatabase(async (db) => {
        const { officer, studentId, id } = await setting(db, "9989780003");

        const answer = await correctDisciplinePenalty(
          db,
          officer,
          id,
          1,
          sentOf(studentId, changes),
          MOMENT,
        );

        expect(answer).toEqual({ ok: false, error });
        expect((await penaltyAt(db, id))?.version).toBe(1);
        expect(await penaltyLinesOf(db, id)).toHaveLength(1);
      });
    },
  );

  it("refuses kerja sosial at an Instansi asal the student does not have", async () => {
    await inTestDatabase(async (db) => {
      const { officer, studentId, id } = await setting(db, "9989780004");

      const answer = await correctDisciplinePenalty(
        db,
        officer,
        id,
        1,
        sentOf(studentId, { socialWorkPlace: "home_agency" }),
        MOMENT,
      );

      expect(answer).toEqual(PLACE_NEEDS_AGENCY);
      expect(await penaltyLinesOf(db, id)).toHaveLength(1);
    });
  });

  it.each(["director", "head_of_program", "mentor", "student"] as RoleId[])(
    "refuses a hand-made change from %s, and changes nothing",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { studentId, id } = await setting(db, "9989780005");
        const reader = await addNoteActor(db, "Pembaca Uji", [role]);

        const answer = await correctDisciplinePenalty(
          db,
          reader,
          id,
          1,
          sentOf(studentId, { description: "Uraian yang diubah orang lain" }),
          MOMENT,
        );

        expect(answer).toEqual(NOT_ALLOWED_TO_CORRECT);
        expect((await penaltyAt(db, id))?.version).toBe(1);
        expect(await penaltyLinesOf(db, id)).toHaveLength(1);
      });
    },
  );

  it("refuses a change of a Ditetapkan penalty", async () => {
    await inTestDatabase(async (db) => {
      const { officer, studentId, id } = await setting(db, "9989780006", {
        category: "heavy",
        level: 2,
        status: "set",
        ...NO_SOCIAL_WORK,
      });

      const answer = await correctDisciplinePenalty(
        db,
        officer,
        id,
        1,
        sentOf(studentId, {
          category: "heavy",
          level: "2",
          socialWorkForms: [],
          socialWorkPlace: "",
          socialWorkStart: "",
          description: "Uraian yang diubah",
        }),
        MOMENT,
      );

      expect(answer).toEqual(STATUS_IS_SET);
      expect(await penaltyLinesOf(db, id)).toHaveLength(1);
    });
  });

  it.each([
    ["the student", "00000000-0000-4000-8000-000000000000", "light", "1"],
    ["the Kategori", null, "medium", "1"],
    ["the Jenjang", null, "light", "2"],
    ["the Kategori left out", null, "", "1"],
  ] as const)(
    "refuses a change of %s, and changes nothing",
    async (_part, otherStudent, category, level) => {
      await inTestDatabase(async (db) => {
        const { officer, studentId, id } = await setting(db, "9989780007");

        const answer = await correctDisciplinePenalty(
          db,
          officer,
          id,
          1,
          sentOf(otherStudent ?? studentId, {
            category,
            level,
            description: "Uraian yang diubah",
          }),
          MOMENT,
        );

        expect(answer).toEqual(FIXED_PARTS);
        expect(await penaltyAt(db, id)).toEqual(
          expect.objectContaining({ studentId, category: "light", level: 1 }),
        );
        expect(await penaltyLinesOf(db, id)).toHaveLength(1);
      });
    },
  );

  it("refuses the second of two changes made from the same version, and gives back the current values", async () => {
    await inTestDatabase(async (db) => {
      const { officer, studentId, id } = await setting(db, "9989780008");
      const head = await addNoteActor(db, "Kepala Uji", ["head_of_unit"]);
      await correctDisciplinePenalty(
        db,
        head,
        id,
        1,
        sentOf(studentId, { description: "Uraian dari Kepala Unit" }),
        MOMENT,
      );

      const answer = await correctDisciplinePenalty(
        db,
        officer,
        id,
        1,
        sentOf(studentId, { description: "Uraian dari Pembina" }),
        MOMENT,
      );

      expect(answer).toEqual({
        ...PENALTY_OUTDATED,
        current: expect.objectContaining({
          id,
          description: "Uraian dari Kepala Unit",
          version: 2,
        }),
      });
      expect((await penaltyAt(db, id))?.description).toBe(
        "Uraian dari Kepala Unit",
      );
      expect(await penaltyLinesOf(db, id)).toHaveLength(2);
    });
  });

  it("writes nothing when nothing changed", async () => {
    await inTestDatabase(async (db) => {
      const { officer, studentId, id } = await setting(db, "9989780009");

      const answer = await correctDisciplinePenalty(
        db,
        officer,
        id,
        1,
        sentOf(studentId),
        MOMENT,
      );

      expect(answer).toEqual({
        ok: true,
        value: expect.objectContaining({ version: 1 }),
      });
      expect(await penaltyLinesOf(db, id)).toHaveLength(1);
    });
  });

  it.each(["not-a-key", "00000000-0000-4000-8000-000000000000"])(
    "refuses a penalty that is not there: %s",
    async (missing) => {
      await inTestDatabase(async (db) => {
        const { officer, studentId } = await setting(db, "9989780010");

        const answer = await correctDisciplinePenalty(
          db,
          officer,
          missing,
          1,
          sentOf(studentId),
          MOMENT,
        );

        expect(answer).toEqual(PENALTY_NOT_FOUND);
      });
    },
  );

  it("moves the semester to repeat of a Berat jenjang pertama with the new Tanggal", async () => {
    await inTestDatabase(async (db) => {
      const { officer, studentId, id } = await setting(db, "9989780011", {
        category: "heavy",
        level: 1,
        socialWorkEndsOn: "7461-06-11",
        savedAt: new Date("7461-03-01T10:00:00+07:00"),
      });
      await db
        .update(students)
        .set({ originAgency: "Instansi Uji", cohortYear: 7460 })
        .where(eq(students.id, studentId));
      expect((await readPenaltyDetail(db, officer, id))?.semester).toBe(1);

      const answer = await correctDisciplinePenalty(
        db,
        officer,
        id,
        1,
        sentOf(studentId, {
          category: "heavy",
          level: "1",
          day: "7461-02-10",
          socialWorkStart: "7461-02-10",
        }),
        new Date("7461-03-02T03:00:00Z"),
      );

      expect(answer.ok).toBe(true);
      expect((await readPenaltyDetail(db, officer, id))?.semester).toBe(2);
    });
  });
});
