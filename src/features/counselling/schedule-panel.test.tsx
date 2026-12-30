import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { NEEDS_CONSENT } from "@/mental-health/session-words";
import { CalendarTab } from "./counselling-tab-screens";
import type { CounsellorScheduleCard, ScheduleBoard } from "./schedule-view";
import { counsellorTabs } from "./test-tabs";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

const CARD: CounsellorScheduleCard = {
  id: "00000000-0000-4000-8000-0000000c0551",
  name: "Mahasiswa Uji Layar",
  nim: "9937985051",
  program: "Prodi Uji Layar",
  status: "submitted",
  kind: "voluntary",
  topic: "emotions_and_stress",
  day: "2026-10-21",
  hour: "13:00",
  way: "in_person",
  story: "Cerita uji layar.",
  reason: "Bentrok uji layar.",
  basis: null,
  senderMessage: null,
  counsellorName: null,
  steps: [
    {
      id: "langkah-1",
      at: "19 Okt 2026, 10.00",
      by: "Mahasiswa Uji Layar",
      step: "register",
    },
  ],
  hasConsent: true,
  version: "2026-10-19T03:00:00.000Z",
};

function boardOf(cards: CounsellorScheduleCard[], matching = cards.length) {
  const board: ScheduleBoard = {
    askedPage: 1,
    counts: {
      toSchedule: 3,
      scheduledSoon: 2,
      proposed: 1,
      activeByKind: { voluntary: 4, assigned: 2, called: 1 },
    },
    cards,
    matching,
    page: 1,
  };
  return board;
}

