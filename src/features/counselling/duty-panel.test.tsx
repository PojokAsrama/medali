import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SettingsTab } from "./counselling-tab-screens";
import { DutyPanel } from "./duty-panel";
import type { DutyList, DutyRow } from "./duty-view";
import { DUTY_HEADING, NO_COUNSELLOR, NOT_ON_DUTY } from "./duty-words";
import { counsellorTabs } from "./test-tabs";

const SET: DutyRow = {
  accountId: "00000000-0000-4000-8000-000000000001",
  name: "Indah Permatasari, M.Psi., Psikolog",
  days: [2, 4],
  changedBy: "Ratna Kusumawati, M.Si.",
  changedAt: new Date("2026-12-01T07:05:00Z"),
};

const NEVER_SET: DutyRow = {
  accountId: "00000000-0000-4000-8000-000000000002",
  name: "Yusuf Hidayat, S.E., M.Si.",
  days: [],
  changedBy: null,
  changedAt: null,
};

function panelOf(list: DutyList): string {
  return renderToStaticMarkup(<DutyPanel list={list} />);
}

describe("Konselor yang bertugas, to read", () => {
  it("shows each Konselor with the days by name, or Tidak bertugas, and who changed them when, or -", () => {
    const html = panelOf({ rows: [SET, NEVER_SET], maySet: false });

    expect(html).toContain(DUTY_HEADING);
    for (const column of ["Konselor", "Hari bertugas", "Diubah"]) {
      expect(html).toContain(`<th>${column}</th>`);
    }
    expect(html).toContain("Indah Permatasari, M.Psi., Psikolog");
    expect(html).toContain('data-title="Hari bertugas">Selasa, Kamis<');
    expect(html).toContain("Ratna Kusumawati, M.Si.");
    expect(html).toContain("1 Des 2026, 14.05");
    expect(html).toContain(NOT_ON_DUTY);
    expect(html).toContain('data-title="Diubah">-<');
  });

  it("has no tick box and no Simpan", () => {
    const html = panelOf({ rows: [SET], maySet: false });

    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain("Simpan");
  });

  it("says in one line when there is no Konselor", () => {
    const html = panelOf({ rows: [], maySet: false });

    expect(html).toContain(NO_COUNSELLOR);
    expect(html).not.toContain("<table");
  });

  it("sits on the tab Pengaturan, with its description", () => {
    const html = renderToStaticMarkup(
      <SettingsTab
        tabs={counsellorTabs("pengaturan")}
        list={{ rows: [SET], maySet: false }}
      />,
    );

    expect(html).toContain(
      "Hari bertugas setiap konselor, Senin sampai Jumat.",
    );
    expect(html).toContain('href="/konseling/pengaturan"');
    expect(html).toContain(DUTY_HEADING);
  });
});

describe("Konselor yang bertugas, for Kepala Unit", () => {
  it("shows Senin to Jumat to tick for each Konselor, the kept days ticked, with Simpan", () => {
    const html = panelOf({ rows: [SET, NEVER_SET], maySet: true });

    expect(html.match(/type="checkbox"/g)).toHaveLength(10);
    expect(html.match(/checked=""/g)).toHaveLength(2);
    expect(html).toContain('checked="" value="2"');
    expect(html).toContain('checked="" value="4"');
    for (const day of ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]) {
      expect(html).toContain(`<span>${day}</span>`);
    }
    expect(html.match(/>Simpan</g)).toHaveLength(2);
    expect(html).toContain("> hari bertugas Yusuf Hidayat, S.E., M.Si.</span>");
    expect(html).toContain(NOT_ON_DUTY);
    expect(html).toContain("Ratna Kusumawati, M.Si.");
  });
});
