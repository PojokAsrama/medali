// Sample Tahun akademik of this file: 2460 to 2460.
import { eq, sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  accounts,
  dormCompanions,
  dormResidentChoices,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { readDormDay } from "./dorm-day";
import { DORM_IDS, type DormId } from "./dorms";
import {
  dormInSql,
  livesIn,
  roomDormInSql,
  takesRoomIn,
  usualDormInSql,
} from "./resident-condition";
import { dormOf } from "./resident-rule";
import { addTestProgram, addTestStudent } from "./test-records";

const inTestDatabase = withTestDatabase();

/** The period the checks run in. */
const ODD_2460 = {
  startYear: 2460,
  term: "odd",
  startsOn: "2460-08-01",
  endsOn: "2461-01-31",
} as const;
const DAY = "2460-10-12";

const STATUSES = ["active", "on_leave", "inactive"] as const;
const PATHS = ["regular", "transfer"] as const;
const SEXES = ["female", "male"] as const;
/**
 * Each Tahapan a student may be in, first or second in it, set before the
 * period began: Penanaman second moves on to Penumbuhan in it.
 */
const PLACES = [
  { stage: 1, semesterInStage: 1 },
  { stage: 1, semesterInStage: 2 },
  { stage: 2, semesterInStage: 1 },
  { stage: 4, semesterInStage: 2 },
];
const SET_BEFORE = "2460-07-01";
const YES_NO = [false, true];

/** The dorm a kakak pendamping of each jenis kelamin serves. */
function servedBy(sex: "female" | "male"): "dana_rakca" | "cipta_bakti" {
  return sex === "female" ? "cipta_bakti" : "dana_rakca";
}

type NewStudent = Omit<typeof students.$inferInsert, "studyProgramId">;

/** One student for every mix of what the rule looks at. */
function everyKindOfStudent(): NewStudent[] {
  const kinds: NewStudent[] = [];
  for (const status of STATUSES) {
    for (const entryPath of PATHS) {
      for (const sex of SEXES) {
        for (const entered of PLACES) {
          for (const isInternational of YES_NO) {
            for (const isSeedling of YES_NO) {
              const place = String(kinds.length).padStart(4, "0");
              kinds.push({
                nim: `992226${place}`,
                name: `Mahasiswa Uji ${place}`,
                status,
                entryPath,
                sex,
                cohortYear: 2460,
                ...entered,
                semester: entered.stage * 2,
                semesterSetOn: SET_BEFORE,
                isInternational,
                isSeedling,
              });
            }
          }
        }
      }
    }
  }
  return kinds;
}

/** Every choice made by hand, and none. */
const CHOICES: Array<{ dorm: DormId | null } | null> = [
  null,
  { dorm: null },
  ...DORM_IDS.map((dorm) => ({ dorm })),
];

/** One student for every mix of what the rule looks at and every choice. */
function everyKindWithEveryChoice() {
  const mixes: Array<{ kind: NewStudent; chosen: (typeof CHOICES)[number] }> =
    [];
  for (const kind of everyKindOfStudent()) {
    for (const chosen of CHOICES) {
      const place = String(mixes.length).padStart(5, "0");
      const nim = `99223${place}`;
      mixes.push({ kind: { ...kind, nim, name: `Uji ${place}` }, chosen });
    }
  }
  return mixes;
}

/** An account that a choice made by hand may name. */
async function addChooser(db: Database): Promise<string> {
  const [account] = await db
    .insert(accounts)
    .values({ name: "Pengelola Uji" })
    .returning({ id: accounts.id });
  if (!account) throw new Error("The account was not added.");
  return account.id;
}

describe("the dorm rule in the database", () => {
  it("reads each student's kept Tahapan, and counts no academic periods for each student", () => {
    const dialect = new PgDialect();
    for (const rule of [
      dormInSql("2460-10-12"),
      usualDormInSql("2460-10-12"),
      roomDormInSql("2460-10-12"),
    ]) {
      const text = dialect.sqlToQuery(rule).sql;
      expect(text).not.toContain("academic_periods");
      expect(text).toContain('"students"."stage"');
    }
  });
});

describe("dormInSql", () => {
  it("gives every kind of student the dorm the rule gives", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values(ODD_2460);
      const studyProgramId = await addTestProgram(db, "Prodi Uji Asrama B");
      const kinds = everyKindOfStudent();
      await db
        .insert(students)
        .values(kinds.map((kind) => ({ ...kind, studyProgramId })));
      const dormDay = await readDormDay(db, DAY);

      const rows = await db
        .select({
          student: students,
          stage: students.stage,
          dorm: dormInSql(dormDay),
        })
        .from(students)
        .where(eq(students.studyProgramId, studyProgramId));

      expect(rows).toHaveLength(kinds.length);
      for (const { student, stage, dorm } of rows) {
        expect(dorm).toBe(dormOf(student, stage, null, null));
      }
    });
  });

  it("gives every kind of kakak pendamping the dorm the rule gives", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values(ODD_2460);
      const studyProgramId = await addTestProgram(db, "Prodi Uji Asrama B");
      const kinds = everyKindOfStudent();
      const added = await db
        .insert(students)
        .values(kinds.map((kind) => ({ ...kind, studyProgramId })))
        .returning();
      // Every other one Aktif: a duty stopped with Nonaktifkan counts not.
      const duties = added.map((student, place) => ({
        studentId: student.id,
        dorm: servedBy(student.sex),
        isActive: place % 2 === 0,
      }));
      await db.insert(dormCompanions).values(duties);
      const dormDay = await readDormDay(db, DAY);

      const rows = await db
        .select({
          student: students,
          isActive: dormCompanions.isActive,
          stage: students.stage,
          dorm: dormInSql(dormDay),
        })
        .from(students)
        .innerJoin(dormCompanions, eq(dormCompanions.studentId, students.id))
        .where(eq(students.studyProgramId, studyProgramId));

      expect(rows).toHaveLength(kinds.length);
      for (const { student, isActive, stage, dorm } of rows) {
        const served = isActive ? servedBy(student.sex) : null;
        expect(dorm).toBe(dormOf(student, stage, served, null));
      }
    });
  });

  it("gives every kind of student with a choice made by hand, kakak pendamping or not, the dorm the rule gives", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values(ODD_2460);
      const studyProgramId = await addTestProgram(db, "Prodi Uji Asrama B");
      const setBy = await addChooser(db);
      const mixes = everyKindWithEveryChoice();
      const added = await db
        .insert(students)
        .values(mixes.map(({ kind }) => ({ ...kind, studyProgramId })))
        .returning();
      const chosenRows = added.flatMap((student, place) => {
        const chosen = mixes[place]?.chosen;
        if (chosen === undefined || chosen === null) return [];
        const setAt = new Date();
        return [{ studentId: student.id, dorm: chosen.dorm, setBy, setAt }];
      });
      await db.insert(dormResidentChoices).values(chosenRows);
      // Every third one Aktif kakak pendamping, every third one stopped.
      const duties = added.flatMap((student, place) => {
        if (place % 3 === 2) return [];
        const isActive = place % 3 === 0;
        return [
          { studentId: student.id, dorm: servedBy(student.sex), isActive },
        ];
      });
      await db.insert(dormCompanions).values(duties);
      const dormDay = await readDormDay(db, DAY);

      const rows = await db
        .select({
          student: students,
          stage: students.stage,
          dorm: dormInSql(dormDay),
        })
        .from(students)
        .where(eq(students.studyProgramId, studyProgramId));

      expect(rows).toHaveLength(mixes.length);
      const placeOf = new Map(
        added.map((student, place) => [student.id, place]),
      );
      for (const { student, stage, dorm } of rows) {
        const place = placeOf.get(student.id) ?? -1;
        const served = place % 3 === 0 ? servedBy(student.sex) : null;
        const chosen = mixes[place]?.chosen ?? null;
        expect(dorm).toBe(dormOf(student, stage, served, chosen));
      }
    });
  });

  it("gives a removed student no dorm", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const id = await addTestStudent(db, program, {
        nim: "9922260001",
        name: "Uji A",
        deletedAt: new Date(),
      });

      const [row] = await db
        .select({ dorm: dormInSql(DAY) })
        .from(students)
        .where(eq(students.id, id));

      expect(row?.dorm).toBeNull();
    });
  });

  it("gives a Reguler student no dorm while no academic period runs", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const id = await addTestStudent(db, program, {
        nim: "9922260001",
        name: "Uji A",
      });

      const [row] = await db
        .select({ dorm: dormInSql(null) })
        .from(students)
        .where(eq(students.id, id));

      expect(row?.dorm).toBeNull();
    });
  });

  it("puts Internasional and Pembibitan students in Tahapan Penanaman in Dana Rakca or Cipta Bakti", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const man = await addTestStudent(db, program, {
        nim: "9922260001",
        name: "Uji A",
        sex: "male",
        isInternational: true,
      });
      const woman = await addTestStudent(db, program, {
        nim: "9922260002",
        name: "Uji B",
        isSeedling: true,
      });

      const rows = await db
        .select({ id: students.id, dorm: dormInSql(DAY) })
        .from(students)
        .where(eq(students.studyProgramId, program));
      const dormOfRow = new Map(rows.map((row) => [row.id, row.dorm]));

      expect(dormOfRow.get(man)).toBe("dana_rakca");
      expect(dormOfRow.get(woman)).toBe("cipta_bakti");
    });
  });

  it("keeps Internasional and Pembibitan students in Wismantara while no academic period runs", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const man = await addTestStudent(db, program, {
        nim: "9922260001",
        name: "Uji A",
        sex: "male",
        isSeedling: true,
      });
      const woman = await addTestStudent(db, program, {
        nim: "9922260002",
        name: "Uji B",
        isInternational: true,
      });

      const rows = await db
        .select({ id: students.id, dorm: dormInSql(null) })
        .from(students)
        .where(eq(students.studyProgramId, program));
      const dormOfRow = new Map(rows.map((row) => [row.id, row.dorm]));

      expect(dormOfRow.get(man)).toBe("wismantara_putra");
      expect(dormOfRow.get(woman)).toBe("wismantara_putri");
    });
  });
});

