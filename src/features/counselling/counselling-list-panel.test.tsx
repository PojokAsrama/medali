// Sample NIMs of this file: 9986330100 to 9986330199.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SessionHistory, SessionView } from "@/mental-health/session-view";
import {
  FOLLOW_UP_WORDS,
  SESSION_KIND_WORDS,
} from "@/mental-health/session-words";
import { CASE_CHANGED_SINCE, stillScheduled } from "./case-words";
import { STUDENT_NOT_FOUND } from "./consent-words";
import type { CounsellingListParams } from "./counselling-list-address";
import {
  CounsellingListPart,
  type CounsellorStudents,
  messageAbove,
} from "./counselling-list-panel";
import {
  CounsellingListTable,
  StudentSessions,
} from "./counselling-list-table";
import type { CounsellingStudentRow } from "./counselling-list-view";
import {
  NO_COUNSELLING_DATA,
  NOBODY_ON_FILTER,
} from "./counselling-list-words";
import { StudentsTab } from "./counselling-tab-screens";
import { counsellorTabs } from "./test-tabs";

const ROW: CounsellingStudentRow = {
  studentId: "00000000-0000-4000-8000-000000000001",
  name: "Ani Daftar",
  nim: "9986330101",
  program: "D3 Akuntansi",
  status: "open",
  consent: null,
  sessions: 0,
  nextDay: null,
  schedule: null,
  sharing: null,
  whatsapp: null,
  screening: null,
};

const BUSY: CounsellingStudentRow = {
  ...ROW,
  studentId: "00000000-0000-4000-8000-000000000002",
  name: "Budi Daftar",
  nim: "9986330102",
  consent: "approved",
  sessions: 2,
  nextDay: "2026-10-28",
  schedule: { status: "scheduled", day: "2026-10-26", hour: "10:00" },
  sharing: "published",
};

const REACHABLE: CounsellingStudentRow = {
  ...ROW,
  studentId: "00000000-0000-4000-8000-000000000003",
  name: "Citra Daftar",
  nim: "9986330103",
  whatsapp: "6281200000103",
};

const ALL: CounsellingListParams = {
  query: "",
  filter: "all",
  status: null,
  page: 1,
};

function studentsOf(
  rows: CounsellingStudentRow[],
  params: CounsellingListParams = ALL,
  matching = rows.length,
): CounsellorStudents {
  return {
    numbers: { waitingConsent: 3, recentSessions: 12 },
    list: { rows, matching, page: params.page },
    params,
    mayClose: true,
  };
}

function render(
  rows: CounsellingStudentRow[],
  params: CounsellingListParams = ALL,
  matching = rows.length,
): string {
  return renderToStaticMarkup(
    <CounsellingListPart students={studentsOf(rows, params, matching)} />,
  );
}

describe("the numbers of Daftar mahasiswa", () => {
  it("show Menunggu persetujuan of form consent and Sesi 30 hari terakhir", () => {
    const html = render([ROW]);
    expect(html).toContain("Menunggu persetujuan");
    expect(html).toContain("form consent");
    expect(html).toContain("Sesi 30 hari terakhir");
    expect(html).toMatch(/>3<\/dd>/);
    expect(html).toMatch(/>12<\/dd>/);
  });
});

describe("Daftar mahasiswa on Konseling", () => {
  it("shows name, NIM and program studi, and - or Belum diminta where nothing is under way", () => {
    const html = render([ROW]);
    expect(html).toContain("Daftar mahasiswa");
    expect(html).toContain("Ani Daftar");
    expect(html).toContain("9986330101 · D3 Akuntansi");
    expect(html).toContain("Belum diminta");
    expect(html).toContain('data-title="Konseling">-<');
    expect(html).toContain('data-title="Jadwal">-<');
    expect(html).toContain('data-title="Publikasi">-<');
  });

  it("shows the consent, the sessions with the next one, the active schedule and the sharing", () => {
    const html = render([BUSY]);
    expect(html).toContain("Disetujui");
    expect(html).toContain("2 sesi, berikutnya 28 Okt 2026");
    expect(html).toContain("Dijadwalkan, 26 Okt 2026 pukul 10:00");
    expect(html).toContain("Dipublikasikan");
  });

  it("makes each row a card on a phone", () => {
    const html = render([ROW]);
    expect(html).toMatch(/<table class="[^"]*stacked/);
    for (const title of [
      "Mahasiswa",
      "Persetujuan",
      "Konseling",
      "Jadwal",
      "Skor SRQ-20",
      "Skrining Awal",
      "Publikasi",
      "Status",
    ]) {
      expect(html).toContain(`data-title="${title}"`);
    }
  });

  it("says Belum ada data konseling. when nothing exists yet", () => {
    const html = render([]);
    expect(NO_COUNSELLING_DATA).toBe("Belum ada data konseling.");
    expect(html).toContain(NO_COUNSELLING_DATA);
    expect(html).not.toContain("<table");
  });
});

