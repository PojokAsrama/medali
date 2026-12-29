import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { opensOnOwnScreen, tabsFor } from "@/auth/access";
import { ROLE_IDS } from "@/auth/role-ids";
import { DormHome } from "./dorm-home";

describe("the first screen of Asrama", () => {
  it("is for Mahasiswa, also beside BAM - Aset & Logistik, and no other role", () => {
    const shown = ROLE_IDS.filter((role) => opensOnOwnScreen([role], "dorm"));

    expect(shown.sort()).toEqual(["bam_asset", "student"]);
    expect(opensOnOwnScreen(["student", "bam_asset"], "dorm")).toBe(true);
    expect(opensOnOwnScreen(["student", "bam_kordum"], "dorm")).toBe(false);
    expect(opensOnOwnScreen([], "dorm")).toBe(false);
  });

  it("changes no other page of a student", () => {
    expect(opensOnOwnScreen(["student"], "assessment")).toBe(false);
  });

  it("shows the BAM profile web, then a card with a line for each part the student opens", () => {
    const tabs = tabsFor(["student"], "dorm");
    const html = renderToStaticMarkup(<DormHome tabs={tabs} room="Kamar 1" />);

    expect(html.indexOf("Profil BAM PKN STAN")).toBeLessThan(
      html.indexOf("Bagian Asrama"),
    );
    expect(html.match(/href="\/asrama[^"]*"/g)).toEqual([
      'href="/asrama/kegiatan"',
      'href="/asrama/izin"',
      'href="/asrama/bersih"',
      'href="/asrama/pel"',
      'href="/asrama/rusak"',
    ]);
    expect(html).not.toMatch(/note[^>]*><\/span>/);
  });
});