describe("livesIn", () => {
  it("finds only the residents of the dorm asked for", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const woman = await addTestStudent(db, program, {
        nim: "9922260001",
        name: "Uji A",
      });
      const man = await addTestStudent(db, program, {
        nim: "9922260002",
        name: "Uji B",
        sex: "male",
      });

      const found = await db
        .select({ id: students.id })
        .from(students)
        .where(livesIn("cipta_bakti", DAY));

      const ids = found.map((row) => row.id);
      expect(ids).toContain(woman);
      expect(ids).not.toContain(man);
    });
  });
});

/** A Reguler woman in Penumbuhan, who lives in no dorm by the usual rule. */
async function addSenior(db: Database, program: number, nim: string) {
  return addTestStudent(db, program, {
    nim,
    name: "Uji Kakak",
    cohortYear: 2025,
    semester: 3,
    stage: 2,
  });
}

async function dormsOf(db: Database, id: string) {
  const [row] = await db
    .select({
      dorm: dormInSql(DAY),
      usual: usualDormInSql(DAY),
      livesThere: livesIn("cipta_bakti", DAY),
      takesRoom: sql`coalesce(${takesRoomIn("cipta_bakti", DAY)}, false)`,
    })
    .from(students)
    .where(eq(students.id, id));
  return row;
}

