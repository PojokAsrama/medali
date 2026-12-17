import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/db/connect";
import { NO_FILTERS } from "./student-list-address";
import { readStudentList } from "./student-list-reads";

/**
 * Each read stands for its questions to the database. Its round is one
 * more than the last round that had ended when it was asked, so reads
 * asked together share a round.
 */
const rounds = vi.hoisted(() => {
  const ended: number[] = [];
  const of: Record<string, number> = {};
  function read<T>(name: string, answer: T): () => Promise<T> {
    return async () => {
      const round = 1 + Math.max(0, ...ended);
      of[name] = round;
      await new Promise((done) => setTimeout(done, 1));
      ended.push(round);
      return answer;
    };
  }
  return { of, read };
});

vi.mock("@/db/study-programs", () => ({
  listStudyPrograms: rounds.read("programs", []),
}));
vi.mock("./running-period-now", () => ({
  runningPeriodNow: rounds.read("period", null),
}));
vi.mock("./student-list", () => ({
  listCohortYears: rounds.read("cohortYears", []),
  listStudents: rounds.read("page", {
    students: [{ id: "student-1" }],
    matching: 1,
    page: 1,
  }),
}));
vi.mock("./student-choice-counts", () => ({
  countChoices: rounds.read("counts", {}),
}));
vi.mock("./student-list-scores", () => ({
  scoreFilterOf: rounds.read("scoreFilter", undefined),
  readListScores: rounds.read("scores", new Map()),
}));

describe("readStudentList", () => {
  it("asks the database in three rounds, each read in the first round it can", async () => {
    await readStudentList(
      {} as Database,
      { kind: "all" },
      { filters: NO_FILTERS, page: 1, detailId: null },
      "2026-12-06",
      rounds.read("sanctions", new Map()),
    );

    expect(rounds.of).toEqual({
      cohortYears: 1,
      programs: 1,
      period: 1,
      scoreFilter: 1,
      page: 2,
      counts: 2,
      scores: 3,
      sanctions: 3,
    });
  });
});
