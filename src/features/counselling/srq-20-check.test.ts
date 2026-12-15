import { describe, expect, it } from "vitest";
import {
  FILL_SRQ_NOTE,
  SRQ_NOTE_TOO_LONG,
  srqUnanswered,
} from "./schedule-words";
import { SRQ_COUNT, SRQ_NOTE_CHARS_MAX } from "./srq-20";
import { checkSrqScreening } from "./srq-20-check";

const ALL_NO = Array.from({ length: SRQ_COUNT }, () => "no");

function answered(yesAt: number[]): string[] {
  return ALL_NO.map((answer, index) =>
    yesAt.includes(index + 1) ? "yes" : answer,
  );
}

describe("checkSrqScreening", () => {
  it("keeps the 20 answers as Y and N in order, and the Keterangan trimmed", () => {
    expect(
      checkSrqScreening(answered([1, 17, 20]), "  Keterangan singkat.  "),
    ).toEqual({
      ok: true,
      value: {
        srqAnswers: "YNNNNNNNNNNNNNNNYNNY",
        srqNote: "Keterangan singkat.",
      },
    });
  });

  it("names the first question left unanswered", () => {
    const sent = [...ALL_NO];
    sent[4] = "";
    sent[9] = "";
    expect(checkSrqScreening(sent, "Ada.")).toEqual({
      ok: false,
      error: srqUnanswered(5),
    });
  });

  it.each([
    ["an answer other than Ya or Tidak", [...ALL_NO.slice(1), "maybe"]],
    ["too few answers", ALL_NO.slice(1)],
    ["too many answers", [...ALL_NO, "no"]],
    ["no list at all", undefined],
  ])("refuses %s", (_, sent) => {
    const checked = checkSrqScreening(sent, "Ada.");
    expect(checked.ok).toBe(false);
  });

  it.each(["", "   ", undefined, 5])(
    "asks for the Keterangan when none is sent: %s",
    (note) => {
      expect(checkSrqScreening(ALL_NO, note)).toEqual({
        ok: false,
        error: FILL_SRQ_NOTE,
      });
    },
  );

  it("takes a Keterangan of 500 words, and refuses one of 501", () => {
    const words = (count: number) => Array(count).fill("kata").join(" \n ");
    expect(checkSrqScreening(ALL_NO, words(500)).ok).toBe(true);
    expect(checkSrqScreening(ALL_NO, words(501))).toEqual({
      ok: false,
      error: SRQ_NOTE_TOO_LONG,
    });
  });

  it("refuses a Keterangan longer than its character limit", () => {
    const long = "a".repeat(SRQ_NOTE_CHARS_MAX + 1);
    expect(checkSrqScreening(ALL_NO, long.slice(1)).ok).toBe(true);
    expect(checkSrqScreening(ALL_NO, long)).toEqual({
      ok: false,
      error: SRQ_NOTE_TOO_LONG,
    });
  });

  it("checks the answers before the Keterangan", () => {
    expect(checkSrqScreening(answered([]).slice(1), "")).toMatchObject({
      ok: false,
      error: srqUnanswered(20),
    });
  });
});
