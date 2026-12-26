import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ActivityRow } from "./activity-row";
import { weekOf } from "./activity-week";
import { ResidentWeekly, ResidentWeekView } from "./resident-week-view";
import { TEST_ROW } from "./test-activities";

// 14 October 2026 is a Wednesday.
const NOW = { day: "2026-10-14", time: "12:00" };

function row(name: string, more: Partial<ActivityRow>): ActivityRow {
  return { ...TEST_ROW, id: crypto.randomUUID(), name, ...more };
}

const NOON = row("Ibadah uji", {
  category: "worship",
  startTime: "11:45",
  endTime: "12:15",
});
const EVENING = row("Olahraga uji", {
  category: "sport",
  startTime: "16:00",
  endTime: "17:00",
});

function shown(rows: ActivityRow[]): string {
  return renderToStaticMarkup(
    <ResidentWeekView week={weekOf(rows, NOW.day)} now={NOW} />,
  );
}

describe("Jadwal harian of a resident", () => {
  it("lists today by the part of the day, each with its Kategori and its status in words", () => {
    const html = shown([TEST_ROW, NOON, EVENING]);

    expect(html).toMatch(
      /Pagi<\/h3>.*Apel pagi uji.*Apel<\/span>.*Selesai.*Siang<\/h3>.*Ibadah uji.*Ibadah<\/span>.*Berlangsung.*Sore dan malam<\/h3>.*Olahraga uji.*Olahraga<\/span>.*belum dimulai/,
    );
  });

  it("names above it what goes on now and what comes next, with the hours and the place", () => {
    const html = shown([TEST_ROW, NOON, EVENING]);

    expect(html).toMatch(
      /Sedang berlangsung<\/h3>.*Ibadah uji.*11:45–12:15 · Lapangan uji.*Berikutnya<\/h3>.*Olahraga uji.*16:00–17:00 · Lapangan uji.*Pagi<\/h3>/,
    );
    expect(shown([TEST_ROW])).not.toMatch(/Sedang berlangsung|Berikutnya/);
  });

  it("opens on Harian, with Mingguan beside it", () => {
    const html = shown([TEST_ROW]);

    expect(html).toMatch(/aria-pressed="true"[^>]*>Harian</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Mingguan</);
  });

  it("shows in Mingguan the seven days, each a button, today marked, and the Kategori in words", () => {
    const html = renderToStaticMarkup(
      <ResidentWeekly
        week={weekOf([TEST_ROW, NOON], NOW.day)}
        today={NOW.day}
        onOpen={() => {}}
      />,
    );

    expect(html.match(/<button/g)).toHaveLength(7);
    expect(html).toMatch(/aria-current="date".*Rabu 14.*Hari ini.*05:30/);
    expect(html).toContain("(Ibadah)");
  });

  it("says so when the day has no activity", () => {
    expect(shown([])).toContain("Tidak ada kegiatan pada hari ini.");
  });
});