describe("the search, the filter and the pages of Daftar mahasiswa", () => {
  it("offers Cari nama atau NIM and the four choices of the filter, keeping what was chosen", () => {
    const html = render([BUSY], {
      query: "Budi",
      filter: "approved",
      status: null,
      page: 1,
    });
    expect(html).toContain('placeholder="Cari nama atau NIM"');
    expect(html).toContain('value="Budi"');
    for (const words of [
      "Semua",
      "Menunggu persetujuan",
      "Disetujui",
      "Ada sesi berikutnya",
    ]) {
      expect(html).toContain(`>${words}</option>`);
    }
    expect(html).toMatch(/<option value="disetujui" selected="">/);
  });

  it("offers Semua status, Open and Closed, keeping what was chosen", () => {
    const html = render([], { ...ALL, status: "closed" });
    expect(html).toContain('aria-label="Status konseling"');
    expect(html).toContain(">Semua status</option>");
    expect(html).toContain('<option value="open">Open</option>');
    expect(html).toContain('<option value="closed" selected="">Closed');
    expect(html).toContain(NOBODY_ON_FILTER);
  });

  it("says Tidak ada mahasiswa pada filter ini. when nothing matches", () => {
    const html = render([], {
      query: "Zz",
      filter: "all",
      status: null,
      page: 1,
    });
    expect(NOBODY_ON_FILTER).toBe("Tidak ada mahasiswa pada filter ini.");
    expect(html).toContain(NOBODY_ON_FILTER);
    expect(html).not.toContain(NO_COUNSELLING_DATA);
  });

  it("steps to the next 20 with the search and the filter kept", () => {
    const rows = Array.from({ length: 20 }, (_, place) => ({
      ...ROW,
      studentId: `00000000-0000-4000-8000-0000000001${String(place).padStart(2, "0")}`,
    }));
    const html = render(
      rows,
      { query: "Ani", filter: "waiting", status: null, page: 1 },
      21,
    );
    expect(html).toContain("1–20 dari 21 mahasiswa");
    expect(html).toContain(
      'href="/konseling/mahasiswa?cari=Ani&amp;filter=menunggu-persetujuan&amp;hal-mahasiswa=2"',
    );
  });
});

describe("the tab Daftar Mahasiswa with Daftar mahasiswa", () => {
  it("shows it to Konselor under the panels", () => {
    const page = renderToStaticMarkup(
      <StudentsTab
        tabs={counsellorTabs("mahasiswa")}
        mayManageConsent={true}
        mayKeepSessions={false}
        mayShare={true}
        students={studentsOf([ROW])}
        asked={null}
      />,
    );
    const consent = page.indexOf("Persetujuan konseling");
    const sharing = page.indexOf("Publikasi data kesehatan mental");
    const list = page.indexOf("Daftar mahasiswa");
    expect(consent).toBeGreaterThan(-1);
    expect(sharing).toBeGreaterThan(consent);
    expect(list).toBeGreaterThan(sharing);
  });

  it("shows nothing of it without the list", () => {
    const page = renderToStaticMarkup(
      <StudentsTab
        tabs={counsellorTabs("mahasiswa")}
        mayManageConsent={true}
        mayKeepSessions={false}
        mayShare={false}
        students={null}
        asked={null}
      />,
    );
    expect(page).not.toContain("Daftar mahasiswa");
    expect(page).not.toContain("Sesi 30 hari terakhir");
  });
});

describe("Rincian and Buka of a row", () => {
  it("offers Rincian, closed, with no session or note loaded with the list", () => {
    const html = render([BUSY]);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain(">Rincian</button>");
    expect(html).not.toContain("Riwayat sesi");
    expect(html).not.toContain(">Tutup<");
  });

  it("offers Buka only where the panels above may show the student", () => {
    const without = render([BUSY]);
    const offered = renderToStaticMarkup(
      <CounsellingListPart
        students={studentsOf([BUSY])}
        onOpen={() => undefined}
      />,
    );
    expect(without).not.toContain(">Buka</button>");
    expect(offered).toContain(">Buka</button>");
  });

  it("shows Buka to Konselor on the tab Daftar Mahasiswa", () => {
    const page = renderToStaticMarkup(
      <StudentsTab
        tabs={counsellorTabs("mahasiswa")}
        mayManageConsent={true}
        mayKeepSessions={false}
        mayShare={true}
        students={studentsOf([BUSY])}
        asked={null}
      />,
    );
    expect(page).toContain(">Buka</button>");
  });
});

