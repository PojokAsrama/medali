import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EMERGENCY_TEXT } from "./counselling-screen";
import {
  CalendarTab,
  EvaluationTab,
  StudentsTab,
  TAB_LEDES,
} from "./counselling-tab-screens";
import { counsellorTabs } from "./test-tabs";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

function studentsTab(mayManageConsent: boolean): string {
  return renderToStaticMarkup(
    <StudentsTab
      tabs={counsellorTabs("mahasiswa")}
      mayManageConsent={mayManageConsent}
      mayKeepSessions={false}
      mayShare={false}
      students={null}
      asked={null}
    />,
  );
}

describe("the tabs of Konseling for Konselor", () => {
  it("shows Kalender, Daftar Mahasiswa, Publikasi Kesehatan Mental and Evaluasi, with the open tab's description", () => {
    const page = renderToStaticMarkup(
      <CalendarTab
        tabs={counsellorTabs()}
        referrals={null}
        schedules={null}
        mayFollowUp={true}
        mayKeepSessions={false}
      />,
    );

    expect(page).toMatch(/<h1[^>]*>Konseling<\/h1>/);
    for (const tab of [
      "kalender",
      "mahasiswa",
      "publikasi",
      "evaluasi",
    ] as const) {
      expect(page).toContain(`href="/konseling/${tab}"`);
    }
    expect(page).toContain("Publikasi Kesehatan Mental</a>");
    expect(page).toContain(TAB_LEDES.calendar);
  });

  it("shows the emergency notice with 119 on Kalender and on Daftar Mahasiswa", () => {
    const calendar = renderToStaticMarkup(
      <CalendarTab
        tabs={counsellorTabs()}
        referrals={null}
        schedules={null}
        mayFollowUp={true}
        mayKeepSessions={false}
      />,
    );

    expect(EMERGENCY_TEXT).toContain("119");
    expect(calendar).toContain("Keadaan darurat.");
    expect(calendar).toContain(EMERGENCY_TEXT);
    expect(studentsTab(true)).toContain(EMERGENCY_TEXT);
  });
});

describe("Persetujuan konseling on the tab Daftar Mahasiswa", () => {
  it("shows a student search until one is picked", () => {
    const page = studentsTab(true);

    expect(page).toContain("Persetujuan konseling");
    expect(page).toContain('aria-label="Cari mahasiswa"');
    expect(page).toContain("Pilih mahasiswa untuk melihat status persetujuan");
  });

  it("is not shown to an account without the right", () => {
    expect(studentsTab(false)).not.toContain("Persetujuan konseling");
  });
});

describe("the tab Evaluasi", () => {
  const recap = {
    counsellors: [],
    counsellor: null,
    semesters: [
      { id: "00000000-0000-4000-8000-000000000501", title: "Ganjil 2026/2027" },
    ],
    semester: {
      id: "00000000-0000-4000-8000-000000000501",
      title: "Ganjil 2026/2027",
    },
    count: 1,
    shown: null,
  };

  it("shows the recap alone to Kepala Unit, with no row of tabs for one tab", () => {
    const page = renderToStaticMarkup(
      <EvaluationTab
        tabs={{
          pagePath: "konseling",
          tabs: [{ path: "evaluasi", title: "Evaluasi" }],
          open: "evaluasi",
        }}
        recap={recap}
      />,
    );

    expect(page).toContain("Rekap Evaluasi Konseling");
    expect(page).toContain(TAB_LEDES.evaluation);
    expect(page).toContain("Rekap tampil setelah ada 3 evaluasi.");
    expect(page).not.toContain("Keadaan darurat.");
    expect(page).not.toContain('href="/konseling/kalender"');
  });

  it("shows no recap to an account without the right", () => {
    const page = renderToStaticMarkup(
      <EvaluationTab tabs={counsellorTabs("evaluasi")} recap={null} />,
    );

    expect(page).not.toContain("Rekap Evaluasi Konseling");
  });
});
