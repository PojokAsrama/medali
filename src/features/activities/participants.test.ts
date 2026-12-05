import { describe, expect, it } from "vitest";
import {
  type CohortCount,
  countParticipants,
  isInSemester,
  isMeantByPpks,
  meantCohortYears,
  type ParticipantCounts,
  semestersByPeriod,
} from "./participants";

const ODD_2026 = { startYear: 2026, term: "odd" } as const;
const EVEN_2025 = { startYear: 2025, term: "even" } as const;

const COUNTS: CohortCount[] = [
  { cohortYear: 2026, students: 100 },
  { cohortYear: 2025, students: 90 },
  { cohortYear: 2024, students: 80 },
  { cohortYear: 2022, students: 20 },
  { cohortYear: 2021, students: 3 },
];

/** The counts while no period runs now: every period goes by angkatan. */
const BY_COHORT: ParticipantCounts = { cohorts: COUNTS, running: null };

/** The counts while Ganjil 2026/2027 runs, with the students by own Tahapan. */
const RUNNING_ODD_2026: ParticipantCounts = {
  cohorts: COUNTS,
  running: {
    ...ODD_2026,
    periodId: "odd-2026",
    day: "2026-10-12",
    stages: { 1: 150, 2: 70 },
  },
};

describe("isInSemester", () => {
  it("puts an angkatan in the semester its years since the start give", () => {
    expect(isInSemester(2026, 1, ODD_2026)).toBe(true);
    expect(isInSemester(2025, 3, ODD_2026)).toBe(true);
    expect(isInSemester(2025, 2, EVEN_2025)).toBe(true);
  });

  it("puts it in no other semester", () => {
    expect(isInSemester(2025, 1, ODD_2026)).toBe(false);
    expect(isInSemester(2025, 4, ODD_2026)).toBe(false);
  });

  it("puts an angkatan that starts after the period in no semester, not even semester 1", () => {
    expect(isInSemester(2026, 1, EVEN_2025)).toBe(false);
    expect(isInSemester(2026, 2, EVEN_2025)).toBe(false);
    expect(isInSemester(2027, 1, ODD_2026)).toBe(false);
  });

  it("counts an angkatan past semester 8 as semester 8", () => {
    expect(isInSemester(2023, 8, ODD_2026)).toBe(false);
    expect(isInSemester(2022, 8, { startYear: 2025, term: "even" })).toBe(true);
    expect(isInSemester(2021, 8, ODD_2026)).toBe(true);
  });
});

describe("countParticipants", () => {
  it("counts the students of the angkatan in that semester", () => {
    expect(countParticipants(BY_COHORT, 1, ODD_2026)).toBe(100);
    expect(countParticipants(BY_COHORT, 3, ODD_2026)).toBe(90);
  });

  it("counts nobody for a semester no angkatan is in", () => {
    expect(countParticipants(BY_COHORT, 2, ODD_2026)).toBe(0);
  });

  it("leaves out the students who came after the period of the schedule", () => {
    // In Genap 2025/2026 the angkatan 2025 is in semester 2 and the
    // angkatan 2026 is not there yet.
    expect(countParticipants(BY_COHORT, 2, EVEN_2025)).toBe(90);
    expect(countParticipants(BY_COHORT, 1, EVEN_2025)).toBe(0);
  });

  it("adds up every angkatan that counts as semester 8", () => {
    const late = { startYear: 2028, term: "even" } as const;

    expect(countParticipants(BY_COHORT, 8, late)).toBe(90 + 80 + 20 + 3);
  });

  it("counts the students of the running period by their own Tahapan", () => {
    expect(countParticipants(RUNNING_ODD_2026, 1, ODD_2026)).toBe(150);
    expect(countParticipants(RUNNING_ODD_2026, 2, ODD_2026)).toBe(150);
    expect(countParticipants(RUNNING_ODD_2026, 3, ODD_2026)).toBe(70);
    expect(countParticipants(RUNNING_ODD_2026, 5, ODD_2026)).toBe(0);
  });

  it("counts the students of another period by angkatan while one runs", () => {
    expect(countParticipants(RUNNING_ODD_2026, 2, EVEN_2025)).toBe(90);
  });

  it("counts nobody while no period is known", () => {
    expect(countParticipants(BY_COHORT, 1, null)).toBe(0);
  });
});

describe("meantCohortYears", () => {
  it("gives the angkatan that are in the semester during the period", () => {
    expect(meantCohortYears(COUNTS, 3, ODD_2026)).toEqual([2025]);
    expect(meantCohortYears(COUNTS, 2, EVEN_2025)).toEqual([2025]);
  });

  it("gives every angkatan that has reached the last semester", () => {
    expect(meantCohortYears(COUNTS, 8, EVEN_2025)).toEqual([2022, 2021]);
  });

  it("gives none where no angkatan is in the semester, or was a student yet", () => {
    expect(meantCohortYears(COUNTS, 4, ODD_2026)).toEqual([]);
    expect(meantCohortYears(COUNTS, 1, EVEN_2025)).toEqual([]);
    expect(meantCohortYears([], 1, ODD_2026)).toEqual([]);
  });
});

describe("isMeantByPpks", () => {
  const student = { cohortYear: 2025, stage: 1 };

  it("goes by the student's own Tahapan in the running period", () => {
    expect(isMeantByPpks(student, 1, ODD_2026, ODD_2026)).toBe(true);
    expect(isMeantByPpks(student, 2, ODD_2026, ODD_2026)).toBe(true);
    expect(isMeantByPpks(student, 3, ODD_2026, ODD_2026)).toBe(false);
  });

  it("goes by angkatan in any other period", () => {
    expect(isMeantByPpks(student, 2, EVEN_2025, ODD_2026)).toBe(true);
    expect(isMeantByPpks(student, 1, EVEN_2025, ODD_2026)).toBe(false);
    expect(isMeantByPpks(student, 3, ODD_2026, null)).toBe(true);
  });
});

describe("semestersByPeriod", () => {
  const PERIODS = [
    { id: "odd-2026", ...ODD_2026, startsOn: "2026-08-01" },
    { id: "even-2025", ...EVEN_2025, startsOn: "2026-02-01" },
    { id: "odd-2025", startYear: 2025, term: "odd", startsOn: "2025-08-01" },
  ] as const;
  const DAY = "2026-10-12";

  it("gives both semesters of the student's own Tahapan in the running period, and by angkatan in the others", () => {
    expect(
      semestersByPeriod({ cohortYear: 2025, stage: 1 }, PERIODS, DAY),
    ).toEqual([
      { periodId: "odd-2026", semesters: [1, 2] },
      { periodId: "even-2025", semesters: [2] },
      { periodId: "odd-2025", semesters: [1] },
    ]);
  });

  it("leaves out the periods before the student's angkatan started, but not the running one", () => {
    expect(
      semestersByPeriod({ cohortYear: 2026, stage: 1 }, PERIODS, DAY),
    ).toEqual([{ periodId: "odd-2026", semesters: [1, 2] }]);
    expect(
      semestersByPeriod({ cohortYear: 2027, stage: 1 }, PERIODS, DAY),
    ).toEqual([{ periodId: "odd-2026", semesters: [1, 2] }]);
  });
});