describe("the WhatsApp number of a row", () => {
  const WHATSAPP_LINK =
    '<a href="https://wa.me/6281200000103" target="_blank" rel="noopener noreferrer"';

  it("shows the number right after Prodi", () => {
    const html = render([REACHABLE]);
    expect(html).toContain("9986330103 · D3 Akuntansi · 6281200000103");
  });

  it("offers WhatsApp right of Buka, opening an empty chat in a new tab, styled as Buka", () => {
    const html = renderToStaticMarkup(
      <CounsellingListPart
        students={studentsOf([REACHABLE])}
        onOpen={() => undefined}
      />,
    );
    const buka = html.indexOf(">Buka</button>");
    const whatsapp = html.indexOf(WHATSAPP_LINK);
    expect(buka).toBeGreaterThan(-1);
    expect(whatsapp).toBeGreaterThan(buka);
    expect(html).toMatch(
      /<a href="https:\/\/wa.me\/6281200000103"[^>]* class="[^"]*quiet[^"]*">WhatsApp<\/a>/,
    );
  });

  it("shows no number and no WhatsApp for a student without one", () => {
    const html = render([ROW]);
    expect(html).toContain("9986330101 · D3 Akuntansi<");
    expect(html).not.toContain("wa.me");
    expect(html).not.toContain(">WhatsApp<");
  });
});

describe("the SRQ-20 of a row", () => {
  const SCREENED: CounsellingStudentRow = {
    ...ROW,
    screening: { score: 14, endingLife: false },
  };
  const AT_RISK: CounsellingStudentRow = {
    ...ROW,
    screening: { score: 3, endingLife: true },
  };

  it("has Skor SRQ-20 then Skrining Awal right of Jadwal, before Publikasi", () => {
    const html = render([SCREENED]);
    const heads = [...html.matchAll(/<th>([^<]*)<\/th>/g)].map(
      (found) => found[1],
    );
    expect(heads).toEqual([
      "Mahasiswa",
      "Persetujuan",
      "Konseling",
      "Jadwal",
      "Skor SRQ-20",
      "Skrining Awal",
      "Publikasi",
      "Status",
    ]);
    expect(html.indexOf('data-title="Jadwal"')).toBeLessThan(
      html.indexOf('data-title="Skor SRQ-20"'),
    );
    expect(html.indexOf('data-title="Skor SRQ-20"')).toBeLessThan(
      html.indexOf('data-title="Skrining Awal"'),
    );
    expect(html.indexOf('data-title="Skrining Awal"')).toBeLessThan(
      html.indexOf('data-title="Publikasi"'),
    );
  });

  it("shows the score as a plain number, and no label without Ya to ending one's life", () => {
    const html = render([SCREENED]);
    expect(html).toContain('<td data-title="Skor SRQ-20">14</td>');
    expect(html).toContain('<td data-title="Skrining Awal"></td>');
    expect(html).not.toContain("Ada pikiran mengakhiri hidup");
  });

  it("shows the red label with Ya to ending one's life", () => {
    const html = render([AT_RISK]);
    expect(html).toContain('<td data-title="Skor SRQ-20">3</td>');
    expect(html).toMatch(
      /<td data-title="Skrining Awal"><span class="[^"]*badge[^"]*severe[^"]*">Ada pikiran mengakhiri hidup<\/span><\/td>/,
    );
  });

  it("shows — and no label without a screening", () => {
    const html = render([ROW]);
    expect(html).toContain('<td data-title="Skor SRQ-20">—</td>');
    expect(html).toContain('<td data-title="Skrining Awal"></td>');
  });
});

