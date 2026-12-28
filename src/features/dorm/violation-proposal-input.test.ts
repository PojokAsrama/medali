import { describe, expect, it } from "vitest";
import { OWN_RECORD } from "./own-record";
import { NEEDS_PUNISHMENT } from "./violation-input";
import {
  NEEDS_PICKS,
  PICK_NOT_READ,
  parseSchedule,
  proposalKey,
  type SentSchedule,
  TOO_MANY_PICKS,
  withTicks,
} from "./violation-proposal-input";

const COUNT = "0000000a-0000-4000-8000-0000000000c1";
const ANI = "0000000a-0000-4000-8000-0000000000a1";
const BEA = "0000000a-0000-4000-8000-0000000000b1";

function sent(more: Partial<SentSchedule> = {}): SentSchedule {
  const picks = [proposalKey({ countId: COUNT, studentId: ANI })];
  return { picks, punishment: "warning", otherPunishment: "", ...more };
}

/** So many ticks of one count, each of another student. */
function manyPicks(amount: number): string[] {
  return Array.from({ length: amount }, (_, place) => {
    const last = String(place).padStart(12, "0");
    return `${COUNT}/00000000-0000-4000-8000-${last}`;
  });
}

describe("parseSchedule", () => {
  it("reads each tick once, in small letters, with Jenis hukuman", () => {
    const picks = [
      `${COUNT}/${ANI}`,
      `${COUNT}/${ANI}`.toUpperCase(),
      `${COUNT}/${BEA}`,
    ];
    const read = parseSchedule(
      sent({ picks, punishment: "other", otherPunishment: " Menyapu aula " }),
      null,
    );

    expect(read).toEqual({
      ok: true,
      value: {
        picks: [
          { countId: COUNT, studentId: ANI },
          { countId: COUNT, studentId: BEA },
        ],
        punishment: "other",
        otherPunishment: "Menyapu aula",
      },
    });
  });

  it("refuses no tick, and takes 50 but not 51", () => {
    expect(parseSchedule(sent({ picks: [] }), null)).toEqual({
      ok: false,
      error: NEEDS_PICKS,
    });
    expect(parseSchedule(sent({ picks: manyPicks(50) }), null).ok).toBe(true);
    expect(parseSchedule(sent({ picks: manyPicks(51) }), null)).toEqual({
      ok: false,
      error: TOO_MANY_PICKS,
    });
  });

  it.each([
    "",
    COUNT,
    `${COUNT}/`,
    `/${ANI}`,
    `${COUNT}/${ANI}/${BEA}`,
    `${COUNT}/1 or 1=1`,
  ])("refuses the tick %j", (pick) => {
    expect(parseSchedule(sent({ picks: [pick] }), null)).toEqual({
      ok: false,
      error: PICK_NOT_READ,
    });
  });

  it("refuses the account's own mark, also with the key in capitals", () => {
    expect(parseSchedule(sent(), ANI)).toEqual(OWN_RECORD);
    expect(parseSchedule(sent(), ANI.toUpperCase())).toEqual(OWN_RECORD);
    expect(parseSchedule(sent(), BEA).ok).toBe(true);
  });

  it("refuses a Jenis hukuman BAM does not choose, and Hukuman lainnya without its words", () => {
    for (const punishment of ["", "bam_clarification", "denda"]) {
      expect(parseSchedule(sent({ punishment }), null)).toEqual({
        ok: false,
        error: NEEDS_PUNISHMENT,
      });
    }
    expect(parseSchedule(sent({ punishment: "other" }), null).ok).toBe(false);
  });
});

describe("withTicks", () => {
  it("ticks and unticks, and leaves the others and the set before as they are", () => {
    const before = new Set(["a"]);

    expect([...withTicks(before, ["b", "c"], true)]).toEqual(["a", "b", "c"]);
    expect([...withTicks(new Set(["a", "b"]), ["a"], false)]).toEqual(["b"]);
    expect([...before]).toEqual(["a"]);
  });
});
