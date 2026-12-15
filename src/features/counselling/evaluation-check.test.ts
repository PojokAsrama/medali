import { describe, expect, it } from "vitest";
import { checkEvaluation } from "./evaluation-check";
import { SUGGESTION_TOO_LONG } from "./evaluation-words";

const SCORES = [5, 4, 3, 2, 1, 5, 4, 3, 2];

function words(count: number): string {
  return Array.from({ length: count }, () => "baik").join(" ");
}

describe("checkEvaluation", () => {
  it("takes nine scores of 1 to 5 and Saran/Masukan, trimmed", () => {
    expect(checkEvaluation(SCORES, "  Saran uji.  ")).toEqual({
      ok: true,
      value: { scores: SCORES, suggestion: "Saran uji." },
    });
  });

  it("names every statement left unanswered", () => {
    const scores = [5, null, 3, 2, 0, 5, 4, 3, 2];

    expect(checkEvaluation(scores, "Saran uji.")).toEqual({
      ok: false,
      error: "Belum diisi: pernyataan 2, 5.",
    });
  });

  it("names Saran/Masukan when it is empty or spaces only", () => {
    expect(checkEvaluation(SCORES, "   ")).toEqual({
      ok: false,
      error: "Belum diisi: Saran/Masukan.",
    });
    expect(checkEvaluation(SCORES, undefined)).toEqual({
      ok: false,
      error: "Belum diisi: Saran/Masukan.",
    });
  });

  it("names both the statements and Saran/Masukan when both are missing", () => {
    expect(checkEvaluation(SCORES.slice(0, 8), "")).toEqual({
      ok: false,
      error: "Belum diisi: pernyataan 9 dan Saran/Masukan.",
    });
  });

  it.each([
    ["a score of 0", 0],
    ["a score of 6", 6],
    ["a score with a fraction", 2.5],
    ["a score sent as text", "4"],
  ])("takes %s as no answer", (_name, score) => {
    const scores = [score, ...SCORES.slice(1)];

    expect(checkEvaluation(scores, "Saran uji.")).toEqual({
      ok: false,
      error: "Belum diisi: pernyataan 1.",
    });
  });

  it("refuses more than nine scores, and what is no list", () => {
    expect(checkEvaluation([...SCORES, 3], "Saran uji.").ok).toBe(false);
    expect(checkEvaluation("5,4,3", "Saran uji.").ok).toBe(false);
  });

  it("takes Saran/Masukan of 500 words and refuses 501, naming the limit", () => {
    expect(checkEvaluation(SCORES, words(500)).ok).toBe(true);
    expect(checkEvaluation(SCORES, words(501))).toEqual({
      ok: false,
      error: SUGGESTION_TOO_LONG,
    });
    expect(SUGGESTION_TOO_LONG).toContain("500 kata");
  });

  it("refuses one endless word longer than 6000 characters", () => {
    expect(checkEvaluation(SCORES, "a".repeat(6001))).toEqual({
      ok: false,
      error: SUGGESTION_TOO_LONG,
    });
  });
});
