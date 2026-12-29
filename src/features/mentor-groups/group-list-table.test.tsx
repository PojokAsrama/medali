import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ListedGroup } from "./group-list";
import { GroupListTable } from "./group-list-table";
import type { LastEvaluations } from "./last-evaluations";
import type { Reratas } from "./medali-averages";
import type { MeetingsHeld } from "./meeting-recap";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

const GROUP: ListedGroup = {
  id: "00000000-0000-4000-8000-000000000001",
  stage: 3,
  entryPath: "regular",
  number: 1,
  programCode: "UJI",
  name: null,
  studyProgram: "Prodi Uji",
  mentorName: "Pengasuh Uji Ani",
  mentorSince: "2024-09-01",
  members: 30,
  mentorLines: 1,
};

/** The Nilai evaluasi of 90, 85, 80 and 88. */
const GOOD = 85.8;

function shown(
  lastEvaluations: LastEvaluations | null,
  reratas: Reratas = new Map(),
  meetingsHeld: MeetingsHeld | null = new Map(),
): string {
  return renderToStaticMarkup(
    <GroupListTable
      groups={[GROUP]}
      meetingsHeld={meetingsHeld}
      lastEvaluations={lastEvaluations}
      reratas={reratas}
    />,
  );
}

describe("GroupListTable", () => {
  it("shows each group by its code and its program studi and Tahapan", () => {
    const html = shown(null);

    expect(html).toContain("KP T3-UJI-01");
    expect(html).toContain("Prodi Uji · tahap pengembangan");
    expect(html).not.toContain("angkatan");
  });

  it("shows Rekap kehadiran right after Anggota", () => {
    const table = shown(null, new Map(), new Map([[GROUP.id, 2]]));

    expect(table).toContain("<th>Anggota</th><th>Rekap kehadiran</th>");
    expect(table).toContain(
      '<td data-title="Anggota">30</td><td data-title="Rekap kehadiran">2/4</td>',
    );
  });

  it("shows 0/4 for a group with no meeting held", () => {
    expect(shown(null)).toContain('<td data-title="Rekap kehadiran">0/4</td>');
  });

  it("shows a dash as Rekap kehadiran while no period runs", () => {
    expect(shown(null, new Map(), null)).toContain(
      '<td data-title="Rekap kehadiran">-</td>',
    );
  });

  it("shows Evaluasi terakhir with the result and its average", () => {
    const table = shown(new Map([[GROUP.id, GOOD]]));

    expect(table).toContain("<th>Evaluasi terakhir</th>");
    expect(table).toContain('data-title="Evaluasi terakhir"');
    expect(table).toContain("Baik · 85,8");
  });

  it("says so for a group that has no evaluation", () => {
    expect(shown(new Map())).toContain("Belum dievaluasi");
  });

  it("shows no Evaluasi terakhir to an account that may not see evaluations", () => {
    const table = shown(null);

    expect(table).not.toContain("Evaluasi terakhir");
    expect(table).not.toContain("Belum dievaluasi");
    expect(table).toContain("KP T3-UJI-01");
  });

  it("shows Rerata MEDALI with two decimals", () => {
    const table = shown(null, new Map([[GROUP.id, 75]]));

    expect(table).toContain("<th>Rerata MEDALI</th>");
    expect(table).toContain('<td data-title="Rerata MEDALI">75,00</td>');
  });

  it("shows a dash as Rerata MEDALI when nobody is assessed", () => {
    expect(shown(null)).toContain('<td data-title="Rerata MEDALI">-</td>');
  });
});