describe("a kakak pendamping", () => {
  it("lives in the dorm they serve while the duty is Aktif, but takes no place in its rooms as a resident", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const id = await addSenior(db, program, "9922260101");
      await db
        .insert(dormCompanions)
        .values({ studentId: id, dorm: "cipta_bakti" });

      expect(await dormsOf(db, id)).toEqual({
        dorm: "cipta_bakti",
        usual: null,
        livesThere: true,
        takesRoom: false,
      });
    });
  });

  it("who lives in Wismantara lives in the dorm they serve only", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const id = await addTestStudent(db, program, {
        nim: "9922260102",
        name: "Uji Kakak",
        cohortYear: 2025,
        stage: 2,
        isInternational: true,
      });
      await db
        .insert(dormCompanions)
        .values({ studentId: id, dorm: "cipta_bakti" });

      expect(await dormsOf(db, id)).toEqual({
        dorm: "cipta_bakti",
        usual: "wismantara_putri",
        livesThere: true,
        takesRoom: false,
      });
    });
  });

  it("follows the usual rule again once the duty is stopped", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const id = await addSenior(db, program, "9922260103");
      await db
        .insert(dormCompanions)
        .values({ studentId: id, dorm: "cipta_bakti", isActive: false });

      expect((await dormsOf(db, id))?.dorm).toBeNull();
    });
  });

  it.each(["on_leave", "inactive"] as const)(
    "follows the usual rule again once their status is %s",
    async (status) => {
      await inTestDatabase(async (db) => {
        const program = await addTestProgram(db, "Prodi Uji Asrama B");
        const id = await addSenior(db, program, "9922260104");
        await db
          .insert(dormCompanions)
          .values({ studentId: id, dorm: "cipta_bakti" });
        await db.update(students).set({ status }).where(eq(students.id, id));

        expect((await dormsOf(db, id))?.dorm).toBeNull();
      });
    },
  );
});

describe("a choice made by hand", () => {
  it("puts a student in the rooms of the dorm chosen", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const id = await addSenior(db, program, "9922260201");
      const setBy = await addChooser(db);
      await db.insert(dormResidentChoices).values({
        studentId: id,
        dorm: "cipta_bakti",
        setBy,
        setAt: new Date(),
      });

      expect(await dormsOf(db, id)).toEqual({
        dorm: "cipta_bakti",
        usual: null,
        livesThere: true,
        takesRoom: true,
      });
    });
  });

  it("takes a student of the usual rule out of the dorm and its rooms", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Asrama B");
      const id = await addTestStudent(db, program, {
        nim: "9922260202",
        name: "Uji Non Asrama",
      });
      const setBy = await addChooser(db);
      await db
        .insert(dormResidentChoices)
        .values({ studentId: id, dorm: null, setBy, setAt: new Date() });

      expect(await dormsOf(db, id)).toEqual({
        dorm: null,
        usual: "cipta_bakti",
        livesThere: null,
        takesRoom: false,
      });
    });
  });
});
