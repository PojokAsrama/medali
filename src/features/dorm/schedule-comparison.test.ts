import { describe, expect, it } from "vitest";
import { type ActivityInput, parseActivity } from "./activity-input";
import { UNKNOWN_STUDY_PROGRAM } from "./activity-messages";
import { TOO_MANY_DAYS_OFF } from "./days-off-kept";
import {
  compareSchedule,
  type KeptActivity,
  REMOVED_IN_MEDALI,
  TWO_WITH_THE_NAME,
} from "./schedule-comparison";
import type { FileActivity } from "./schedule-file";
import { SENT_ROUTINE } from "./test-activities";

const TODAY = "2026-10-14";

function inputWith(more: Partial<ActivityInput> = {}): ActivityInput {
  const parsed = parseActivity(SENT_ROUTINE);
  if (!parsed.ok) throw new Error(parsed.error);
  return { ...parsed.value, ...more };
}

function kept(more: Partial<KeptActivity> = {}): KeptActivity {
  return {
    id: "kept",
    bamCode: "apel",
    isRemoved: false,
    input: inputWith(),
    ...more,
  };
}

function inFile(
  more: Partial<ActivityInput> = {},
  code = "apel",
): FileActivity {
  const input = inputWith(more);
  return { row: 2, code, name: input.name, read: { ok: true, value: input } };
}

function outcomes(file: FileActivity[], ...activities: KeptActivity[]) {
  const facts = {
    kept: activities,
    studyProgramIds: new Set([1]),
    today: TODAY,
  };
  return compareSchedule(file, facts).map(({ outcome }) => outcome);
}

describe("compareSchedule", () => {
  it("says an activity Medali does not have is new", () => {
    expect(outcomes([inFile()])).toEqual([
      { result: "new", input: inputWith() },
    ]);
  });

  it("says the same for the same values, also when the days are written another way", () => {
    const everyDay = inputWith({
      pattern: "weekly",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
    });

    expect(outcomes([inFile()], kept())).toEqual([{ result: "same" }]);
    expect(outcomes([inFile()], kept({ input: everyDay }))).toEqual([
      { result: "same" },
    ]);
  });

  it("names each change, and keeps what a file does not hold", () => {
    const now = inputWith({
      audience: "women",
      byFloorCommanders: true,
      daysOff: ["2026-10-01", "2026-10-20"],
    });
    const file = inFile({
      name: "Apel baru uji",
      startTime: "06:00",
      audience: "all",
      organiser: "bam",
      daysOff: ["2026-10-21"],
    });

    const [outcome] = outcomes([file], kept({ input: now }));

    expect(outcome).toEqual({
      result: "changed",
      id: "kept",
      hasNewValues: true,
      input: {
        ...now,
        name: "Apel baru uji",
        startTime: "06:00",
        // The day gone by stays, the one to come that left the file goes.
        daysOff: ["2026-10-01", "2026-10-21"],
      },
      changes: [
        {
          what: "Hari dan waktu",
          before: "Setiap hari, 05:30–06:15",
          after: "Setiap hari, 06:00–06:15",
        },
        { what: "Nama", before: "Apel pagi uji", after: "Apel baru uji" },
        {
          what: "Hari tanpa kegiatan",
          before: "20 Okt 2026",
          after: "21 Okt 2026",
        },
      ],
    });
  });

  it("gives the code to the one activity made by form with the name, and shows it as changed", () => {
    const byForm = kept({ bamCode: null });

    expect(outcomes([inFile({ name: "APEL pagi uji" })], byForm)).toMatchObject(
      [{ result: "changed", id: "kept", hasNewValues: true }],
    );
    expect(outcomes([inFile()], byForm)).toMatchObject([
      {
        result: "changed",
        hasNewValues: false,
        changes: [{ what: "Kode BAM", before: "-", after: "apel" }],
      },
    ]);
  });

  it("gives one activity to one code only", () => {
    const file = [inFile(), inFile({}, "apel_2")];

    expect(outcomes(file, kept({ bamCode: null }))).toMatchObject([
      { result: "changed" },
      { result: "new" },
    ]);
  });

  it("skips a name two activities have, and leaves one of another code out of it", () => {
    const first = kept({ bamCode: null });
    const second = kept({ id: "second", bamCode: null });

    expect(outcomes([inFile()], first, second)).toEqual([
      { result: "skipped", reason: TWO_WITH_THE_NAME },
    ]);
    expect(outcomes([inFile()], kept({ bamCode: "lain" }))).toMatchObject([
      { result: "new" },
    ]);
  });

  it("skips one made by form that was removed, unless one with its name is still there", () => {
    const gone = kept({ id: "gone", bamCode: null, isRemoved: true });

    expect(outcomes([inFile()], gone)).toEqual([
      { result: "skipped", reason: REMOVED_IN_MEDALI },
    ]);
    expect(outcomes([inFile()], gone, kept({ bamCode: null }))).toMatchObject([
      { result: "changed", id: "kept" },
    ]);
  });

  it("skips one removed in Medali, one its rows refuse, and one a rule of the form refuses", () => {
    const wrong: FileActivity = {
      ...inFile(),
      read: { ok: false, error: "Salah." },
    };
    const manyDays = Array.from(
      { length: 101 },
      (_, day) => `2${100 + day}-01-01`,
    );

    expect(outcomes([inFile()], kept({ isRemoved: true }))).toEqual([
      { result: "skipped", reason: REMOVED_IN_MEDALI },
    ]);
    expect(outcomes([wrong], kept())).toEqual([
      { result: "skipped", reason: "Salah." },
    ]);
    expect(outcomes([inFile({ daysOff: manyDays })], kept())).toEqual([
      { result: "skipped", reason: TOO_MANY_DAYS_OFF.error },
    ]);
    const program = kept({ input: inputWith({ studyProgramIds: [9] }) });
    expect(outcomes([inFile({ location: "Aula" })], program)).toEqual([
      { result: "skipped", reason: UNKNOWN_STUDY_PROGRAM.error },
    ]);
  });
});
