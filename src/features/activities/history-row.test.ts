import { describe, expect, it } from "vitest";
import { historyRowOf } from "./history-row";
import {
  TEST_AFTER_SEMESTER as AFTER_SEMESTER,
  TEST_SEMESTERS,
  TEST_SENT_PHOTO,
  TEST_STUDENT_SCHEDULE,
} from "./test-student-schedules";

/** Held on 13 October, with photos taken until the end of 14 October. */
const SCHEDULE = TEST_STUDENT_SCHEDULE;
const UPLOAD_OPEN = "2026-10-14";
const ABSENT = "2026-10-15";
/** The last day of Ganjil 2026, the semester of the schedule. */
const LAST_CLARIFICATION_DAY = "2027-01-31";

describe("historyRowOf", () => {
  it("shows a schedule that still takes a photo, with its last upload day and nothing to clarify", () => {
    expect(historyRowOf(SCHEDULE, UPLOAD_OPEN, null, TEST_SEMESTERS)).toEqual({
      id: SCHEDULE.id,
      days: "13 Okt 2026",
      name: "Latihan dasar kepemimpinan organisasi",
      isRequired: true,
      status: "not_sent",
      uploadUntil: "14 Okt 2026",
      note: "",
      clarification: {
        badge: null,
        note: "",
        file: null,
        removed: null,
        action: null,
      },
    });
  });

  it("offers a clarification once the student is absent, up to the last day of its semester", () => {
    const absent = historyRowOf(SCHEDULE, ABSENT, null, TEST_SEMESTERS);
    const lastDay = historyRowOf(
      SCHEDULE,
      LAST_CLARIFICATION_DAY,
      null,
      TEST_SEMESTERS,
    );
    const after = historyRowOf(SCHEDULE, AFTER_SEMESTER, null, TEST_SEMESTERS);

    expect(absent).toMatchObject({ status: "absent", uploadUntil: null });
    expect(absent.clarification.action).toBe("ask");
    expect(lastDay.clarification.action).toBe("ask");
    expect(after.clarification.action).toBe("closed");
  });

  it("shows a rejected photo with its reason as Keterangan, and offers a clarification", () => {
    const rejected = {
      ...SCHEDULE,
      attendance: {
        ...TEST_SENT_PHOTO,
        status: "rejected",
        note: "Foto buram",
      },
    } as const;

    expect(historyRowOf(rejected, ABSENT, null, TEST_SEMESTERS)).toMatchObject({
      status: "rejected",
      note: "Foto buram",
      clarification: { badge: null, note: "", action: "ask" },
    });
  });

  it("shows the attendance an accepted clarification gave, with its Keterangan and the badge", () => {
    const accepted = {
      ...SCHEDULE,
      attendance: {
        status: "dispensation",
        note: "Klarifikasi: Sakit",
        sentAt: null,
      },
    } as const;
    const newest = {
      status: "accepted",
      note: "",
      file: null,
      removed: null,
    } as const;

    expect(
      historyRowOf(accepted, ABSENT, newest, TEST_SEMESTERS),
    ).toMatchObject({
      status: "dispensation",
      note: "Klarifikasi: Sakit",
      clarification: { badge: "accepted", note: "", action: null },
    });
  });

  it("shows a rejected clarification with its note and its file, and a second try while the time is open", () => {
    const file = {
      clarificationId: "00000000-0000-4000-8000-0000000000d1",
      name: "surat-keterangan.pdf",
    };
    const newest = {
      status: "rejected",
      note: "Surat tidak terbaca.",
      file,
      removed: null,
    } as const;

    expect(
      historyRowOf(SCHEDULE, ABSENT, newest, TEST_SEMESTERS).clarification,
    ).toEqual({
      badge: "rejected",
      note: "Surat tidak terbaca.",
      file,
      removed: null,
      action: "ask_again",
    });
  });
});
