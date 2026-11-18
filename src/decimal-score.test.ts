import { describe, expect, it } from "vitest";
import { decimalScoreOf, SCORE_NOT_VALID, shownScore } from "./decimal-score";

describe("decimalScoreOf", () => {
  it.each([
    ["0", 0],
    ["100", 100],
    ["72", 72],
    [" 72 ", 72],
    ["85,25", 85.25],
    ["85.25", 85.25],
    ["72,5", 72.5],
    ["64,99", 64.99],
    ["100,00", 100],
    ["0,01", 0.01],
  ])("reads %j as %d", (typed, score) => {
    expect(decimalScoreOf(typed, 0, 100)).toBe(score);
  });

  it.each([
    "101",
    "-1",
    "100,01",
    "85,255",
    "85.255",
    "85,",
    ",5",
    "85,2,5",
    "85 ,25",
    "abc",
    "",
    "007",
  ])("reads %j as no score", (typed) => {
    expect(decimalScoreOf(typed, 0, 100)).toBeNull();
  });

  it("refuses a score outside the range it is given", () => {
    expect(decimalScoreOf("70,01", 0, 70)).toBeNull();
    expect(decimalScoreOf("70,00", 0, 70)).toBe(70);
  });

  it("says why in the words of the forms", () => {
    expect(SCORE_NOT_VALID).toBe(
      "Skor harus angka 0–100, paling banyak 2 angka di belakang koma.",
    );
  });
});

describe("shownScore", () => {
  it.each([
    [85.25, "85,25"],
    [72.5, "72,50"],
    [80, "80,00"],
    [0, "0,00"],
    [100, "100,00"],
    [84.99, "84,99"],
  ])("writes %d with two decimals as %s", (score, shown) => {
    expect(shownScore(score)).toBe(shown);
  });

  it("writes - for no score", () => {
    expect(shownScore(null)).toBe("-");
  });
});
