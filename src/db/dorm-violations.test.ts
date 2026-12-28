// Sample Tahun akademik of this file: 3150 to 3150.
// Sample NIMs of this file: 9982010000 to 9982010099.
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "./connect";
import {
  academicPeriods,
  accounts,
  dormActivities,
  dormAttendanceCounts,
  dormViolationAppeals,
  dormViolationChanges,
  dormViolations,
  dormViolationTypes,
  students,
  studyPrograms,
} from "./schema";
import { withTestDatabase } from "./test-database";
import { brokeUniqueRule } from "./unique-violation";

const inTestDatabase = withTestDatabase();

// 21:00 on campus on 12 October 3150, the day of the violations below.
const ANNOUNCED = new Date("3150-10-12T14:00:00Z");
const ENTERED = new Date("3150-10-12T12:00:00Z");

interface Records {
  accountId: string;
  studentId: string;
}

async function addRecords(db: Database): Promise<Records> {
  const [account] = await db
    .insert(accounts)
    .values({ name: "Akun Uji Tabel Pelanggaran" })
    .returning();
  const [program] = await db
    .insert(studyPrograms)
    .values({ name: "Prodi Uji Tabel Pelanggaran", code: "UJITABELPEL" })
    .returning();
  await db.insert(academicPeriods).values({
    startYear: 3150,
    term: "odd",
    startsOn: "3150-08-01",
    endsOn: "3151-01-31",
  });
  if (!account || !program) throw new Error("The records were not added.");
  const [student] = await db
    .insert(students)
    .values({
      nim: "9982010001",
      name: "Mahasiswa Uji Tabel Pelanggaran",
      studyProgramId: program.id,
      entryPath: "regular",
      sex: "female",
      cohortYear: 3150,
    })
    .returning();
  if (!student) throw new Error("The student was not added.");
  return { accountId: account.id, studentId: student.id };
}

function addViolation(
  db: Database,
  of: Records,
  more: Partial<typeof dormViolations.$inferInsert> = {},
) {
  return db
    .insert(dormViolations)
    .values({
      batchId: crypto.randomUUID(),
      studentId: of.studentId,
      dorm: "dana_rakca",
      day: "3150-10-12",
      reason: "Terlambat apel pagi",
      punishment: "warning",
      announcedAt: ANNOUNCED,
      enteredBy: of.accountId,
      enteredAt: ENTERED,
      ...more,
    })
    .returning();
}

/** In a transaction of its own, so a refusal does not end the check's. */
function inOwnStep<Answer>(db: Database, step: (tx: Database) => Answer) {
  return db.transaction(async (tx) => step(tx));
}

async function addLogLine(db: Database): Promise<{ id: string; of: string }> {
  const records = await addRecords(db);
  const [violation] = await addViolation(db, records);
  if (!violation) throw new Error("The violation was not added.");
  const [line] = await db
    .insert(dormViolationChanges)
    .values({
      violationId: violation.id,
      changedBy: records.accountId,
      action: "entered",
    })
    .returning();
  if (!line) throw new Error("The log line was not added.");
  return { id: line.id, of: violation.id };
}

/** A count of an activity on the day of the violations. */
async function addCount(db: Database, by: string): Promise<string> {
  const [activity] = await db
    .insert(dormActivities)
    .values({ changedAt: ENTERED, changedBy: by })
    .returning();
  if (!activity) throw new Error("The activity was not added.");
  const [count] = await db
    .insert(dormAttendanceCounts)
    .values({
      activityId: activity.id,
      day: "3150-10-12",
      savedBy: by,
      savedAt: ENTERED,
    })
    .returning();
  if (!count) throw new Error("The count was not added.");
  return count.id;
}

