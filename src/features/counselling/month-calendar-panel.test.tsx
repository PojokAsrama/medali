import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MonthCalendarPanel } from "./month-calendar-panel";
import type { CalendarMonth } from "./month-calendar-view";

const ID = (end: string) => `00000000-0000-4000-8000-0000000006${end}`;

const DECEMBER: CalendarMonth = {
  month: "2026-12",
  today: "2026-12-22",
  marks: [
    {
      id: ID("01"),
      day: "2026-12-22",
      hour: "08:30",
      name: "Adit Nugraha",
      status: "submitted",
    },
    {
      id: ID("02"),
      day: "2026-12-22",
      hour: "13:00",
      name: "Bayu Santoso",
      status: "scheduled",
    },
    {
      id: ID("03"),
      day: "2026-12-29",
      hour: "10:00",
      name: "Citra Nasution",
      status: "proposed",
    },
  ],
};

function panelOf(calendar: CalendarMonth = DECEMBER): string {
  return renderToStaticMarkup(<MonthCalendarPanel calendar={calendar} />);
}

describe("Kalender konseling", () => {
  it("names the month shown, with Senin to Minggu across", () => {
    const html = panelOf();

    expect(html).toContain("Kalender konseling");
    expect(html).toContain("Desember 2026");
    const senin = html.indexOf(">Senin<");
    expect(senin).toBeGreaterThan(-1);
    expect(senin).toBeLessThan(html.indexOf(">Minggu<"));
  });

  it("writes the hour and the student of each request on its day, by hour", () => {
    const html = panelOf();

    expect(html).toContain("08:30 Adit Nugraha");
    expect(html).toContain("13:00 Bayu Santoso");
    expect(html.indexOf("08:30 Adit")).toBeLessThan(html.indexOf("13:00 Bayu"));
    expect(html).toContain("10:00 Citra Nasution");
  });

  it("colours a waiting request apart from an agreed one, and says its status in words too", () => {
    const html = panelOf();

    expect(html).toMatch(
      /class="[^"]*waiting[^"]*" title="Diajukan"[^>]*>08:30 Adit/,
    );
    expect(html).toMatch(
      /class="[^"]*agreed[^"]*" title="Dijadwalkan"[^>]*>13:00 Bayu/,
    );
    expect(html).toMatch(
      /class="[^"]*waiting[^"]*" title="Usulan jadwal lain"[^>]*>10:00 Citra/,
    );
    expect(html).toContain(", Diajukan</span>");
  });

  it("names both colours in a legend", () => {
    const html = panelOf();

    expect(html).toContain('aria-label="Keterangan warna"');
    expect(html).toMatch(/waiting[^"]*"><\/span>Pengajuan/);
    expect(html).toMatch(/agreed[^"]*"><\/span>Dijadwalkan/);
  });

  it("marks today", () => {
    expect(panelOf()).toMatch(/class="[^"]*today[^"]*" aria-current="date"/);
  });

  it("moves to the month before and after, and back to this month", () => {
    const html = panelOf();

    expect(html).toContain('href="/konseling/kalender?bulan=2026-11"');
    expect(html).toContain('href="/konseling/kalender?bulan=2027-01"');
    expect(html).toMatch(/href="\/konseling\/kalender"[^>]*>Bulan ini</);
    expect(html).toContain(">Bulan sebelumnya<");
    expect(html).toContain(">Bulan berikutnya<");
  });

  it("shows a month with no request as its empty days", () => {
    const html = panelOf({ ...DECEMBER, month: "2027-02", marks: [] });

    expect(html).toContain("Februari 2027");
    expect(html).not.toContain("Adit");
  });
});

describe("a mark of Kalender konseling", () => {
  it("leads to its request alone in Jadwal konseling, with the month kept", () => {
    expect(panelOf()).toContain(
      `href="/konseling/kalender?bulan=2026-12&amp;jadwal=${ID("01")}#jadwal-konseling"`,
    );
  });
});

describe("Kalender konseling on a phone", () => {
  it("lists the days that have requests, each named with its weekday", () => {
    const html = panelOf();

    expect(html).toContain(">Selasa, 22 Des 2026</h3>");
    expect(html).toContain(">Selasa, 29 Des 2026</h3>");
    expect(html.indexOf(">Selasa, 22 Des 2026<")).toBeLessThan(
      html.indexOf(">Selasa, 29 Des 2026<"),
    );
    expect(html).not.toContain(">Rabu, 23 Des 2026</h3>");
  });

  it("says when the month has no request", () => {
    const html = panelOf({ ...DECEMBER, marks: [] });

    expect(html).toContain("Tidak ada jadwal konseling pada bulan ini.");
  });
});
