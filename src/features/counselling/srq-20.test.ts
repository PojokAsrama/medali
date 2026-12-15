import { describe, expect, it } from "vitest";
import {
  SRQ_COUNT,
  SRQ_QUESTIONS,
  srqAnswersOf,
  srqScore,
  thinksOfEndingLife,
  wordCount,
} from "./srq-20";

describe("the SRQ-20 questions", () => {
  it("are 20, with question 17 about ending one's life", () => {
    expect(SRQ_COUNT).toBe(20);
    expect(SRQ_QUESTIONS[16]).toBe(
      "Apakah Anda mempunyai pikiran untuk mengakhiri hidup?",
    );
  });
});

describe("srqAnswersOf", () => {
  it("reads Y as Ya and N as Tidak, in order", () => {
    expect(srqAnswersOf("YNNY")).toEqual([true, false, false, true]);
  });
});

describe("srqScore", () => {
  it.each([
    ["N".repeat(20), 0],
    ["YNNNYNNNYNNNNNNNYNNN", 4],
    ["Y".repeat(20), 20],
  ])("counts the Ya answers of %s as %i", (kept, score) => {
    expect(srqScore(kept)).toBe(score);
  });
});

describe("thinksOfEndingLife", () => {
  it("is true only with Ya to question 17", () => {
    const yesAt17 = `${"N".repeat(16)}Y${"N".repeat(3)}`;
    expect(thinksOfEndingLife(yesAt17)).toBe(true);
    const noAt17 = `${"Y".repeat(16)}N${"Y".repeat(3)}`;
    expect(thinksOfEndingLife(noAt17)).toBe(false);
  });
});

describe("wordCount", () => {
  it.each([
    ["", 0],
    ["   ", 0],
    ["satu", 1],
    ["  satu dua\n\ttiga  ", 3],
  ])("counts the words of %j as %i", (text, count) => {
    expect(wordCount(text)).toBe(count);
  });
});