describe("a dorm violation", () => {
  it("is kept once for a resident and the count it was scheduled from, but for a cancelled one", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const attendanceCountId = await addCount(db, records.accountId);
      const cancelled = {
        cancelledBy: records.accountId,
        cancelledAt: ENTERED,
      };

      await addViolation(db, records, { attendanceCountId, ...cancelled });
      await addViolation(db, records, { attendanceCountId });
      const again = inOwnStep(db, (tx) =>
        addViolation(tx, records, { attendanceCountId }),
      );

      await expect(again).rejects.toSatisfy((error) =>
        brokeUniqueRule(error, "dorm_violations_one_per_attendance"),
      );
      // One recorded by hand names no count, and is not held to it.
      await addViolation(db, records);
      await addViolation(db, records);
      expect(await db.select().from(dormViolations)).toHaveLength(4);
    });
  });

  it("is refused a reason under 3 or over 200 letters", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      for (const reason of ["ab", "a".repeat(201)]) {
        await expect(
          inOwnStep(db, (tx) => addViolation(tx, records, { reason })),
        ).rejects.toThrow();
      }
      await expect(
        addViolation(db, records, { reason: "abc" }),
      ).resolves.toHaveLength(1);
    });
  });

  it("takes a reason up to 525 letters only for Klarifikasi ke BAM", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const punishment = "bam_clarification";

      await expect(
        inOwnStep(db, (tx) =>
          addViolation(tx, records, { punishment, reason: "a".repeat(526) }),
        ),
      ).rejects.toThrow();
      await expect(
        inOwnStep(db, (tx) =>
          addViolation(tx, records, { reason: "a".repeat(525) }),
        ),
      ).rejects.toThrow();
      await expect(
        addViolation(db, records, { punishment, reason: "a".repeat(525) }),
      ).resolves.toHaveLength(1);
    });
  });

  it("says what Hukuman lainnya is, and holds no such words for another punishment", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      await expect(
        inOwnStep(db, (tx) =>
          addViolation(tx, records, { punishment: "other" }),
        ),
      ).rejects.toThrow();
      await expect(
        inOwnStep(db, (tx) =>
          addViolation(tx, records, { otherPunishment: "Menyapu aula" }),
        ),
      ).rejects.toThrow();
      await expect(
        addViolation(db, records, {
          punishment: "other",
          otherPunishment: "Menyapu aula",
        }),
      ).resolves.toHaveLength(1);
    });
  });

  it("is refused an announcement on a campus day before the violation", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      // 23:59 on campus on 11 October 3150.
      const dayBefore = new Date("3150-10-11T16:59:00Z");

      await expect(
        inOwnStep(db, (tx) =>
          addViolation(tx, records, {
            announcedAt: dayBefore,
            enteredAt: dayBefore,
            day: "3150-10-12",
          }),
        ),
      ).rejects.toThrow();
      // 00:00 on campus on 12 October 3150.
      const sameDay = new Date("3150-10-11T17:00:00Z");
      await expect(
        addViolation(db, records, { announcedAt: sameDay, enteredAt: sameDay }),
      ).resolves.toHaveLength(1);
    });
  });

  it("is refused a violation day after the day it was recorded", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      await expect(
        inOwnStep(db, (tx) => addViolation(tx, records, { day: "3150-10-13" })),
      ).rejects.toThrow();
    });
  });

  it("is cancelled only with who and when together, and only before its announcement", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const before = new Date(ANNOUNCED.getTime() - 1000);

      await expect(
        inOwnStep(db, (tx) =>
          addViolation(tx, records, { cancelledAt: before }),
        ),
      ).rejects.toThrow();
      await expect(
        inOwnStep(db, (tx) =>
          addViolation(tx, records, {
            cancelledAt: ANNOUNCED,
            cancelledBy: records.accountId,
          }),
        ),
      ).rejects.toThrow();
      await expect(
        addViolation(db, records, {
          cancelledAt: before,
          cancelledBy: records.accountId,
        }),
      ).resolves.toHaveLength(1);
    });
  });

  it("cannot be deleted once it has a log line", async () => {
    await inTestDatabase(async (db) => {
      const line = await addLogLine(db);
      const removal = db
        .delete(dormViolations)
        .where(eq(dormViolations.id, line.of));
      await expect(removal).rejects.toThrow();
    });
  });
});

describe("the type and points of a dorm violation", () => {
  async function typeOfHewan(db: Database): Promise<string> {
    const [type] = await db
      .select({ id: dormViolationTypes.id })
      .from(dormViolationTypes)
      .where(eq(dormViolationTypes.name, "Membawa hewan peliharaan"));
    if (!type) throw new Error("The starting list has no such type.");
    return type.id;
  }

  it("is Belum berjenis with 0 points when nothing is given", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      const [added] = await addViolation(db, records);

      expect(added?.typeId).toBeNull();
      expect(added?.points).toBe(0);
    });
  });

  it("holds points only with a type, from 1 to 1000", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const typeId = await typeOfHewan(db);

      for (const more of [
        { points: 5 },
        { typeId, points: 0 },
        { typeId, points: 1001 },
      ]) {
        await expect(
          inOwnStep(db, (tx) => addViolation(tx, records, more)),
        ).rejects.toThrow();
      }
      await expect(
        addViolation(db, records, { typeId, points: 15 }),
      ).resolves.toHaveLength(1);
    });
  });

  it("logs a type picked with the type and its points, and no other line with them", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const typeId = await typeOfHewan(db);
      const [violation] = await addViolation(db, records);
      if (!violation) throw new Error("The violation was not added.");
      const line = {
        violationId: violation.id,
        changedBy: records.accountId,
      };

      for (const wrong of [
        { action: "typed" as const },
        { action: "typed" as const, typeId },
        { action: "entered" as const, typeId, points: 15 },
      ]) {
        await expect(
          inOwnStep(db, (tx) =>
            tx.insert(dormViolationChanges).values({ ...line, ...wrong }),
          ),
        ).rejects.toThrow();
      }
      await expect(
        db
          .insert(dormViolationChanges)
          .values({ ...line, action: "typed", typeId, points: 15 })
          .returning(),
      ).resolves.toHaveLength(1);
    });
  });
});