function buttonsOf(page: string): string[] {
  return [...page.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(
    (match) => match[1] ?? "",
  );
}

function counsellorPage(board: ScheduleBoard, mayKeepSessions = false): string {
  return renderToStaticMarkup(
    <CalendarTab
      tabs={counsellorTabs()}
      referrals={null}
      schedules={{ board, filter: "needs_action", kind: null }}
      mayFollowUp={true}
      mayKeepSessions={mayKeepSessions}
    />,
  );
}

describe("Jadwal konseling of Konselor", () => {
  it("shows the numbers with what each counts, and the active ones per Jenis", () => {
    const page = counsellorPage(boardOf([CARD]));

    expect(page).toContain("Jadwal konseling");
    expect(page).toContain("permintaan dan penugasan");
    expect(page).toMatch(
      /Jenis<\/dt><dd[^>]*>Sukarela 4 · Penugasan 2 · Pemanggilan 1</,
    );
    expect(page).toMatch(/Perlu dijadwalkan<\/dt><dd[^>]*>3</);
    expect(page).toMatch(/Dijadwalkan 7 hari ke depan<\/dt><dd[^>]*>2</);
    expect(page).toMatch(/Menunggu konfirmasi mahasiswa<\/dt><dd[^>]*>1</);
  });

  it("offers the Status filter with Perlu ditindaklanjuti chosen", () => {
    const page = counsellorPage(boardOf([CARD]));

    expect(page).toContain('aria-label="Status"');
    for (const words of [
      "Perlu ditindaklanjuti",
      "Semua yang aktif",
      "Dijadwalkan",
      "Selesai",
      "Tidak hadir",
      "Dibatalkan",
      "Semua",
    ]) {
      expect(page).toContain(`>${words}</option>`);
    }
    expect(page).toMatch(/<option value="perlu" selected="">/);
  });

  it("offers the Jenis filter with Semua jenis chosen", () => {
    const page = counsellorPage(boardOf([CARD]));

    expect(page).toContain('aria-label="Jenis"');
    for (const words of ["Sukarela", "Penugasan", "Pemanggilan"]) {
      expect(page).toContain(`>${words}</option>`);
    }
    expect(page).toMatch(/<option value="" selected="">Semua jenis<\/option>/);
  });

  it("shows on an assignment its Jenis, Menunggu jadwal, the Topik, Dasar and Pesan pengirim, and offers Tetapkan jadwal", () => {
    const card: CounsellorScheduleCard = {
      ...CARD,
      kind: "assigned",
      status: "awaiting",
      topic: "discipline_violation",
      day: null,
      hour: null,
      way: null,
      story: null,
      reason: null,
      basis: "Pelanggaran disiplin sedang jenjang pertama",
      senderMessage: "Pesan uji pengirim.",
    };
    const page = counsellorPage(boardOf([card]));

    for (const words of [
      ">Penugasan</span>",
      "Menunggu jadwal",
      "Pelanggaran disiplin",
      "Belum ada",
      ">Dasar<",
      "Pelanggaran disiplin sedang jenjang pertama",
      ">Pesan pengirim<",
      "Pesan uji pengirim.",
    ]) {
      expect(page).toContain(words);
    }
    expect(page).not.toContain(">Cara<");
    expect(buttonsOf(page)).toEqual(["Tetapkan jadwal"]);
  });

  it("offers Setujui waktu ini and Tetapkan jadwal on Minta jadwal ulang, with the reason", () => {
    const card: CounsellorScheduleCard = {
      ...CARD,
      kind: "called",
      status: "reschedule_asked",
      topic: "character_assessment",
      story: null,
      basis: "Asesmen karakter: pembinaan intensif",
      counsellorName: "Konselor Uji Layar",
    };
    const page = counsellorPage(boardOf([card]));

    expect(page).toContain(">Pemanggilan</span>");
    expect(page).toContain("Minta jadwal ulang");
    expect(page).toContain("Hasil asesmen karakter");
    expect(page).toContain("Alasan minta jadwal ulang");
    expect(buttonsOf(page)).toEqual(["Setujui waktu ini", "Tetapkan jadwal"]);
  });

  it("shows a card with the student, the status, Topik, the time asked, Cara, the story, the reason and Riwayat langkah", () => {
    const page = counsellorPage(boardOf([CARD]));

    for (const words of [
      "Mahasiswa Uji Layar",
      "9937985051 · Prodi Uji Layar",
      "Diajukan",
      "Emosi dan stres",
      "Waktu yang diminta",
      "21 Okt 2026 pukul 13:00",
      "Tatap muka di Ruang Konseling",
      "Cerita mahasiswa (rahasia)",
      "Cerita uji layar.",
      "Alasan minta jadwal ulang",
      "Bentrok uji layar.",
      "Riwayat langkah",
      "19 Okt 2026, 10.00 · Mahasiswa Uji Layar · Mendaftar konseling",
    ]) {
      expect(page).toContain(words);
    }
  });

  it("offers Setujui waktu ini and Usulkan waktu lain on a Diajukan request", () => {
    const page = counsellorPage(boardOf([CARD]));

    expect(buttonsOf(page)).toEqual([
      "Setujui waktu ini",
      "Usulkan waktu lain",
    ]);
  });

  it("offers Tandai selesai, Tidak hadir and Ubah jadwal on a Dijadwalkan session", () => {
    const card = {
      ...CARD,
      status: "scheduled" as const,
      counsellorName: "Konselor Uji Layar",
    };

    expect(buttonsOf(counsellorPage(boardOf([card])))).toEqual([
      "Tandai selesai",
      "Tidak hadir",
      "Ubah jadwal",
    ]);
  });

  it.each(["proposed", "done", "missed", "cancelled"] as const)(
    "offers nothing on a request that is %s",
    (status) => {
      const card = { ...CARD, status, counsellorName: "Konselor Uji Layar" };
      expect(buttonsOf(counsellorPage(boardOf([card])))).toEqual([]);
    },
  );

  it("names the Konselor of a Dijadwalkan request", () => {
    const scheduled = {
      ...CARD,
      status: "scheduled" as const,
      counsellorName: "Konselor Uji Layar",
    };
    const page = counsellorPage(boardOf([scheduled]));

    expect(page).toContain("Konselor Uji Layar");
  });

  it("says Tidak ada konseling pada filter ini. with no card, and shows no pager", () => {
    const page = counsellorPage(boardOf([]));

    expect(page).toContain("Tidak ada konseling pada filter ini.");
    expect(page).not.toContain("Berikutnya");
  });

  it("steps to the next 20 cards when there are more", () => {
    const page = counsellorPage(boardOf([CARD], 21));

    expect(page).toContain("1–20 dari 21 permintaan");
    expect(page).toContain('href="/konseling/kalender?hal=2"');
  });

  it("is not shown to an account without the right", () => {
    const page = renderToStaticMarkup(
      <CalendarTab
        tabs={counsellorTabs()}
        referrals={null}
        schedules={null}
        mayFollowUp={false}
        mayKeepSessions={false}
      />,
    );

    expect(page).not.toContain("Jadwal konseling");
  });

  it("says on a Dijadwalkan card that consent is needed first while it is not Disetujui", () => {
    const card: CounsellorScheduleCard = {
      ...CARD,
      kind: "assigned",
      status: "scheduled",
      topic: "discipline_violation",
      basis: "Pelanggaran disiplin ringan jenjang pertama",
      counsellorName: "Konselor Uji Layar",
      hasConsent: false,
    };

    expect(counsellorPage(boardOf([card]), true)).toContain(NEEDS_CONSENT);
    expect(
      counsellorPage(boardOf([{ ...card, hasConsent: true }]), true),
    ).not.toContain(NEEDS_CONSENT);
  });
});

describe("Untuk on Jadwal konseling", () => {
  it("names the Konselor a request is for, and Siapa saja for a free one", () => {
    const named = counsellorPage(
      boardOf([{ ...CARD, forName: "Ayu Uji, M.Psi.", isForOther: false }]),
    );
    const free = counsellorPage(
      boardOf([{ ...CARD, forName: null, isForOther: false }]),
    );

    expect(named).toContain(">Untuk<");
    expect(named).toContain("Ayu Uji, M.Psi.");
    expect(free).toContain("Siapa saja");
  });

  it("offers Setujui waktu ini and Usulkan waktu lain to the Konselor picked", () => {
    const page = counsellorPage(
      boardOf([{ ...CARD, forName: "Ayu Uji, M.Psi.", isForOther: false }]),
    );

    expect(buttonsOf(page)).toEqual(
      expect.arrayContaining(["Setujui waktu ini", "Usulkan waktu lain"]),
    );
  });

  it("offers neither to another Konselor, and says who may", () => {
    const page = counsellorPage(
      boardOf([{ ...CARD, forName: "Ayu Uji, M.Psi.", isForOther: true }]),
    );

    expect(buttonsOf(page)).not.toContain("Setujui waktu ini");
    expect(buttonsOf(page)).not.toContain("Usulkan waktu lain");
    expect(page).toContain(
      "Hanya Ayu Uji, M.Psi. yang dapat menyetujui atau mengusulkan waktu.",
    );
  });

  it("has no Untuk on an assignment", () => {
    const page = counsellorPage(
      boardOf([
        {
          ...CARD,
          kind: "assigned",
          status: "awaiting",
          topic: "discipline_violation",
          day: null,
          hour: null,
          way: null,
          basis: "Dasar uji.",
        },
      ]),
    );

    expect(page).not.toContain(">Untuk<");
  });
});

describe("Jadwal konseling with one request a mark of the calendar asked for", () => {
  const OTHER: CounsellorScheduleCard = {
    ...CARD,
    id: "00000000-0000-4000-8000-0000000c0552",
    name: "Mahasiswa Uji Lain",
  };

  function alonePage(): string {
    return renderToStaticMarkup(
      <CalendarTab
        tabs={counsellorTabs()}
        referrals={null}
        schedules={{
          board: boardOf([OTHER], 40),
          filter: "needs_action",
          kind: null,
          alone: {
            card: CARD,
            back: "/konseling/kalender?bulan=2026-10#jadwal-konseling",
          },
        }}
        mayFollowUp={true}
        mayKeepSessions={false}
      />,
    );
  }

  it("shows only that request, without the pages of the list", () => {
    const page = alonePage();

    expect(page).toContain("Mahasiswa Uji Layar");
    expect(page).not.toContain("Mahasiswa Uji Lain");
    expect(page).not.toContain("40 permintaan");
  });

  it("says so, with the way back to the whole list and the month kept", () => {
    const page = alonePage();

    expect(page).toContain("Menampilkan satu jadwal dari kalender.");
    expect(page).toMatch(
      /href="\/konseling\/kalender\?bulan=2026-10#jadwal-konseling"[^>]*>Tampilkan semua jadwal</,
    );
  });

  it("puts the way back above the request, and shows no filter", () => {
    const page = alonePage();

    expect(page.indexOf("Tampilkan semua jadwal")).toBeLessThan(
      page.indexOf("Mahasiswa Uji Layar"),
    );
    expect(page).not.toContain("Perlu ditindaklanjuti");
  });

  it("is the place a mark scrolls to", () => {
    expect(alonePage()).toContain('id="jadwal-konseling"');
  });
});
