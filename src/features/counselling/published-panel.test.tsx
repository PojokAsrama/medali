// Sample NIMs of this file: 9986992000 to 9986992099.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PublishedTab } from "./counselling-tab-screens";
import { publishedAddress, readPublishedPage } from "./published-address";
import {
  NOTHING_PUBLISHED,
  PUBLISHED_HEADING,
  PublishedPanel,
} from "./published-panel";
import type { PublishedList, PublishedRow } from "./published-view";
import { counsellorTabs } from "./test-tabs";

const ROW: PublishedRow = {
  studentId: "00000000-0000-4000-8000-000000000001",
  name: "Ani Publikasi",
  nim: "9986992001",
  program: "D3 Akuntansi",
  recipients: ["head_of_unit", "mentor"],
  data: ["level", "counselling"],
  level: "moderate",
  publishedAt: new Date("2026-10-21T03:02:00Z"),
};

const ONE: PublishedList = { rows: [ROW], matching: 1, page: 1 };

function panelOf(list: PublishedList): string {
  return renderToStaticMarkup(<PublishedPanel list={list} />);
}

describe("Daftar Mahasiswa yang Dipublikasikan", () => {
  it("shows the student with NIM and program, the roles named, the level, the date and Buka to the tab Daftar Mahasiswa", () => {
    const html = panelOf(ONE);

    expect(html).toContain(PUBLISHED_HEADING);
    for (const column of [
      "Mahasiswa",
      "Dipublikasikan untuk",
      "Tingkat",
      "Tanggal publikasi",
    ]) {
      expect(html).toContain(`<th>${column}</th>`);
    }
    expect(html).toContain("Ani Publikasi");
    expect(html).toContain("9986992001 · D3 Akuntansi");
    expect(html).toContain(
      'data-title="Dipublikasikan untuk">Kepala Unit Pembangunan Karakter, Pengasuh<',
    );
    expect(html).toContain("Sedang");
    expect(html).toContain("21 Okt 2026");
    expect(html).toContain(
      'href="/konseling/mahasiswa?pilih=00000000-0000-4000-8000-000000000001"',
    );
    expect(html).toContain(">Buka</a>");
  });

  it("says Tidak dibagikan when the level was not shared, and Belum ada asesmen with none", () => {
    const notShared = panelOf({
      ...ONE,
      rows: [{ ...ROW, data: ["counselling"], level: null }],
    });
    const notScreened = panelOf({ ...ONE, rows: [{ ...ROW, level: null }] });

    expect(notShared).toContain("Tidak dibagikan");
    expect(notScreened).toContain("Belum ada asesmen");
  });

  it("says so in one line when nothing is published, with no table", () => {
    const html = panelOf({ rows: [], matching: 0, page: 1 });

    expect(html).toContain(NOTHING_PUBLISHED);
    expect(html).not.toContain("<table");
  });

  it("steps to the next 20 when there are more", () => {
    const rows = Array.from({ length: 20 }, (_, place) => ({
      ...ROW,
      studentId: `00000000-0000-4000-8000-0000000000${String(place).padStart(2, "0")}`,
    }));
    const html = panelOf({ rows, matching: 21, page: 1 });

    expect(html).toContain("1–20 dari 21 mahasiswa");
    expect(html).toContain('href="/konseling/publikasi?hal=2"');
  });

  it("shows on the tab Publikasi Kesehatan Mental, and not without the list", () => {
    const tab = renderToStaticMarkup(
      <PublishedTab tabs={counsellorTabs("publikasi")} list={ONE} />,
    );
    const without = renderToStaticMarkup(
      <PublishedTab tabs={counsellorTabs("publikasi")} list={null} />,
    );

    expect(tab).toContain(PUBLISHED_HEADING);
    expect(without).not.toContain(PUBLISHED_HEADING);
  });
});

describe("the page of the list in the address", () => {
  it("is left out for the first page, and read back", () => {
    expect(publishedAddress(1)).toBe("/konseling/publikasi");
    expect(publishedAddress(3)).toBe("/konseling/publikasi?hal=3");
    expect(readPublishedPage({ hal: "3" })).toBe(3);
  });

  it("is the first for anything it does not understand", () => {
    expect(readPublishedPage({})).toBe(1);
    expect(readPublishedPage({ hal: "0" })).toBe(1);
    expect(readPublishedPage({ hal: "dua" })).toBe(1);
  });
});
