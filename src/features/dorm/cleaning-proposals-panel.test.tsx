import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CleaningProposalsPanel } from "./cleaning-proposals-panel";
import { readStaffViolationParams } from "./violation-address";
import type { ViolationProposal } from "./violation-proposal";
import type { ViolationProposals } from "./violation-proposals";
import { NO_CLEANING_PROPOSED } from "./violation-proposals-form";

vi.mock("./violation-proposal-actions", () => ({
  scheduleCleaningProposalsAction: vi.fn(),
  scheduleViolationProposalsAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));

const DUTY = "00000000-0000-4000-8000-0000000000c2";
const ANI = "00000000-0000-4000-8000-0000000000a2";

const MISSED: ViolationProposal = {
  countId: DUTY,
  studentId: ANI,
  name: "Ani Uji Bersih",
  nim: "9990096990",
  dorm: "cipta_bakti",
  day: "2026-12-30",
  activityName: "Ruang Makan · Kamar 201",
  mark: "absent",
  markWords: "Bukti tidak dikirim",
  typeId: "00000000-0000-4000-8000-0000000000d2",
  typeName: "Tidak mengikuti kegiatan pembersihan",
  points: 5,
};

function panel(proposals: ViolationProposals): string {
  return renderToStaticMarkup(
    <CleaningProposalsPanel
      proposals={proposals}
      params={readStaffViolationParams({ usulan: "2" })}
      newListId="00000000-0000-4000-8000-0000000000f2"
      ownStudentId={null}
    />,
  );
}

describe("Usulan pembersihan", () => {
  it("shows the place and room, what was missed, the type and a tick", () => {
    const shown = panel({ rows: [MISSED], matching: 1, page: 1 });

    for (const words of [
      "Usulan pembersihan",
      "Ani Uji Bersih",
      "Ruang Makan · Kamar 201",
      "30 Des 2026",
      "Tidak mengikuti kegiatan pembersihan",
      '<td data-title="Bukti">Bukti tidak dikirim</td>',
      `name="proposal" value="${DUTY}/${ANI}"`,
    ]) {
      expect(shown).toContain(words);
    }
  });

  it("says when there is nothing to schedule, with no button", () => {
    const shown = panel({ rows: [], matching: 0, page: 1 });

    expect(shown).toContain(NO_CLEANING_PROPOSED);
    expect(shown).not.toContain("<button");
  });

  it("steps to its next page and keeps Usulan otomatis where it is", () => {
    const shown = panel({ rows: [MISSED], matching: 21, page: 1 });

    expect(shown).toMatch(/href="[^"]*usulan=2[^"]*bersih=2/);
  });
});
