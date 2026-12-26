import { describe, expect, it } from "vitest";
import { followUpWords } from "./follow-up-words";

describe("followUpWords", () => {
  it("says which follow-up is open and the day it was held", () => {
    const mark = { heldDay: "2026-12-27", closedAt: null };

    expect(followUpWords("direct_action", mark)).toBe(
      "Binsik belum dilaksanakan · Minggu, 27 Des 2026",
    );
  });

  it("says that it is done, with the campus day it was closed", () => {
    // 01:00 on campus on 2 January.
    const closedAt = new Date("2027-01-01T18:00:00Z");

    expect(followUpWords("tks", { heldDay: "2026-12-26", closedAt })).toBe(
      "TKS sudah dilaksanakan · Sabtu, 2 Jan 2027",
    );
  });
});
