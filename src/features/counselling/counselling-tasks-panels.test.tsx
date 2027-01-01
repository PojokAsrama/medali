// Sample NIMs of this file: 9986989800 to 9986989899. None is added to
// the database.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TAB_LEDES, TasksTab } from "./counselling-tab-screens";
import type { ScheduleTask, ScheduleTasks } from "./counselling-tasks-view";
import type { ReferralList } from "./referral-view";
import { counsellorTabs } from "./test-tabs";

const NONE = { rows: [], matching: 0 };

const EMPTY: ScheduleTasks = {
  toSchedule: NONE,
  toClose: NONE,
  upcoming: NONE,
};

const TASK: ScheduleTask = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Mahasiswa Uji",
  nim: "9986989801",
  kind: "voluntary",
  status: "submitted",
  day: "2027-01-05",
  hour: "10:00",
};

const NO_REFERRALS: ReferralList = { ...NONE, page: 1 };

function tabOf(
  schedules: ScheduleTasks = EMPTY,
  referrals: ReferralList = NO_REFERRALS,
): string {
  return renderToStaticMarkup(
    <TasksTab
      tabs={counsellorTabs("tugas")}
      schedules={schedules}
      referrals={referrals}
    />,
  );
}

describe("the tab Tugas Saya", () => {
  it("says of each empty part that nothing is in it, with no link to a list", () => {
    const html = tabOf();
    expect(html).toContain(TAB_LEDES.tasks);
    expect(html).toContain("Tidak ada pengajuan yang perlu dijadwalkan.");
    expect(html).toContain("Tidak ada sesi yang perlu diselesaikan.");
    expect(html).toContain(
      "Tidak ada rujukan asrama yang belum ditindaklanjuti.",
    );
    expect(html).toContain("Tidak ada sesi Anda dalam 7 hari ke depan.");
    expect(html).not.toContain("Lihat semua");
  });

  it("shows a request with its student, Jenis, status and time, and opens it alone on Kalender", () => {
    const html = tabOf({
      ...EMPTY,
      toSchedule: { rows: [TASK], matching: 12 },
    });
    for (const words of [
      "Mahasiswa Uji",
      "9986989801",
      "Sukarela",
      "Diajukan",
      "5 Jan 2027 pukul 10:00",
    ]) {
      expect(html).toContain(words);
    }
    expect(html).toContain(
      `href="/konseling/kalender?bulan=2027-01&amp;jadwal=${TASK.id}#jadwal-konseling"`,
    );
    expect(html.match(/>12</g)).toHaveLength(2);
    expect(html).toContain('href="/konseling/kalender#jadwal-konseling"');
  });

  it("opens an assignment without a time in the running month", () => {
    const waiting: ScheduleTask = {
      ...TASK,
      kind: "assigned",
      status: "awaiting",
      day: null,
      hour: null,
    };
    const html = tabOf({
      ...EMPTY,
      toSchedule: { rows: [waiting], matching: 1 },
    });
    expect(html).toContain("Belum ada");
    expect(html).toContain(
      `href="/konseling/kalender?jadwal=${TASK.id}#jadwal-konseling"`,
    );
  });

  it("leads from the sessions to every session Dijadwalkan", () => {
    const session: ScheduleTask = { ...TASK, status: "scheduled" };
    const html = tabOf({ ...EMPTY, toClose: { rows: [session], matching: 1 } });
    expect(html).toContain(
      'href="/konseling/kalender?status=dijadwalkan#jadwal-konseling"',
    );
  });

  it("shows a referral without its confidential observation, and picks its student", () => {
    const html = tabOf(EMPTY, {
      rows: [
        {
          studentId: TASK.id,
          name: "Penghuni Uji",
          nim: "9986989802",
          program: "Prodi Uji",
          dorm: "wismantara_putri",
          room: null,
          observation: "Pengamatan uji.",
          markedAt: new Date("2027-01-04T03:00:00Z"),
          markedBy: "BAM Uji",
          consent: null,
          activeSchedule: null,
        },
      ],
      matching: 1,
      page: 1,
    });
    expect(html).toContain("Penghuni Uji");
    expect(html).toContain("4 Jan 2027");
    expect(html).not.toContain("Pengamatan uji.");
    expect(html).toContain(`href="/konseling/mahasiswa?pilih=${TASK.id}"`);
    expect(html).toContain("Tindak lanjuti</a>");
    expect(html).toContain('href="/konseling/kalender"');
  });

  it("turns each row into a card on a phone", () => {
    const html = tabOf({ ...EMPTY, upcoming: { rows: [TASK], matching: 1 } });
    expect(html).toMatch(/<table class="[^"]*stacked/);
    expect(html).toContain('data-title="Waktu"');
  });
});
