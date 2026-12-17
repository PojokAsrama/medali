import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PartFault, PartFaultNotice } from "@/ui/part-fault";
import type { DashboardDormChoice } from "./dashboard-dorms";
import {
  DashboardPart,
  DashboardScreen,
  HealthPanels,
} from "./dashboard-screen";
import type { DashboardReads } from "./dashboard-view";

const TABS = {
  pagePath: "asrama",
  tabs: [
    { path: "dash", title: "Dashboard asrama" },
    { path: "izin", title: "Perizinan asrama" },
  ],
  open: "dash",
};

/** A read that never ends, as one still loading. */
function loading<T>(): () => Promise<T> {
  return () => new Promise<T>(() => {});
}

const STILL_LOADING: DashboardReads = {
  today: "2026-10-14",
  residents: loading(),
  leave: loading(),
  monthLeave: loading(),
  lines: loading(),
  out: loading(),
};

function render(
  health: { physical: boolean; mental: boolean },
  dorm: DashboardDormChoice = "semua",
): string {
  return renderToStaticMarkup(
    <DashboardScreen
      tabs={TABS}
      dorm={dorm}
      page={1}
      reads={STILL_LOADING}
      health={{
        physical: health.physical ? loading() : null,
        mental: health.mental ? loading() : null,
      }}
      mayCount={false}
    />,
  );
}

describe("DashboardScreen while its numbers load", () => {
  it("shows the title, the tabs and the Asrama choice at once, and a placeholder in place of each panel", () => {
    const shown = render({ physical: true, mental: true });

    expect(shown).toContain(">Asrama</h1>");
    expect(shown).toContain("Perizinan asrama");
    expect(shown).toContain('aria-label="Asrama"');
    for (const label of [
      "Penghuni asrama",
      "Sedang di luar asrama",
      "Izin menunggu verifikasi",
      "Kehadiran 7 hari terakhir",
      "Kehadiran kegiatan asrama",
      "Kehadiran per penanggung jawab",
      "Perizinan bulan ini",
      "Kesehatan jasmani penghuni",
      "Kesehatan mental penghuni",
    ]) {
      expect(shown).toContain(label);
    }
    expect(shown.match(/aria-busy="true"/g)).toHaveLength(6);
    expect(shown).not.toMatch(/\d+%/);
  });

  it("holds no place for a health panel the account may not see", () => {
    const shown = render({ physical: true, mental: false });
    const none = render({ physical: false, mental: false });

    expect(shown).toContain("Kesehatan jasmani penghuni");
    expect(shown).not.toContain("Kesehatan mental penghuni");
    expect(none).not.toContain("Kesehatan jasmani penghuni");
  });
});

/** The element a part puts on the screen, with its boundaries. */
function partFor(choice: string): ReactElement {
  const part = DashboardPart({
    choice,
    heading: "Kehadiran kegiatan asrama",
    waiting: <p>Memuat</p>,
    children: <p>Isi</p>,
  });
  if (!isValidElement(part)) throw new Error("No part.");
  return part;
}

describe("DashboardPart", () => {
  it("starts again from its placeholder for each Asrama choice, so no number of the earlier one stays", () => {
    expect(partFor("dana_rakca").key).toBe("dana_rakca");
    expect(partFor("cipta_bakti").key).toBe("cipta_bakti");
  });

  it("holds its own fault, so the other panels still show", () => {
    expect(partFor("semua").type).toBe(PartFault);
    expect(PartFault.getDerivedStateFromError()).toEqual({ failed: true });
  });
});

describe("HealthPanels", () => {
  it("makes each health panel a part of its own, so one that fails leaves the other shown", () => {
    const panels = HealthPanels({
      health: { physical: loading(), mental: loading() },
      dorm: "semua",
      dorms: ["dana_rakca"],
    });
    if (!isValidElement<{ children: unknown[] }>(panels)) {
      throw new Error("No panels.");
    }
    const parts = panels.props.children.filter(
      (part): part is ReactElement<{ heading: string }> => isValidElement(part),
    );

    expect(parts.map((part) => part.type)).toEqual([
      DashboardPart,
      DashboardPart,
    ]);
    expect(parts.map((part) => part.props.heading)).toEqual([
      "Kesehatan jasmani penghuni",
      "Kesehatan mental penghuni",
    ]);
  });
});

describe("PartFaultNotice", () => {
  it("says which panel failed and to load the page again, in Bahasa Indonesia", () => {
    const shown = renderToStaticMarkup(
      <PartFaultNotice heading="Kehadiran kegiatan asrama" />,
    );

    expect(shown).toContain("Kehadiran kegiatan asrama");
    expect(shown).toContain("tidak dapat ditampilkan");
    expect(shown).toContain("Muat ulang halaman");
  });
});
