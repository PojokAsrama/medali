import { describe, expect, it } from "vitest";
import { recapOf } from "./evaluation-recap-rules";

const ALL_FOUR = [4, 4, 4, 4, 4, 4, 4, 4, 4];

describe("recapOf", () => {
  it("shows nothing but the count while fewer than 3 evaluations are sent", () => {
    const two = [
      { scores: ALL_FOUR, suggestion: "B" },
      { scores: ALL_FOUR, suggestion: "A" },
    ];

    expect(recapOf(two)).toEqual({ count: 2, shown: null });
    expect(recapOf([])).toEqual({ count: 0, shown: null });
  });

  it("gives each statement its average and how many answered 1 to 5, from 3 evaluations on", () => {
    const recap = recapOf([
      { scores: [1, 4, 4, 4, 4, 4, 4, 4, 4], suggestion: "B" },
      { scores: [2, 4, 4, 4, 4, 4, 4, 4, 4], suggestion: "C" },
      { scores: [5, 4, 4, 4, 4, 4, 4, 4, 5], suggestion: "A" },
    ]);

    expect(recap.count).toBe(3);
    expect(recap.shown?.statements).toHaveLength(9);
    expect(recap.shown?.statements[0]).toEqual({
      average: 8 / 3,
      counts: [1, 1, 0, 0, 1],
    });
    expect(recap.shown?.statements[1]).toEqual({
      average: 4,
      counts: [0, 0, 0, 3, 0],
    });
    expect(recap.shown?.statements[8]).toEqual({
      average: 13 / 3,
      counts: [0, 0, 0, 2, 1],
    });
  });

  it("lists Saran/Masukan by their words, so their order tells nothing of who sent which or when", () => {
    const recap = recapOf([
      { scores: ALL_FOUR, suggestion: "Cukup baik." },
      { scores: ALL_FOUR, suggestion: "Antrean lama." },
      { scores: ALL_FOUR, suggestion: "Bagus." },
    ]);

    expect(recap.shown?.suggestions).toEqual([
      "Antrean lama.",
      "Bagus.",
      "Cukup baik.",
    ]);
  });
});
