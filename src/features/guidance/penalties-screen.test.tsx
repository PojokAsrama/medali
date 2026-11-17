// Sample NIMs of this file: 9944260000 to 9944260099. None is added to
// the database.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PenaltiesScreen } from "./penalties-screen";
import { PENALTIES_START } from "./penalty-address";
import type { PenaltyBoard, PenaltyRow } from "./penalty-board";
import type { RincianAsks } from "./penalty-rincian";

vi.mock("next/form", () => ({
  default: ({ children }: { children: unknown }) => children,
}));

vi.mock("./penalty-actions", () => ({
  changePenaltyStatusAction: vi.fn(),
  changePenaltyConditionAction: vi.fn(),
  changePenaltyDecisionAction: vi.fn(),
  correctPenaltyAction: vi.fn(),
  openPenaltyCorrectionAction: vi.fn(),
}));

const ROW: PenaltyRow = {
  id: "p1",
  studentId: "s1",
  name: "Mega Saragih",
  nim: "9944260013",
  program: "D3 Pajak",
  day: "2026-10-14",
  category: "light",
  level: 1,
  status: "imposed",
  socialWorkEndsOn: "2026-10-21",
  version: 1,
};

const DISMISSED: PenaltyRow = {
  ...ROW,
  id: "p2",
  category: "heavy",
  level: 2,
  status: "set",
  socialWorkEndsOn: null,
};

/** "Rincian" is only asked once opened, which a drawing on the server never does. */
const ASKS: RincianAsks = { penalty: async () => null };

function board(rows: PenaltyRow[], menteesOnly = false): PenaltyBoard {
  return {
    numbers: { light: 4, medium: 2, heavy: 1, unfinishedWork: 3 },
    list: { rows, matching: rows.length, page: 1 },
    menteesOnly,
  };
}

function screen(
  rows: PenaltyRow[],
  form: string | null,
  menteesOnly = false,
  mayFollowUp = false,
  params = PENALTIES_START,
  mayCorrect = false,
): string {
  return renderToStaticMarkup(
    <PenaltiesScreen
      tabs={{ pagePath: "pembinaan", tabs: [], open: "disiplin" }}
      board={board(rows, menteesOnly)}
      params={params}
      form={form}
      mayFollowUp={mayFollowUp}
      mayCorrect={mayCorrect}
      asks={ASKS}
    />,
  );
}

function rowOf(shown: string, id: string): string {
  const row = shown.split("<tr>").find((part) => part.includes(`>${id}<`));
  if (!row) throw new Error(`No row for ${id}.`);
  return row;
}