describe("the log of dorm violations", () => {
  it("refuses to change a line", async () => {
    await inTestDatabase(async (db) => {
      const line = await addLogLine(db);
      const change = db
        .update(dormViolationChanges)
        .set({ action: "cancelled" })
        .where(eq(dormViolationChanges.id, line.id));
      await expect(change).rejects.toThrow();
    });
  });

  it("refuses to delete a line", async () => {
    await inTestDatabase(async (db) => {
      const line = await addLogLine(db);
      const removal = db
        .delete(dormViolationChanges)
        .where(eq(dormViolationChanges.id, line.id));
      await expect(removal).rejects.toThrow();
    });
  });

  it("refuses to be emptied", async () => {
    await inTestDatabase(async (db) => {
      await addLogLine(db);
      await expect(
        db.execute(sql`truncate dorm_violation_changes`),
      ).rejects.toThrow();
    });
  });
});

function addAppeal(
  db: Database,
  violationId: string,
  more: Partial<typeof dormViolationAppeals.$inferInsert> = {},
) {
  return db
    .insert(dormViolationAppeals)
    .values({
      violationId,
      reason: "Saya sedang izin resmi pada jam itu.",
      sentAt: ANNOUNCED,
      ...more,
    })
    .returning();
}

async function addAnnounced(db: Database): Promise<Records & { id: string }> {
  const records = await addRecords(db);
  const [violation] = await addViolation(db, records);
  if (!violation) throw new Error("The violation was not added.");
  return { ...records, id: violation.id };
}

describe("an appeal of a dorm violation", () => {
  it("is one per violation", async () => {
    await inTestDatabase(async (db) => {
      const violation = await addAnnounced(db);

      await expect(addAppeal(db, violation.id)).resolves.toHaveLength(1);
      await expect(addAppeal(db, violation.id)).rejects.toThrow();
    });
  });

  it("is refused a reason under 15 or over 500 letters", async () => {
    await inTestDatabase(async (db) => {
      const violation = await addAnnounced(db);

      for (const reason of ["a".repeat(14), "a".repeat(501)]) {
        await expect(
          inOwnStep(db, (tx) => addAppeal(tx, violation.id, { reason })),
        ).rejects.toThrow();
      }
      await expect(
        addAppeal(db, violation.id, { reason: "a".repeat(15) }),
      ).resolves.toHaveLength(1);
    });
  });

  it("names its proof whole or not at all", async () => {
    await inTestDatabase(async (db) => {
      const violation = await addAnnounced(db);

      await expect(
        inOwnStep(db, (tx) =>
          addAppeal(tx, violation.id, { fileName: "bukti.pdf" }),
        ),
      ).rejects.toThrow();
      await expect(
        inOwnStep(db, (tx) =>
          addAppeal(tx, violation.id, { fileKey: "dorm-violation-appeals/a" }),
        ),
      ).rejects.toThrow();
      await expect(
        addAppeal(db, violation.id, {
          fileName: "bukti.pdf",
          fileContentType: "application/pdf",
          fileSize: 1000,
        }),
      ).resolves.toHaveLength(1);
    });
  });

  it("is decided only with who and when, and rejected only with a note", async () => {
    await inTestDatabase(async (db) => {
      const violation = await addAnnounced(db);
      const by = violation.accountId;
      const decided = { decidedBy: by, decidedAt: ANNOUNCED };

      await expect(
        inOwnStep(db, (tx) =>
          addAppeal(tx, violation.id, { status: "accepted" }),
        ),
      ).rejects.toThrow();
      await expect(
        inOwnStep(db, (tx) => addAppeal(tx, violation.id, decided)),
      ).rejects.toThrow();
      await expect(
        inOwnStep(db, (tx) =>
          addAppeal(tx, violation.id, { ...decided, status: "rejected" }),
        ),
      ).rejects.toThrow();
      await expect(
        addAppeal(db, violation.id, {
          ...decided,
          status: "rejected",
          decisionNote: "Tidak ada izin tercatat.",
        }),
      ).resolves.toHaveLength(1);
    });
  });
});

