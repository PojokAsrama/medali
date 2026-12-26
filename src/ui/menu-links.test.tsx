import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MenuLinks, menuRuns } from "./menu-links";
import { OpeningPage } from "./page-opening";

vi.mock("next/navigation", () => ({ usePathname: () => "/tugas" }));

describe("the menu", () => {
  it("shows how many items wait beside a page that counts them", () => {
    const html = renderToStaticMarkup(
      <MenuLinks menu={[{ path: "tugas", title: "Tugas saya", count: 3 }]} />,
    );

    expect(html).toMatch(/Tugas saya<span class="[^"]*count[^"]*">3<\/span>/);
  });

  it("shows no number when nothing waits, or for a page that counts nothing", () => {
    const html = renderToStaticMarkup(
      <MenuLinks
        menu={[
          { path: "tugas", title: "Tugas saya", count: 0 },
          { path: "asrama", title: "Asrama" },
        ]}
      />,
    );

    expect(html).not.toContain("count");
  });

  it("marks a menu item pressed as chosen at once, in place of the page open", () => {
    const html = renderToStaticMarkup(
      <OpeningPage value="/asrama/kamar">
        <MenuLinks
          menu={[
            { path: "tugas", title: "Tugas saya" },
            { path: "asrama", title: "Asrama" },
          ]}
        />
      </OpeningPage>,
    );

    const marked = html.match(/<a [^>]*aria-current="page"[^>]*>/g) ?? [];
    expect(marked).toHaveLength(1);
    expect(marked[0]).toContain('href="/asrama"');
  });
});

describe("a menu with a heading", () => {
  it("shows the heading once, over the items that share it", () => {
    const html = renderToStaticMarkup(
      <MenuLinks
        menu={[
          { path: "konseling", title: "Kesehatan" },
          { path: "saya", title: "Profil saya", group: "Lain-lain" },
          { path: "kegiatan", title: "Kegiatan karakter", group: "Lain-lain" },
        ]}
      />,
    );

    expect(html.match(/Lain-lain/g)).toHaveLength(1);
    expect(html).toMatch(
      /Lain-lain<\/span><ul[^>]*><li><a[^>]*href="\/saya"[^>]*>Profil saya<\/a><\/li><li><a[^>]*href="\/kegiatan"/,
    );
  });

  it("keeps an item without a heading on its own", () => {
    expect(
      menuRuns([
        { path: "a", title: "A" },
        { path: "b", title: "B", group: "G" },
        { path: "c", title: "C", group: "G" },
      ]),
    ).toEqual([
      { group: undefined, items: [{ path: "a", title: "A" }] },
      {
        group: "G",
        items: [
          { path: "b", title: "B", group: "G" },
          { path: "c", title: "C", group: "G" },
        ],
      },
    ]);
  });
});
