import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { type LeaveListParams, readLeaveListParams } from "./leave-address";
import type { OwnLeave, OwnLeaveRow } from "./own-leave";
import {
  historyKey,
  type OpenReport,
  OwnLeaveTable,
  saidAfterCancel,
} from "./own-leave-view";

vi.mock("./leave-actions", () => ({
  cancelLeaveAction: vi.fn(),
  sendDepartureReportAction: vi.fn(),
  sendReturnReportAction: vi.fn(),
}));

const ROW: OwnLeaveRow = {
  id: "00000000-0000-4000-8000-00000000c001",
  kind: "outing",
  status: "submitted",
  start: "15 Okt 2026, 09.00",
  end: "15 Okt 2026, 15.00",
  length: "6 jam",
  purpose: "Membeli buku kuliah",
  destination: "Bintaro",
  contact: "",
  decisionNote: "",
  covered: [],
  attachment: null,
  attachmentRemoved: null,
  photosRemoved: null,
  departure: { kind: "none" },
  return: { kind: "none" },
  extendedFrom: null,
};

const APPROVED: OwnLeaveRow = { ...ROW, status: "approved" };

function leaveOf(rows: OwnLeaveRow[]): OwnLeave {
  return { dorm: "dana_rakca", rows, matching: rows.length, page: 1 };
}

function table(
  rows: OwnLeaveRow[],
  said: string | null,
  opened: OpenReport | null = null,
): string {
  return renderToStaticMarkup(
    <OwnLeaveTable
      leave={leaveOf(rows)}
      said={said}
      reporting={{
        opened,
        newReportId: "00000000-0000-4000-8000-00000000c0ff",
        onOpen: () => undefined,
        onSent: () => undefined,
      }}
      onCancelled={() => undefined}
      staffList={null}
    />,
  );
}

describe("what a cancel leaves above Riwayat izin saya", () => {
  it("is said only after a cancel that was kept, so a refused one clears it", () => {
    expect(
      saidAfterCancel({ error: null, done: "Pengajuan dibatalkan." }),
    ).toBe("Pengajuan dibatalkan.");
    expect(
      saidAfterCancel({ error: "Izin ini sudah disetujui.", done: null }),
    ).toBeNull();
  });

  it("is dropped on another page of the list and once a new request is kept, but not by the cancel itself", () => {
    const now = leaveOf([ROW]);

    expect(historyKey({ ...now, page: 2 })).not.toBe(historyKey(now));
    expect(historyKey({ ...now, matching: 2 })).not.toBe(historyKey(now));
    expect(
      historyKey({ ...now, rows: [{ ...ROW, status: "cancelled" }] }),
    ).toBe(historyKey(now));
  });
});

describe("the pages of Riwayat izin saya", () => {
  function pagerOf(staffList: LeaveListParams | null): string {
    return renderToStaticMarkup(
      <OwnLeaveTable
        leave={{ ...leaveOf([ROW]), matching: 100 }}
        said={null}
        reporting={{
          opened: null,
          newReportId: "00000000-0000-4000-8000-00000000c0ff",
          onOpen: () => undefined,
          onSent: () => undefined,
        }}
        onCancelled={() => undefined}
        staffList={staffList}
      />,
    );
  }

  it("keep the place of the staff list shown below", () => {
    const staffList = readLeaveListParams({ status: "semua", hal: "3" });

    expect(pagerOf(staffList)).toContain(
      'href="/asrama/izin?status=semua&amp;hal=3&amp;riwayat=2"',
    );
  });

  it("name only their own page for a resident alone", () => {
    expect(pagerOf(null)).toContain('href="/asrama/izin?riwayat=2"');
  });
});

describe("Riwayat izin saya", () => {
  it("says that the return time was extended, and from when", () => {
    const words = "Diperpanjang dari 15 Okt 2026, 12.00";
    const row = { ...APPROVED, extendedFrom: "15 Okt 2026, 12.00" };

    expect(table([row], null)).toContain(words);
    expect(table([APPROVED], null)).not.toContain("Diperpanjang");
  });

  it("offers Batalkan on a request that waits", () => {
    expect(table([ROW], null)).toContain(">Batalkan</button>");
  });

  it("keeps Pengajuan dibatalkan. above the list once the row is Dibatalkan and its button is gone", () => {
    const shown = table(
      [{ ...ROW, status: "cancelled" }],
      "Pengajuan dibatalkan.",
    );

    expect(shown).toContain("Pengajuan dibatalkan.");
    expect(shown).toContain(">Dibatalkan</span>");
    expect(shown).not.toContain(">Batalkan</button>");
  });

  it("shows the picture of a request by its name, to be opened, and nothing for a request sent without one", () => {
    const attachment = {
      name: "bukti-izin.jpg",
      isPdf: false,
      facts: "Gambar · 12 KB",
    };

    const withPicture = table([{ ...ROW, attachment }], null);
    const without = table([ROW], null);

    expect(withPicture).toContain("Lampiran: ");
    expect(withPicture).toContain(">bukti-izin.jpg</button>");
    expect(without).not.toContain("Lampiran:");
  });

  it("says why the picture was removed in place of it", () => {
    const removed = table(
      [
        {
          ...APPROVED,
          attachmentRemoved: "Lampiran dihapus setelah izin disetujui",
        },
      ],
      null,
    );

    expect(removed).toContain("Lampiran dihapus setelah izin disetujui");
    expect(removed).not.toContain("<button");
  });
});

