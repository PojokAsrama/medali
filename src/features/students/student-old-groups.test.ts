// Sample Tahun akademik of this file: 2698 to 2698.
// Sample NIMs of this file: 9900009900 to 9900009999.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { mentorGroupMembers } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { ownerOfMeeting, readOldGroupLines } from "@/mentoring/meeting-owner";
import {
  cancelTestRegroup,
  fixTestRegroup,
} from "@/mentoring/test-regroupings";
import { StudentMentorFact } from "./student-mentor-fact";
import { readStudentOldGroups, shownOldGroup } from "./student-old-groups";
import {
  addTestActor,
  addTestMentorGroup,
  addTestPeriod,
  addTestProgram,
  addTestStudent,
} from "./test-records";

const inTestDatabase = withTestDatabase();

describe("readStudentOldGroups", () => {
  it("names the Kelompok lama of a student with its mentor, until the regrouping is cancelled", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJIKPLAMA");
      const periodId = await addTestPeriod(db, 2698);
      const student = await addTestStudent(db, program, {
        nim: "9900009901",
        name: "Kelompok Lama Uji",
      });
      const mentor = await addTestActor(db, "Lama Uji", ["mentor"]);
      const id = await addTestMentorGroup(db, program, {
        number: 4,
        memberIds: [student],
        mentorId: mentor.id,
      });
      expect(await readStudentOldGroups(db, student)).toEqual([]);
      const regrouping = await fixTestRegroup(db, {
        periodId,
        day: "2698-10-01",
        by: mentor.id,
        old: { [id]: 1 },
        formed: [],
      });

      expect(await readStudentOldGroups(db, student)).toEqual([
        {
          id,
          studyProgramId: program,
          stage: 1,
          entryPath: "regular",
          number: 4,
          name: null,
          programCode: "UJIKPLAMA",
          mentor: "Lama Uji",
          regroupedOn: "2698-10-01",
        },
      ]);
      await cancelTestRegroup(db, regrouping, mentor.id);
      expect(await readStudentOldGroups(db, student)).toEqual([]);
    });
  });
});

describe("the order of two Kelompok lama", () => {
  it("is that in which they became old, also when the first regrouping is fixed again last", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJIKPLAMA");
      const periodId = await addTestPeriod(db, 2698);
      const student = await addTestStudent(db, program, {
        nim: "9900009902",
        name: "Kelompok Lama Dua Uji",
      });
      const by = (await addTestActor(db, "Lama Uji", ["mentor"])).id;
      const addGroup = (number: number, memberIds: string[]) =>
        addTestMentorGroup(db, program, { number, memberIds, mentorId: by });
      const [first, second] = [
        await addGroup(1, [student]),
        await addGroup(2, []),
      ];
      const fixed = { periodId, day: "2698-10-01", by };
      await fixTestRegroup(db, {
        ...fixed,
        round: 2,
        old: { [first]: 1 },
        formed: [second],
      });
      await db
        .insert(mentorGroupMembers)
        .values({ groupId: second, studentId: student });
      // "Perombakan ke-1" was cancelled in between, and is fixed again.
      await fixTestRegroup(db, {
        ...fixed,
        round: 1,
        old: { [second]: 3 },
        formed: [],
      });

      const lines = await readOldGroupLines(db, [student], periodId);
      const shown = await readStudentOldGroups(db, student);

      expect(lines.map((line) => line.groupId)).toEqual([first, second]);
      expect(ownerOfMeeting(lines, 1)).toBe(first);
      expect(shown.map((group) => group.id)).toEqual([second, first]);
    });
  });
});

describe("StudentMentorFact with a Kelompok lama", () => {
  const OLD = {
    id: "g",
    studyProgramId: 1,
    stage: 1,
    entryPath: "regular",
    number: 4,
    name: null,
    programCode: "UJI",
    mentor: "Lama Uji, M.Si.",
    regroupedOn: "2026-10-01",
  } as const;

  it("names the group, its mentor and until when", () => {
    const html = renderToStaticMarkup(
      StudentMentorFact({ group: null, oldGroups: [shownOldGroup(OLD)] }),
    );

    expect(html).toContain(
      "Kelompok lama KP T1-UJI-04, diasuh Lama Uji, M.Si. sampai 1 Okt 2026.",
    );
    expect(html).not.toContain("<a ");
  });

  it("links its page for a reader who may open it", () => {
    const html = renderToStaticMarkup(
      StudentMentorFact({
        group: null,
        oldGroups: [{ ...shownOldGroup(OLD), address: "/kelompok/g" }],
      }),
    );

    expect(html).toContain('href="/kelompok/g"');
  });
});