describe("PenaltiesScreen", () => {
  it("shows the four numbers", () => {
    const shown = screen([ROW], null);
    for (const label of [
      "Pelanggaran ringan",
      "Pelanggaran sedang",
      "Pelanggaran berat",
      "Kerja sosial belum selesai",
    ]) {
      expect(shown).toContain(label);
    }
  });

  it("gives a reader the line on who records, and no form", () => {
    const shown = screen([ROW], null);
    expect(shown).toContain(
      "Pencatatan pelanggaran dilakukan oleh Kepala Unit Pembangunan Karakter dan Pembina Disiplin Mahasiswa.",
    );
    expect(shown).not.toContain("Menampilkan mahasiswa binaan Anda.");
  });

  it("gives an account that records the form in place of that line", () => {
    const shown = screen([ROW], "FORMULIR");
    expect(shown).toContain("FORMULIR");
    expect(shown).not.toContain("Pencatatan pelanggaran dilakukan");
  });

  it("tells Pengasuh the list holds their own mentees", () => {
    expect(screen([ROW], null, true)).toContain(
      "Menampilkan mahasiswa binaan Anda.",
    );
  });

  it("shows a penalty with its student, Jenjang, penalty, kerja sosial and status", () => {
    const shown = screen([ROW, DISMISSED], null);
    expect(shown).toContain("Daftar pelanggaran");
    expect(shown).toContain("9944260013 · D3 Pajak");
    expect(shown).toContain("Ringan · jenjang pertama");
    expect(shown).toContain("Teguran lisan tertulis");
    expect(shown).toContain("7 hari");
    expect(shown).toContain("s.d. 21 Okt 2026");
    expect(shown).toContain("Dijatuhkan");
    expect(shown).toContain("Berat · jenjang kedua");
    expect(shown).toContain("Ditetapkan");
    expect(shown).toContain("Rincian");
  });

  it("makes each name open the student's profile over the tab, keeping the search and the page", () => {
    const shown = renderToStaticMarkup(
      <PenaltiesScreen
        tabs={{ pagePath: "pembinaan", tabs: [], open: "disiplin" }}
        board={board([ROW])}
        params={{ ...PENALTIES_START, query: "Mega", page: 2 }}
        form={null}
        mayFollowUp={false}
        mayCorrect={false}
        asks={ASKS}
      />,
    );
    expect(shown).toMatch(
      /<a [^>]*href="\/pembinaan\/disiplin\?cari=Mega&amp;hal=2&amp;profil=s1"[^>]*><b[^>]*>Mega Saragih<\/b><\/a>/,
    );
  });

  it("counts the kerja sosial that is Dijatuhkan or Sedang dijalani, not by its last day", () => {
    const shown = screen([ROW], null);
    expect(shown).toContain("dijatuhkan atau sedang dijalani");
    expect(shown).not.toContain("berakhir hari ini");
  });

  it("gives an account that follows up a status choice of the three, and Ditetapkan as a label that cannot change", () => {
    const shown = screen([ROW, DISMISSED], "FORMULIR", false, true);
    const choices = [
      ...shown.matchAll(
        /<select[^>]*aria-label="Status hukuman"[^>]*>(.*?)<\/select>/g,
      ),
    ];
    expect(choices).toHaveLength(1);
    const options = choices[0]?.[1] ?? "";
    for (const word of ["Dijatuhkan", "Sedang dijalani", "Selesai dijalani"]) {
      expect(options).toContain(`>${word}</option>`);
    }
    expect(options).not.toContain("Ditetapkan");
    expect(shown).toContain(">Ditetapkan</span>");
  });

  it('gives an account that corrects "Ubah" next to "Rincian" on every row but a Ditetapkan one', () => {
    const shown = screen(
      [
        { ...ROW, nim: "9944260021" },
        { ...ROW, id: "p3", nim: "9944260022", status: "served" },
        { ...DISMISSED, nim: "9944260023" },
      ],
      "FORMULIR",
      false,
      true,
      PENALTIES_START,
      true,
    );

    for (const nim of ["9944260021", "9944260022"]) {
      const row = rowOf(shown, `${nim} · D3 Pajak`);
      expect(row).toContain(">Ubah</button>");
      expect(row).toContain(">Rincian</button>");
    }
    const dismissed = rowOf(shown, "9944260023 · D3 Pajak");
    expect(dismissed).toContain(">Rincian</button>");
    expect(dismissed).not.toContain(">Ubah</button>");
  });

  it('gives a reading role no "Ubah"', () => {
    const shown = screen([ROW], null);

    expect(shown).toContain(">Rincian</button>");
    expect(shown).not.toContain(">Ubah</button>");
  });

  it("shows a reader the status as a label, with nothing to choose", () => {
    const shown = screen([{ ...ROW, status: "serving" }], null);
    expect(shown).not.toContain('aria-label="Status hukuman"');
    expect(shown).toContain(">Sedang dijalani</span>");
  });

  it("says there is none yet when nothing is searched or chosen", () => {
    const shown = screen([], null);

    expect(shown).toContain("Belum ada pelanggaran disiplin.");
    expect(shown).not.toContain("pada filter ini");
  });

  it("says so when no penalty matches the search", () => {
    const params = { ...PENALTIES_START, query: "nama lain" };

    expect(screen([], null, false, false, params)).toContain(
      "Tidak ada pelanggaran pada filter ini.",
    );
  });

  it("says so when no penalty matches a chosen status", () => {
    const params = { ...PENALTIES_START, status: "served" as const };

    expect(screen([], null, false, false, params)).toContain(
      "Tidak ada pelanggaran pada filter ini.",
    );
  });

  it("shows the rules of all nine Jenjang with their legal basis", () => {
    const shown = screen([], null);
    expect(shown).toContain("Ketentuan hukuman disiplin");
    for (const basis of [
      "ayat (2) huruf a",
      "ayat (3) huruf c",
      "ayat (4) huruf c",
    ]) {
      expect(shown).toContain(basis);
    }
    expect(shown).toContain("Paling tinggi 70");
    expect(shown).toContain("Mengulang semester berkenaan");
    expect(shown).toContain("8 bulan");
  });
});