/** A reduction four hours after the announcement, by `by`. */
function reducedBy(by: string) {
  return {
    reducedBy: by,
    reducedAt: new Date(ANNOUNCED.getTime() + 4 * 60 * 60 * 1000),
    reductionReason: "Terbukti sedang izin resmi.",
  };
}

describe("a reduction of a dorm violation", () => {
  it("keeps the reason, who and when together", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const whole = reducedBy(records.accountId);

      for (const part of [
        { reducedAt: whole.reducedAt },
        { reducedBy: whole.reducedBy, reducedAt: whole.reducedAt },
        { reductionReason: whole.reductionReason },
      ]) {
        await expect(
          inOwnStep(db, (tx) => addViolation(tx, records, part)),
        ).rejects.toThrow();
      }
      await expect(addViolation(db, records, whole)).resolves.toHaveLength(1);
    });
  });

  it("is refused a reason under 5 or over 500 letters", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const whole = reducedBy(records.accountId);

      for (const reductionReason of ["a".repeat(4), "a".repeat(501)]) {
        await expect(
          inOwnStep(db, (tx) =>
            addViolation(tx, records, { ...whole, reductionReason }),
          ),
        ).rejects.toThrow();
      }
      await expect(
        addViolation(db, records, { ...whole, reductionReason: "a".repeat(5) }),
      ).resolves.toHaveLength(1);
    });
  });

  it("is refused before the announcement and on a cancelled violation", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const whole = reducedBy(records.accountId);
      const before = new Date(ANNOUNCED.getTime() - 1000);

      await expect(
        inOwnStep(db, (tx) =>
          addViolation(tx, records, { ...whole, reducedAt: before }),
        ),
      ).rejects.toThrow();
      await expect(
        inOwnStep(db, (tx) =>
          addViolation(tx, records, {
            ...whole,
            cancelledAt: before,
            cancelledBy: records.accountId,
          }),
        ),
      ).rejects.toThrow();
    });
  });

  it("is undone by taking the mark away, and the violation stays", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const [violation] = await addViolation(
        db,
        records,
        reducedBy(records.accountId),
      );
      if (!violation) throw new Error("The violation was not added.");

      const [undone] = await db
        .update(dormViolations)
        .set({ reducedBy: null, reducedAt: null, reductionReason: "" })
        .where(eq(dormViolations.id, violation.id))
        .returning();

      expect(undone).toMatchObject({ id: violation.id, reducedAt: null });
    });
  });
});

function removedBy(by: string) {
  return {
    removedBy: by,
    removedAt: new Date(ANNOUNCED.getTime() + 60 * 60 * 1000),
    removalReason: "Salah memilih mahasiswa.",
  };
}

describe("a removal of a dorm violation", () => {
  it("keeps the reason, who and when together", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const whole = removedBy(records.accountId);

      for (const part of [
        { removedAt: whole.removedAt },
        { removedBy: whole.removedBy, removedAt: whole.removedAt },
        { removalReason: whole.removalReason },
      ]) {
        await expect(
          inOwnStep(db, (tx) => addViolation(tx, records, part)),
        ).rejects.toThrow();
      }
      await expect(addViolation(db, records, whole)).resolves.toHaveLength(1);
    });
  });

  it("is refused a reason under 5 or over 500 letters", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const whole = removedBy(records.accountId);

      for (const removalReason of ["a".repeat(4), "a".repeat(501)]) {
        await expect(
          inOwnStep(db, (tx) =>
            addViolation(tx, records, { ...whole, removalReason }),
          ),
        ).rejects.toThrow();
      }
      await expect(
        addViolation(db, records, { ...whole, removalReason: "a".repeat(5) }),
      ).resolves.toHaveLength(1);
    });
  });

  it("is refused before the announcement, on a cancelled violation and on a reduced one", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const whole = removedBy(records.accountId);
      const before = new Date(ANNOUNCED.getTime() - 1000);

      for (const more of [
        { removedAt: before },
        { cancelledAt: before, cancelledBy: records.accountId },
        reducedBy(records.accountId),
      ]) {
        await expect(
          inOwnStep(db, (tx) =>
            addViolation(tx, records, { ...whole, ...more }),
          ),
        ).rejects.toThrow();
      }
    });
  });
});
