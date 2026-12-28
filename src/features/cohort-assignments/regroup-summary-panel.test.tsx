import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RegroupSummaryPanel } from "./regroup-summary-panel";

const SUMMARY = {
  moves: [
    { key: "1", from: "Lama", to: "Baru", students: 12 },
    { key: "2", from: "Lama", to: null, students: 3 },
    { key: "3", from: null, to: "Baru", students: 1 },
  ],
  withoutGroup: 3,
  added: 1,
  missing: [
    { groupId: "g", group: "Lama", mentor: "Pengasuh Uji", meetings: [1, 2] },
  ],
  replacements: [],
};

describe("RegroupSummaryPanel", () => {
  it("says who has no new group yet and whose lists are missing", () => {
    const panel = renderToStaticMarkup(
      <RegroupSummaryPanel summary={SUMMARY} />,
    );

    expect(panel).toContain("3 mahasiswa belum punya kelompok baru");
    expect(panel).toContain("Pengasuh Uji (Lama): pertemuan 1, 2");
    expect(panel).toContain("Belum punya kelompok baru</span>");
    expect(panel).not.toContain("Penggantian pengasuh");
  });
});
