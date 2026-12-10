// Sample NIMs of this file: 9982090000 to 9982090099.
import { describe, expect, it } from "vitest";
import {
  ANNOUNCED_ON_SAVE,
  announcementNote,
  type TypedRow,
  withDraftRow,
  withoutDraftRow,
} from "./violation-draft";
import {
  NEEDS_OTHER_PUNISHMENT,
  NEEDS_STUDENT,
  NEEDS_TYPE,
  NOT_FOR_YOURSELF,
} from "./violation-input";
import type { ViolationPick } from "./violation-residents";

const ANI: ViolationPick = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Ani",
  nim: "9982090001",
  dorm: "dana_rakca",
};
const OWN = "00000000-0000-4000-8000-000000000002";

const TYPES = [
  {
    id: "00000000-0000-4000-8000-0000000000a1",
    name: "Terlambat makan komando",
    points: 1,
  },
  {
    id: "00000000-0000-4000-8000-0000000000a2",
    name: "Membawa hewan peliharaan",
    points: 15,
  },
];

function typed(more: Partial<TypedRow> = {}): TypedRow {
  return {
    typeId: "00000000-0000-4000-8000-0000000000a1",
    punishment: "warning",
    otherPunishment: "",
    ...more,
  };
}

describe("withDraftRow", () => {
  it("adds the picked student's row after the others, with the name and points of its type", () => {
    const first = withDraftRow([], ANI, typed(), TYPES, OWN, "a");
    if (!first.ok) throw new Error(first.error);
    const second = withDraftRow(
      first.value,
      ANI,
      typed({ typeId: "00000000-0000-4000-8000-0000000000a2" }),
      TYPES,
      OWN,
      "b",
    );

    expect(second).toMatchObject({
      ok: true,
      value: [
        {
          key: "a",
          studentId: ANI.id,
          name: "Ani",
          reason: "Terlambat makan komando",
          points: 1,
        },
        { key: "b", reason: "Membawa hewan peliharaan", points: 15 },
      ],
    });
  });

  it("refuses no student, no type or one the form does not offer, and an empty Hukuman lainnya", () => {
    expect(withDraftRow([], null, typed(), TYPES, OWN, "a")).toEqual({
      ok: false,
      error: NEEDS_STUDENT,
    });
    expect(
      withDraftRow([], ANI, typed({ typeId: "" }), TYPES, OWN, "a"),
    ).toEqual({ ok: false, error: NEEDS_TYPE });
    expect(
      withDraftRow(
        [],
        ANI,
        typed({ typeId: "00000000-0000-4000-8000-0000000000a9" }),
        TYPES,
        OWN,
        "a",
      ),
    ).toEqual({ ok: false, error: NEEDS_TYPE });
    expect(
      withDraftRow([], ANI, typed({ punishment: "other" }), TYPES, OWN, "a"),
    ).toEqual({ ok: false, error: NEEDS_OTHER_PUNISHMENT });
  });

  it("refuses a row for the one who records it", () => {
    const self = { ...ANI, id: OWN };

    expect(withDraftRow([], self, typed(), TYPES, OWN, "a")).toEqual({
      ok: false,
      error: NOT_FOR_YOURSELF,
    });
  });
});

describe("withoutDraftRow", () => {
  it("takes out only the row pressed", () => {
    const rows = withDraftRow([], ANI, typed(), TYPES, OWN, "a");
    if (!rows.ok) throw new Error(rows.error);
    const both = withDraftRow(rows.value, ANI, typed(), TYPES, OWN, "b");
    if (!both.ok) throw new Error(both.error);

    expect(withoutDraftRow(both.value, "a").map((row) => row.key)).toEqual([
      "b",
    ]);
  });
});

describe("announcementNote", () => {
  // 10:00 on campus on 12 October 2026.
  const NOW = new Date("2026-10-12T03:00:00Z");

  it("says when the list is announced and until when an appeal is possible", () => {
    expect(announcementNote("2026-10-12", "21:00", NOW)).toBe(
      "Diumumkan 12 Okt 2026 21:00; batas advokasi 13 Okt 2026 00:00.",
    );
  });

  it("says a passed hour announces the list as it is saved", () => {
    expect(announcementNote("2026-10-12", "09:00", NOW)).toBe(
      ANNOUNCED_ON_SAVE,
    );
  });

  it("says nothing while the day or the hour is not filled in", () => {
    expect(announcementNote("", "21:00", NOW)).toBe("");
  });
});
