// Sample Tahun akademik of this file: 2360 to 2361.
import { inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "@/db/connect";
import { activitySchedules } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestMeeting } from "@/mentoring/test-meetings";
import {
  readStudentActivities,
  type StudentActivities,
} from "./student-activities";
import {
  addTestActivity,
  addTestActor,
  addTestAttendance,
  addTestClarification,
  addTestMentorGroup,
  addTestPeriods,
  addTestProgram,
  addTestSchedule,
  addTestStudentAccount,
  type TestStudentAccount,
} from "./test-records";

/*
 * This file's own sample values: the Tahun akademik 2360 and 2361, the
 * program UJIKEGIATANMHS and the NIMs 9972100000 to 9972100099.
 */

const inTestDatabase = withTestDatabase();

const TODAY = "2361-10-13";
/** Ten in the morning on campus. */
const NOW = new Date("2361-10-13T03:00:00Z");

interface Records {
  staffId: string;
  /** An activity of semester 3, which the student is in during Ganjil 2361. */
  activityId: string;
  /** Ganjil 2361/2362, which runs today. */
  periodId: string;
  programId: number;
  /** A student of angkatan 2360. */
  student: TestStudentAccount;
}

async function addRecords(db: Database): Promise<Records> {
  const staff = await addTestActor(db, "Pegawai Uji Kegiatan Mhs", [
    "upk_staff",
  ]);
  const activityId = await addTestActivity(db, staff.id);
  const periods = await addTestPeriods(db, 2361);
  const programId = await addTestProgram(db, "UJIKEGIATANMHS");
  const student = await addTestStudentAccount(db, programId, {
    nim: "9972100001",
    name: "Mahasiswa Uji Kegiatan",
    cohortYear: 2360,
  });
  return {
    staffId: staff.id,
    activityId,
    periodId: periods.oddId,
    programId,
    student,
  };
}

/** A schedule of one morning, a number of days from today. */
function scheduleIn(records: Records, days: number) {
  return {
    activityId: records.activityId,
    academicPeriodId: records.periodId,
    changedBy: records.staffId,
    startsOn: daysAfter(TODAY, days),
  };
}

/** A group of the student's angkatan, held by the staff account. */
function addGroupOf(
  db: Database,
  records: Records,
  memberIds: string[],
  number = 1,
): Promise<string> {
  return addTestMentorGroup(db, {
    studyProgramId: records.programId,
    cohortYear: 2360,
    number,
    mentorId: records.staffId,
    memberIds,
  });
}

/** A meeting of a group in the running period, saved by the staff account. */
function meetingOf(records: Records, groupId: string, number: number) {
  return {
    groupId,
    periodId: records.periodId,
    number,
    savedBy: records.staffId,
  };
}

async function shownTo(
  db: Database,
  account: TestStudentAccount,
  page = 1,
  keepsFiles = true,
): Promise<StudentActivities> {
  const answer = await readStudentActivities(
    db,
    account,
    NOW,
    page,
    keepsFiles,
  );
  if (answer.kind !== "found") throw new Error("The student was refused.");
  return answer.activities;
}

function idsOf(schedules: { id: string }[]): string[] {
  return schedules.map((schedule) => schedule.id);
}

