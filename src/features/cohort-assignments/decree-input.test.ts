import { describe, expect, it } from "vitest";
import {
  ASK_FOR_DAY,
  ASK_FOR_NUMBER,
  ASK_FOR_REASON,
  DECREE_NUMBER_MAX,
  decreeStepOf,
  parseDecree,
  REASON_MAX,
  wholeDecree,
  wholeRegrouping,
} from "./decree-input";
import { NOT_UNDERSTOOD } from "./refusals";

const PERIOD = "33333333-3333-4333-8333-333333333333";

const SENT = {
  stage: "1",
  periodId: PERIOD,
  round: "0",
  version: "3",
  decreeNumber: "  KEP-12/UJI/2026 ",
  effectiveOn: "2026-09-01",
  reason: "",
};

describe("parseDecree", () => {
  it("takes the number without the blanks around it, and the day", () => {
    expect(parseDecree(SENT)).toEqual({
      ok: true,
      value: {
        stage: 1,
        periodId: PERIOD,
        round: 0,
        version: 3,
        decreeNumber: "KEP-12/UJI/2026",
        effectiveOn: "2026-09-01",
      },
    });
  });

  it("takes both fields empty, as not filled yet", () => {
    const parsed = parseDecree({ ...SENT, decreeNumber: " ", effectiveOn: "" });

    expect(parsed).toMatchObject({
      ok: true,
      value: { decreeNumber: null, effectiveOn: null },
    });
  });

  it("refuses a number that is too long", () => {
    const decreeNumber = "K".repeat(DECREE_NUMBER_MAX + 1);

    expect(parseDecree({ ...SENT, decreeNumber }).ok).toBe(false);
  });

  it.each(["1 Sep 2026", "2026-02-30", "1999-12-31", "2102-01-01"])(
    "refuses the day '%s'",
    (effectiveOn) => {
      expect(parseDecree({ ...SENT, effectiveOn }).ok).toBe(false);
    },
  );

  it("refuses a form that names no draft", () => {
    expect(parseDecree({ ...SENT, version: "" })).toEqual(NOT_UNDERSTOOD);
    expect(parseDecree({ ...SENT, stage: "x" })).toEqual(NOT_UNDERSTOOD);
  });
});

describe("parseDecree of a regrouping", () => {
  const REGROUPING = { ...SENT, round: "1", reason: " Kelas berubah. " };

  it("takes the reason and the number, and never a day", () => {
    expect(parseDecree(REGROUPING)).toMatchObject({
      ok: true,
      value: {
        round: 1,
        decreeNumber: "KEP-12/UJI/2026",
        effectiveOn: null,
        reason: "Kelas berubah.",
      },
    });
  });

  it("refuses a reason that is too long", () => {
    const reason = "A".repeat(REASON_MAX + 1);

    expect(parseDecree({ ...REGROUPING, reason }).ok).toBe(false);
  });
});

describe("wholeRegrouping", () => {
  const WHOLE = { decreeNumber: "KEP-12/UJI/2026", reason: "Kelas berubah." };

  it("gives both when they are filled, and asks for the one that is not", () => {
    expect(wholeRegrouping(WHOLE)).toEqual({ ok: true, value: WHOLE });
    expect(wholeRegrouping({ ...WHOLE, reason: " " })).toEqual({
      ok: false,
      error: ASK_FOR_REASON,
    });
    expect(wholeRegrouping({ ...WHOLE, decreeNumber: null })).toEqual({
      ok: false,
      error: ASK_FOR_NUMBER,
    });
  });
});

describe("decreeStepOf", () => {
  it("takes the three steps of the form, and nothing else", () => {
    expect(decreeStepOf("save")).toBe("save");
    expect(decreeStepOf("submit")).toBe("submit");
    expect(decreeStepOf("fix")).toBe("fix");
    expect(decreeStepOf("cancel")).toBe(null);
    expect(decreeStepOf("")).toBe(null);
  });
});

describe("wholeDecree", () => {
  const WHOLE = { decreeNumber: "KEP-12/UJI/2026", effectiveOn: "2026-09-01" };

  it("gives the decree when the number and the day are filled", () => {
    expect(wholeDecree(WHOLE)).toEqual({ ok: true, value: WHOLE });
  });

  it.each([null, "", "   "])("asks for the number when it is '%s'", (sent) => {
    expect(wholeDecree({ ...WHOLE, decreeNumber: sent })).toEqual({
      ok: false,
      error: ASK_FOR_NUMBER,
    });
  });

  it.each([null, ""])("asks for the day when it is '%s'", (sent) => {
    expect(wholeDecree({ ...WHOLE, effectiveOn: sent })).toEqual({
      ok: false,
      error: ASK_FOR_DAY,
    });
  });
});