describe("the status of a row", () => {
  const CLOSED: CounsellingStudentRow = {
    ...REACHABLE,
    name: "Dina Daftar",
    status: "closed",
  };

  it("says Open with Tutup sesi, and Closed with Buka kembali", () => {
    const open = render([REACHABLE]);
    expect(open).toMatch(/data-title="Status"><span[^>]*>Open<\/span>/);
    expect(open).toContain(">Tutup sesi</button>");
    expect(open).not.toContain("Buka kembali");

    const closed = render([CLOSED]);
    expect(closed).toMatch(/data-title="Status"><span[^>]*>Closed<\/span>/);
    expect(closed).toContain(">Buka kembali</button>");
    expect(closed).not.toContain("Tutup sesi");
  });

  it("has its button last in the row, right of WhatsApp", () => {
    expect(render([REACHABLE])).toMatch(
      />WhatsApp<\/a><button[^>]*>Tutup sesi<\/button><\/td><\/tr>/,
    );
  });

  it("has no button for an account that may not close a counselling", () => {
    const html = renderToStaticMarkup(
      <CounsellingListPart
        students={{ ...studentsOf([ROW, CLOSED]), mayClose: false }}
      />,
    );
    expect(html).not.toContain("Tutup sesi");
    expect(html).not.toContain("Buka kembali");
  });
});

describe("what a press on the status says", () => {
  const { studentId } = ROW;
  const NOTHING_SAID = { error: null, done: null };

  function under(row: CounsellingStudentRow, error: string): string {
    return renderToStaticMarkup(
      <CounsellingListTable rows={[row]} refused={{ studentId, error }} />,
    );
  }

  it("is above the list for a change, whether or not the row is still in it", () => {
    const outcome = { kind: "kept", done: "Ditutup." } as const;
    const said = { studentId, outcome };
    const message = { error: null, done: "Ditutup." };
    expect(messageAbove(said, [ROW])).toEqual(message);
    expect(messageAbove(said, [])).toEqual(message);
  });

  it("is under the row for a refusal, and above the list once the row left it", () => {
    const outcome = { kind: "refused", error: CASE_CHANGED_SINCE } as const;
    const said = { studentId, outcome };
    expect(messageAbove(said, [ROW, BUSY])).toEqual(NOTHING_SAID);
    expect(under(ROW, CASE_CHANGED_SINCE)).toContain(CASE_CHANGED_SINCE);
    expect(under(BUSY, CASE_CHANGED_SINCE)).not.toContain(CASE_CHANGED_SINCE);
    expect(messageAbove(said, [BUSY])).toEqual({
      error: CASE_CHANGED_SINCE,
      done: null,
    });
  });

  it("drops the refusal of an active schedule once that is over", () => {
    const words = stillScheduled(ROW.name);
    const scheduled = { ...ROW, schedule: BUSY.schedule };
    expect(under(scheduled, words)).toContain(words);
    expect(under(ROW, words)).not.toContain(words);
  });

  it("is nothing before a press", () => {
    expect(messageAbove(null, [ROW])).toEqual(NOTHING_SAID);
  });
});

describe("an opened Rincian", () => {
  const SESSION: SessionView = {
    id: "00000000-0000-4000-8000-000000000101",
    day: "2026-10-19",
    kind: "individual_in_person",
    topic: "academic",
    notes: "Catatan rahasia uji.",
    followUp: "next_session",
    nextDay: "2026-10-28",
    counsellorName: "Konselor Uji",
    changed: null,
    version: "2026-10-19T03:00:00.000Z",
  };

  function opened(history: SessionHistory): string {
    return renderToStaticMarkup(
      <StudentSessions
        opened={{ ok: true, value: history }}
        pending={false}
        onMore={() => undefined}
      />,
    );
  }

  it("shows each session's date, Jenis, Topik, konselor, Tindak lanjut, Sesi berikutnya and notes, with no Ubah", () => {
    const html = opened({ items: [SESSION], hasMore: false });
    expect(html).toContain("19 Okt 2026");
    expect(html).toContain(SESSION_KIND_WORDS.individual_in_person);
    expect(html).toContain("Akademik");
    expect(html).toContain("Konselor Konselor Uji");
    expect(html).toContain(FOLLOW_UP_WORDS.next_session);
    expect(html).toContain("sesi berikutnya 28 Okt 2026");
    expect(html).toContain("Catatan rahasia uji.");
    expect(html).not.toContain(">Ubah</button>");
  });

  it("says Belum ada sesi. without a session", () => {
    expect(opened({ items: [], hasMore: false })).toContain("Belum ada sesi.");
  });

  it("says why it was refused", () => {
    const html = renderToStaticMarkup(
      <StudentSessions
        opened={{ ok: false, error: STUDENT_NOT_FOUND }}
        pending={false}
        onMore={() => undefined}
      />,
    );
    expect(html).toContain(STUDENT_NOT_FOUND);
  });
});