describe("readStudentActivities", () => {
  it("refuses an account without the right, and a student account with no student record", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const staff = {
        ...records.student,
        roles: ["upk_staff", "head_of_unit"] as const,
      };
      const nobody = { ...records.student, studentId: null };

      expect(await readStudentActivities(db, staff, NOW, 1, true)).toEqual({
        kind: "refused",
      });
      expect(await readStudentActivities(db, nobody, NOW, 1, true)).toEqual({
        kind: "refused",
      });
    });
  });

  it("shows as running the schedules that wait for their hour today or still take photos", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const open = await addTestSchedule(db, scheduleIn(records, 0));
      const laterToday = await addTestSchedule(db, {
        ...scheduleIn(records, 0),
        startTime: "13:00",
        endTime: "15:00",
      });
      const stillOpen = await addTestSchedule(db, {
        ...scheduleIn(records, -3),
        uploadUnit: "week",
      });
      await addTestSchedule(db, scheduleIn(records, -3));
      await addTestSchedule(db, scheduleIn(records, 1));

      const { current, semester } = await shownTo(db, records.student);

      expect(idsOf(current).sort()).toEqual(
        [open, laterToday, stillOpen].sort(),
      );
      expect(semester).toBe(3);
    });
  });

  it("shows only schedules meant for the student: not a removed one, not one of another semester, not one of their semester in another period", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const earlier = await addTestPeriods(db, 2360);
      const firstSemester = await addTestActivity(db, records.staffId, {
        semester: 1,
        name: "Kegiatan uji semester satu",
      });
      const own = await addTestSchedule(db, scheduleIn(records, 0));
      await addTestSchedule(db, {
        ...scheduleIn(records, 0),
        deletedAt: NOW,
        deletedBy: records.staffId,
      });
      await addTestSchedule(db, {
        ...scheduleIn(records, 0),
        activityId: firstSemester,
      });
      const asFirstYear = await addTestSchedule(db, {
        ...scheduleIn(records, -380),
        activityId: firstSemester,
        academicPeriodId: earlier.oddId,
      });
      await addTestSchedule(db, {
        ...scheduleIn(records, -380),
        academicPeriodId: earlier.oddId,
      });

      const shown = await shownTo(db, records.student);

      expect(idsOf(shown.current)).toEqual([own]);
      expect(idsOf(shown.history.schedules)).toEqual([asFirstYear]);
      expect(shown.coming).toEqual([]);
    });
  });

  it("shows the next five schedules, the earliest first", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const added: string[] = [];
      for (const days of [6, 5, 4, 3, 2, 1]) {
        added.push(await addTestSchedule(db, scheduleIn(records, days)));
      }

      const { coming } = await shownTo(db, records.student);

      expect(idsOf(coming)).toEqual(added.reverse().slice(0, 5));
    });
  });

  it("shows the history 20 a page, the newest first, and the last page when asked for one beyond it", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const added: string[] = [];
      for (let days = 1; days <= 21; days += 1) {
        added.push(await addTestSchedule(db, scheduleIn(records, -days)));
      }

      const first = await shownTo(db, records.student, 1);
      const beyond = await shownTo(db, records.student, 9);

      expect(idsOf(first.history.schedules)).toEqual(added.slice(0, 20));
      expect(first.history).toMatchObject({ matching: 21, page: 1 });
      expect(idsOf(beyond.history.schedules)).toEqual(added.slice(20));
      expect(beyond.history).toMatchObject({ matching: 21, page: 2 });
    });
  });

  it("shows the student their own newest clarification for a schedule of the history, and never another student's", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { staffId, student } = records;
      const { studentId } = student;
      const other = await addTestStudentAccount(db, records.programId, {
        nim: "9972100003",
        name: "Mahasiswa Uji Lain Klar",
        cohortYear: 2360,
      });
      const askedAgain = await addTestSchedule(db, scheduleIn(records, -5));
      const othersOnly = await addTestSchedule(db, scheduleIn(records, -6));
      await addTestClarification(db, staffId, {
        scheduleId: askedAgain,
        studentId,
        status: "rejected",
        note: "Surat tidak terbaca.",
        sentAt: new Date("2361-10-10T03:00:00Z"),
      });
      await addTestClarification(db, staffId, {
        scheduleId: askedAgain,
        studentId,
        status: "submitted",
        sentAt: new Date("2361-10-11T03:00:00Z"),
      });
      await addTestClarification(db, staffId, {
        scheduleId: othersOnly,
        studentId: other.studentId,
        status: "accepted",
      });

      const { clarifications } = await shownTo(db, student);

      expect(clarifications).toEqual({
        [askedAgain]: {
          status: "submitted",
          note: "",
          file: null,
          removed: null,
        },
      });
    });
  });

  it("names the file of the student's newest clarification where it is kept, and none where no file is kept or this place has no file storage", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { staffId, student } = records;
      const { studentId } = student;
      const withFile = await addTestSchedule(db, scheduleIn(records, -5));
      const withoutFile = await addTestSchedule(db, scheduleIn(records, -6));
      await addTestClarification(db, staffId, {
        scheduleId: withFile,
        studentId,
        status: "rejected",
        fileKey: "attendance-clarifications/uji-riwayat-lama.pdf",
        fileName: "surat-lama.pdf",
        sentAt: new Date("2361-10-10T03:00:00Z"),
      });
      const newest = await addTestClarification(db, staffId, {
        scheduleId: withFile,
        studentId,
        status: "submitted",
        fileKey: "attendance-clarifications/uji-riwayat-baru.pdf",
        fileName: "surat-baru.pdf",
        sentAt: new Date("2361-10-11T03:00:00Z"),
      });
      await addTestClarification(db, staffId, {
        scheduleId: withoutFile,
        studentId,
        status: "accepted",
      });

      const kept = await shownTo(db, student);
      const notKept = await shownTo(db, student, 1, false);

      expect(kept.clarifications).toEqual({
        [withFile]: {
          status: "submitted",
          note: "",
          file: { clarificationId: newest, name: "surat-baru.pdf" },
          removed: null,
        },
        [withoutFile]: {
          status: "accepted",
          note: "",
          file: null,
          removed: null,
        },
      });
      expect(notKept.clarifications[withFile]?.file).toBeNull();
    });
  });

  it("says when the file of the student's clarification was removed as old proof, and offers it no more", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { staffId, student } = records;
      const scheduleId = await addTestSchedule(db, scheduleIn(records, -5));
      await addTestClarification(db, staffId, {
        scheduleId,
        studentId: student.studentId,
        status: "rejected",
        fileKey: "attendance-clarifications/uji-riwayat-dihapus.pdf",
        fileRemovedAt: new Date("2362-04-01T03:00:00Z"),
      });

      const { clarifications } = await shownTo(db, student);

      expect(clarifications[scheduleId]).toMatchObject({
        file: null,
        removed: "Berkas sudah dihapus pada 1 Apr 2362.",
      });
    });
  });

  it("says the file of the student's clarification was removed once it was decided", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { staffId, student } = records;
      const scheduleId = await addTestSchedule(db, scheduleIn(records, -5));
      await addTestClarification(db, staffId, {
        scheduleId,
        studentId: student.studentId,
        status: "accepted",
        fileKey: null,
        fileRemovedAt: new Date("2362-04-01T03:00:00Z"),
        fileRemovedFor: "clarification_decided",
      });

      const { clarifications } = await shownTo(db, student);

      expect(clarifications[scheduleId]).toMatchObject({
        file: null,
        removed: "Lampiran dihapus setelah klarifikasi diputuskan",
      });
    });
  });

  it("shows the student their own newest attendance, and never another student's", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { staffId, student } = records;
      const other = await addTestStudentAccount(db, records.programId, {
        nim: "9972100002",
        name: "Mahasiswa Uji Lain",
        cohortYear: 2360,
      });
      const resent = await addTestSchedule(db, scheduleIn(records, -1));
      const notSent = await addTestSchedule(db, scheduleIn(records, -2));
      await addTestAttendance(db, staffId, {
        scheduleId: resent,
        studentId: student.studentId,
        status: "rejected",
        note: "Foto buram",
        sentAt: new Date("2361-10-12T05:00:00Z"),
      });
      await addTestAttendance(db, staffId, {
        scheduleId: resent,
        studentId: student.studentId,
        status: "waiting",
        sentAt: new Date("2361-10-12T06:00:00Z"),
      });
      await addTestAttendance(db, staffId, {
        scheduleId: notSent,
        studentId: other.studentId,
        status: "valid",
      });

      const { history } = await shownTo(db, student);

      expect(history.schedules.map(({ attendance }) => attendance)).toEqual([
        {
          status: "waiting",
          note: "",
          sentAt: new Date("2361-10-12T06:00:00Z"),
        },
        null,
      ]);
    });
  });

  it("counts the numbers over the running period only, without a removed schedule", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { staffId, student } = records;
      const earlier = await addTestPeriods(db, 2360);
      const firstSemester = await addTestActivity(db, staffId, {
        semester: 1,
        name: "Kegiatan uji semester satu",
      });
      const attend = (scheduleId: string, status: "valid" | "waiting") =>
        addTestAttendance(db, staffId, {
          scheduleId,
          studentId: student.studentId,
          status,
        });
      const attended = await addTestSchedule(db, scheduleIn(records, -10));
      await addTestSchedule(db, scheduleIn(records, -9));
      const waiting = await addTestSchedule(db, scheduleIn(records, -8));
      const excused = await addTestSchedule(db, scheduleIn(records, -7));
      const removed = await addTestSchedule(db, {
        ...scheduleIn(records, -6),
        deletedAt: NOW,
        deletedBy: staffId,
      });
      const lastYear = await addTestSchedule(db, {
        ...scheduleIn(records, -380),
        activityId: firstSemester,
        academicPeriodId: earlier.oddId,
      });
      await attend(attended, "valid");
      await attend(waiting, "waiting");
      await attend(removed, "valid");
      await attend(lastYear, "valid");
      await addTestAttendance(db, staffId, {
        scheduleId: excused,
        studentId: student.studentId,
        status: "dispensation",
        sentAt: null,
      });

      const shown = await shownTo(db, student);

      expect(shown.score.activities).toEqual({ attended: 1, counted: 3 });
      expect(shown.waiting).toBe(1);
      expect(shown.dispensations).toBe(1);
    });
  });

  it("counts nothing of a schedule moved to dates that have not started, and counts it again once moved back", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { staffId, student } = records;
      const statuses = ["valid", "waiting", "dispensation"] as const;
      const ids: string[] = [];
      for (const status of statuses) {
        const id = await addTestSchedule(db, scheduleIn(records, -10));
        await addTestAttendance(db, staffId, {
          scheduleId: id,
          studentId: student.studentId,
          status,
        });
        ids.push(id);
      }
      const moveTo = (days: number) =>
        db
          .update(activitySchedules)
          .set({
            startsOn: daysAfter(TODAY, days),
            endsOn: daysAfter(TODAY, days),
          })
          .where(inArray(activitySchedules.id, ids));

      await moveTo(3);
      const moved = await shownTo(db, student);
      await moveTo(-10);
      const back = await shownTo(db, student);

      expect(moved.score.activities).toEqual({ attended: 0, counted: 0 });
      expect(moved.waiting).toBe(0);
      expect(moved.dispensations).toBe(0);
      expect(idsOf(moved.coming).sort()).toEqual([...ids].sort());
      expect(back.score.activities).toEqual({ attended: 1, counted: 2 });
      expect(back.waiting).toBe(1);
      expect(back.dispensations).toBe(1);
    });
  });

  it("counts nothing of a schedule moved to a period in which the student is in another semester, and counts it again once moved back", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { staffId, student } = records;
      const earlier = await addTestPeriods(db, 2360);
      const valid = await addTestSchedule(db, scheduleIn(records, -10));
      const waiting = await addTestSchedule(db, scheduleIn(records, -9));
      for (const [scheduleId, status] of [
        [valid, "valid"],
        [waiting, "waiting"],
      ] as const) {
        await addTestAttendance(db, staffId, {
          scheduleId,
          studentId: student.studentId,
          status,
        });
      }
      const moveTo = (academicPeriodId: string, days: number) =>
        db
          .update(activitySchedules)
          .set({
            academicPeriodId,
            startsOn: daysAfter(TODAY, days),
            endsOn: daysAfter(TODAY, days),
          })
          .where(inArray(activitySchedules.id, [valid, waiting]));

      await moveTo(earlier.oddId, -380);
      const moved = await shownTo(db, student);
      await moveTo(records.periodId, -10);
      const back = await shownTo(db, student);

      expect(moved.score.activities).toEqual({ attended: 0, counted: 0 });
      expect(moved.waiting).toBe(0);
      expect(moved.history.schedules).toEqual([]);
      expect(back.score.activities).toEqual({ attended: 1, counted: 2 });
      expect(back.waiting).toBe(1);
    });
  });

  it("counts the student's own marks at the saved meetings of the running period: Hadir attended, Alpa not, Izin and Sakit as dispensations", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { student } = records;
      const groupId = await addGroupOf(db, records, [student.studentId]);
      const marks = ["present", "absent", "excused", "sick"] as const;
      for (const [index, mark] of marks.entries()) {
        await addTestMeeting(db, meetingOf(records, groupId, index + 1), {
          [student.studentId]: mark,
        });
      }

      const shown = await shownTo(db, student);

      expect(shown.score.meetings).toEqual({ attended: 1, counted: 2 });
      expect(shown.dispensations).toBe(2);
    });
  });

  it("counts no meeting whose saved list does not hold the student", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const other = await addTestStudentAccount(db, records.programId, {
        nim: "9972100004",
        name: "Mahasiswa Uji Lain Temu",
        cohortYear: 2360,
      });
      const groupId = await addGroupOf(db, records, [
        records.student.studentId,
        other.studentId,
      ]);
      await addTestMeeting(db, meetingOf(records, groupId, 1), {
        [other.studentId]: "present",
      });

      const shown = await shownTo(db, records.student);

      expect(shown.score.meetings).toEqual({ attended: 0, counted: 0 });
      expect(shown.dispensations).toBe(0);
    });
  });

  it("counts the meetings of both groups of a student who moved, each once", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { studentId } = records.student;
      const left = await addGroupOf(db, records, [], 1);
      const joined = await addGroupOf(db, records, [studentId], 2);
      await addTestMeeting(db, meetingOf(records, left, 1), {
        [studentId]: "present",
      });
      await addTestMeeting(db, meetingOf(records, joined, 1), {
        [studentId]: "absent",
      });
      await addTestMeeting(db, meetingOf(records, joined, 2), {
        [studentId]: "present",
      });

      const shown = await shownTo(db, records.student);

      expect(shown.score.meetings).toEqual({ attended: 2, counted: 3 });
    });
  });

  it("counts only the meetings of the running period", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { studentId } = records.student;
      const earlier = await addTestPeriods(db, 2360);
      const groupId = await addGroupOf(db, records, [studentId]);
      await addTestMeeting(
        db,
        { ...meetingOf(records, groupId, 1), periodId: earlier.oddId },
        { [studentId]: "present" },
      );
      await addTestMeeting(db, meetingOf(records, groupId, 1), {
        [studentId]: "absent",
      });

      const shown = await shownTo(db, records.student);

      expect(shown.score.meetings).toEqual({ attended: 0, counted: 1 });
    });
  });

  it("shows a student who is not Aktif no activity: they take part in none", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const onLeave = await addTestStudentAccount(db, records.programId, {
        nim: "9972100003",
        name: "Mahasiswa Uji Cuti",
        cohortYear: 2360,
        status: "on_leave",
      });
      await addTestSchedule(db, scheduleIn(records, 0));
      await addTestSchedule(db, scheduleIn(records, -5));
      await addTestSchedule(db, scheduleIn(records, 5));
      const groupId = await addGroupOf(db, records, [onLeave.studentId]);
      await addTestMeeting(db, meetingOf(records, groupId, 1), {
        [onLeave.studentId]: "present",
      });
      await addTestMeeting(db, meetingOf(records, groupId, 2), {
        [onLeave.studentId]: "sick",
      });

      const shown = await shownTo(db, onLeave);

      expect(shown.current).toEqual([]);
      expect(shown.coming).toEqual([]);
      expect(shown.history.matching).toBe(0);
      expect(shown.score).toEqual({
        activities: { attended: 0, counted: 0 },
        meetings: { attended: 0, counted: 0 },
      });
      expect(shown.dispensations).toBe(0);
    });
  });
});