describe("leaving the dorm in Riwayat izin saya", () => {
  it("says when Lapor keluar asrama opens, before that", () => {
    const shown = table(
      [
        {
          ...APPROVED,
          departure: { kind: "opens", at: "15 Okt 2026, 08.30" },
        },
      ],
      null,
    );

    expect(shown).toContain("Lapor keluar dibuka 15 Okt 2026, 08.30");
    expect(shown).not.toContain(">Lapor keluar asrama</button>");
  });

  it("offers Lapor keluar asrama once it opens, and shows Sudah lapor keluar with its time once sent", () => {
    const open = table([{ ...APPROVED, departure: { kind: "open" } }], null);
    const sent = table(
      [
        {
          ...APPROVED,
          departure: { kind: "sent", sentAt: "15 Okt 2026, 09.04" },
        },
      ],
      null,
    );

    expect(open).toContain(">Lapor keluar asrama</button>");
    expect(sent).toContain("Sudah lapor keluar 15 Okt 2026, 09.04");
    expect(sent).not.toContain(">Lapor keluar asrama</button>");
  });

  it("opens only the camera under the request, with Buka kamera and no file picker", () => {
    const shown = table([{ ...APPROVED, departure: { kind: "open" } }], null, {
      id: APPROVED.id,
      kind: "departure",
    });

    expect(shown).toContain(
      "Ambil foto diri saat keluar asrama dengan kamera.",
    );
    expect(shown).toContain(">Buka kamera</button>");
    expect(shown).not.toContain('type="file"');
    expect(shown).not.toContain(">Lapor keluar asrama</button>");
  });
});

describe("the return from leave in Riwayat izin saya", () => {
  it("says when the report opens, before that", () => {
    const shown = table(
      [{ ...APPROVED, return: { kind: "opens", at: "15 Okt 2026, 14.30" } }],
      null,
    );

    expect(shown).toContain("Lapor kembali dibuka 15 Okt 2026, 14.30");
    expect(shown).not.toContain("Lapor kembali ke asrama");
  });

  it("offers Lapor kembali ke asrama once it opens, and after a rejection with its note", () => {
    const open = table(
      [{ ...APPROVED, return: { kind: "open", rejectionNote: null } }],
      null,
    );
    const rejected = table(
      [
        {
          ...APPROVED,
          return: { kind: "open", rejectionNote: "Foto buram." },
        },
      ],
      null,
    );

    expect(open).toContain(">Lapor kembali ke asrama</button>");
    expect(rejected).toContain("Laporan kembali ditolak: Foto buram.");
    expect(rejected).toContain(">Lapor kembali ke asrama</button>");
  });

  it("says Lapor keluar dulu sebelum lapor kembali instead of offering Lapor kembali ke asrama before the resident reported out", () => {
    const shown = table(
      [
        {
          ...APPROVED,
          departure: { kind: "open" },
          return: { kind: "needsDeparture" },
        },
      ],
      null,
    );

    expect(shown).toContain("Lapor keluar dulu sebelum lapor kembali.");
    expect(shown).not.toContain(">Lapor kembali ke asrama</button>");
    expect(shown).toContain(">Lapor keluar asrama</button>");
  });

  it("shows a report that waits as Menunggu verifikasi BAM, with how late and when it was sent", () => {
    const shown = table(
      [
        {
          ...APPROVED,
          return: {
            kind: "sent",
            status: "waiting",
            sentAt: "15 Okt 2026, 15.12",
            timeliness: { late: true, words: "Terlambat 12 menit" },
          },
        },
      ],
      null,
    );

    expect(shown).toContain(">Menunggu verifikasi BAM</span>");
    expect(shown).toContain(">Terlambat 12 menit</span>");
    expect(shown).toContain("Lapor 15 Okt 2026, 15.12");
  });

  it("shows the actual return of leave that is Selesai", () => {
    const shown = table(
      [
        {
          ...ROW,
          status: "completed",
          return: {
            kind: "back",
            returnedAt: "15 Okt 2026, 14.50",
            timeliness: { late: false, words: "Tepat waktu" },
          },
        },
      ],
      null,
    );

    expect(shown).toContain(">Selesai</span>");
    expect(shown).toContain("Kembali 15 Okt 2026, 14.50");
    expect(shown).toContain(">Tepat waktu</span>");
  });

  it("opens the camera under the request, with the return time and only Buka kamera to take a photo", () => {
    const shown = table(
      [{ ...APPROVED, return: { kind: "open", rejectionNote: null } }],
      null,
      { id: APPROVED.id, kind: "return" },
    );

    expect(shown).toContain("Batas kembali <b>15 Okt 2026, 15.00</b>");
    expect(shown).toContain(">Buka kamera</button>");
    expect(shown).not.toContain('type="file"');
    expect(shown).not.toContain(">Lapor kembali ke asrama</button>");
  });
});
