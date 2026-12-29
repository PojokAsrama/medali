import { describe, expect, it } from "vitest";
import {
  ALREADY_OVER,
  DESCRIPTION_TOO_LONG,
  ENDS_BEFORE_START,
  NO_AUDIENCE,
  NO_CATEGORY,
  NO_DAYS,
  NO_TITLE,
  type PosterFields,
  parseNewPoster,
  parsePoster,
  TITLE_TOO_LONG,
  UNKNOWN_AUDIENCE,
} from "./poster-input";

const SENT: PosterFields = {
  title: "  Jujur   itu keren ",
  category: "character_campaign",
  description: "Baris satu\r\nBaris dua ",
  startsOn: "2026-12-07",
  endsOn: "2026-12-13",
  audience: "all",
  cohortYears: [],
  studyProgramIds: [],
};

describe("parsePoster", () => {
  it("reads the fields, with the spaces around the texts left out", () => {
    expect(parsePoster(SENT)).toEqual({
      ok: true,
      value: {
        title: "Jujur itu keren",
        category: "character_campaign",
        description: "Baris satu\nBaris dua",
        startsOn: "2026-12-07",
        endsOn: "2026-12-13",
        cohortYears: [],
        studyProgramIds: [],
      },
    });
  });

  it("reads the angkatan and prodi ticked, each once and in order", () => {
    const parsed = parsePoster({
      ...SENT,
      audience: "some",
      cohortYears: ["2025", "2024", "2025"],
      studyProgramIds: ["12", "3"],
    });

    expect(parsed).toMatchObject({
      ok: true,
      value: { cohortYears: [2024, 2025], studyProgramIds: [3, 12] },
    });
  });

  it("leaves out what stayed ticked under Semua mahasiswa", () => {
    const parsed = parsePoster({ ...SENT, cohortYears: ["2025"] });

    expect(parsed).toMatchObject({ ok: true, value: { cohortYears: [] } });
  });

  it("takes a poster without a description, and one of a single day", () => {
    const parsed = parsePoster({
      ...SENT,
      description: " ",
      endsOn: SENT.startsOn,
    });

    expect(parsed).toMatchObject({ ok: true, value: { description: null } });
  });

  it.each([
    [NO_TITLE, { title: "  " }],
    [TITLE_TOO_LONG, { title: "a".repeat(121) }],
    [NO_AUDIENCE, { audience: "some" }],
    [UNKNOWN_AUDIENCE, { audience: "lain" }],
    [UNKNOWN_AUDIENCE, { audience: "some", cohortYears: ["25"] }],
    [UNKNOWN_AUDIENCE, { audience: "some", studyProgramIds: ["satu"] }],
    [NO_CATEGORY, { category: "lain" }],
    [DESCRIPTION_TOO_LONG, { description: "a".repeat(1001) }],
    [NO_DAYS, { startsOn: "" }],
    [NO_DAYS, { endsOn: "2026-02-30" }],
    [ENDS_BEFORE_START, { endsOn: "2026-12-06" }],
  ])("refuses with '%s'", (error, wrong) => {
    expect(parsePoster({ ...SENT, ...wrong })).toEqual({ ok: false, error });
  });
});

describe("parseNewPoster", () => {
  it("takes a poster whose last day is today", () => {
    expect(parseNewPoster(SENT, "2026-12-13").ok).toBe(true);
  });

  it("refuses a poster whose last day has passed", () => {
    expect(parseNewPoster(SENT, "2026-12-14")).toEqual({
      ok: false,
      error: ALREADY_OVER,
    });
  });
});
