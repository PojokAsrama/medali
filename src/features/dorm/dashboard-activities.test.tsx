import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardActivities, NO_ACTIVITIES } from "./dashboard-activities";

describe("DashboardActivities", () => {
  it("keeps the Asrama choice in its page links", () => {
    const shown = renderToStaticMarkup(
      <DashboardActivities
        activities={{ lines: [], matching: 60, page: 2 }}
        today="2026-10-16"
        mayCount={false}
        dorm="wismantara"
      />,
    );

    expect(shown).toContain('href="/asrama/dash?asrama=wismantara"');
    expect(shown).toContain('href="/asrama/dash?asrama=wismantara&amp;hal=3"');
  });
  it("is headed Kehadiran kegiatan asrama, apart from the part of the character grade", () => {
    const shown = renderToStaticMarkup(
      <DashboardActivities
        activities={{ lines: [], matching: 0, page: 1 }}
        today="2026-10-16"
        mayCount={false}
        dorm="dana_rakca_and_cipta_bakti"
      />,
    );

    expect(shown).toMatch(/<h2[^>]*>Kehadiran kegiatan asrama<\/h2>/);
  });

  it("says there is no dorm activity in the last 7 days, instead of an empty table", () => {
    const shown = renderToStaticMarkup(
      <DashboardActivities
        activities={{ lines: [], matching: 0, page: 1 }}
        today="2026-10-16"
        mayCount={false}
        dorm="dana_rakca_and_cipta_bakti"
      />,
    );

    expect(shown).toContain(NO_ACTIVITIES);
    expect(shown).not.toContain("<table");
    expect(shown).not.toContain("<tr");
  });
});
