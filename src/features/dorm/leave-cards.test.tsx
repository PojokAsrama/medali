// Sample NIMs of this file: 9937970000 to 9937970099. None is added to
// the database.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { LeaveCard } from "./leave-card";
import { cardAfter, LeaveCards, type LeaveRights } from "./leave-cards";
import { OWN_RECORD_NOTE } from "./own-record";
import type { DepartureCard, ReportCard } from "./return-card";

vi.mock("./leave-actions", () => ({
  decideLeaveAction: vi.fn(),
  reviewLeaveAction: vi.fn(),
  reviewSickLeaveAction: vi.fn(),
  verifyReturnAction: vi.fn(),
  checkReturnAction: vi.fn(),
  validateReturnAction: vi.fn(),
  extendLeaveAction: vi.fn(),
  extendSickLeaveAction: vi.fn(),
}));

const REPORT: ReportCard = {
  id: "00000000-0000-4000-8000-0000000000b1",
  hasPhoto: true,
  removed: null,
  status: "waiting",
  sentAt: "14 Okt 2026, 16.12",
  timeliness: { late: true, words: "Terlambat 12 menit" },
  verification: null,
  validation: null,
};

const DEPARTURE: DepartureCard = {
  id: "00000000-0000-4000-8000-0000000000d1",
  hasPhoto: true,
  sentAt: "14 Okt 2026, 09.04",
};

const ANI = "00000000-0000-4000-8000-0000000000a1";

const CARD: LeaveCard = {
  id: "00000000-0000-4000-8000-0000000000c1",
  studentId: ANI,
  kind: "outing",
  status: "approved",
  start: "14 Okt 2026, 09.00",
  end: "14 Okt 2026, 16.00",
  endsAt: "2026-10-14T16:00",
  extendsUntil: "2026-10-15T16:00",
  extensions: [],
  length: "7 jam",
  purpose: "Membeli buku kuliah",
  destination: "Bintaro",
  contact: "0812",
  decisionNote: "",
  covered: [],
  attachment: null,
  attachmentRemoved: null,
  photosRemoved: null,
  name: "Penghuni Contoh",
  nim: "9937970001",
  room: "Asrama Dana Rakca, kamar 101",
  decision: { by: "Pengelola Contoh", note: "" },
  warnings: [],
  departure: DEPARTURE,
  report: REPORT,
  isOut: false,
  isLate: false,
  returned: null,
  specialReason: null,
  recommendations: [],
};

const NONE: LeaveRights = {
  decide: false,
  verify: false,
  check: false,
  validate: false,
  record: false,
  photos: true,
  reviewers: [],
  extend: "none",
};
const BAM: LeaveRights = { ...NONE, verify: true, record: true };
const MANAGER: LeaveRights = {
  ...NONE,
  decide: true,
  validate: true,
  record: true,
};

const COMPLIANCE: LeaveRights = {
  ...NONE,
  photos: false,
  reviewers: ["compliance"],
};

const NOTHING_DONE = {
  leave: null,
  report: null,
  recordedAt: null,
  recommendations: null,
};

function shown(
  card: LeaveCard,
  rights: LeaveRights,
  ownStudentId: string | null = null,
): string {
  return renderToStaticMarkup(
    <LeaveCards
      cards={[card]}
      rights={rights}
      ownStudentId={ownStudentId}
      asOf="2026-10-14T17:00"
      emptyWords="Kosong"
    />,
  );
}

const OUT: LeaveCard = { ...CARD, report: null, isOut: true };

function withReport(more: Partial<ReportCard>): LeaveCard {
  return { ...CARD, report: { ...REPORT, ...more } };
}

describe("the picture of a request on a card", () => {
  it("shows Lampiran with the picture's name, to be opened, to every role that reads the card", () => {
    const attachment = {
      name: "bukti-izin.jpg",
      isPdf: false,
      facts: "Gambar · 12 KB",
    };

    for (const rights of [NONE, MANAGER]) {
      const card = shown({ ...CARD, attachment }, rights);

      expect(card).toContain("<dt>Lampiran</dt>");
      expect(card).toContain(">bukti-izin.jpg</button>");
    }
  });

  it("shows no Lampiran on a request sent without a picture", () => {
    expect(shown(CARD, MANAGER)).not.toContain("<dt>Lampiran</dt>");
  });

  it("says why the picture was removed under Lampiran", () => {
    const card = shown(
      {
        ...CARD,
        attachmentRemoved: "Lampiran dihapus setelah izin disetujui",
      },
      NONE,
    );

    expect(card).toContain(
      "<dt>Lampiran</dt><dd>Lampiran dihapus setelah izin disetujui</dd>",
    );
  });
});

describe("Keluar and Masuk on a card", () => {
  it("shows both photos side by side, each with the resident's name and the server's time over it", () => {
    const card = shown(CARD, NONE);

    expect(card).toContain(">Keluar</b>");
    expect(card).toContain(">Masuk</b>");
    expect(card).toContain(`src="/asrama/izin/foto-keluar/${DEPARTURE.id}"`);
    expect(card).toContain(`src="/asrama/izin/foto/${REPORT.id}"`);
    expect(card).toContain(
      "<span>Penghuni Contoh</span><span>14 Okt 2026, 09.04</span></figcaption>",
    );
    expect(card).toContain(
      "<span>Penghuni Contoh</span><span>14 Okt 2026, 16.12</span></figcaption>",
    );
  });

  it("are not shown to a role that reviews the requests but does not see leave", () => {
    const card = shown(CARD, { ...NONE, photos: false });

    expect(card).not.toContain(">Keluar</b>");
    expect(card).not.toContain("/asrama/izin/foto");
  });

  it("are shown to BAM - KI on leave with a report of a return", () => {
    const ki: LeaveRights = { ...COMPLIANCE, check: true };

    expect(shown(CARD, ki)).toContain(
      `src="/asrama/izin/foto-keluar/${DEPARTURE.id}"`,
    );
    expect(shown(CARD, ki)).toContain(`src="/asrama/izin/foto/${REPORT.id}"`);
  });

  it("show BAM - KI the photo of leaving with its name and time before a report of a return, also past the return time", () => {
    const ki: LeaveRights = { ...COMPLIANCE, check: true };

    for (const card of [OUT, { ...OUT, isLate: true }]) {
      const html = shown(card, ki);
      expect(html).toContain(`src="/asrama/izin/foto-keluar/${DEPARTURE.id}"`);
      expect(html).toContain(
        "<span>Penghuni Contoh</span><span>14 Okt 2026, 09.04</span></figcaption>",
      );
      expect(html).toContain("Belum lapor kembali");
    }
  });

  it("tell BAM - KI Belum lapor keluar while the resident has not reported leaving", () => {
    const ki: LeaveRights = { ...COMPLIANCE, check: true };

    expect(shown({ ...OUT, departure: null }, ki)).toContain(
      "Belum lapor keluar",
    );
  });

  it("says Belum lapor keluar and Belum lapor kembali while there is no report", () => {
    const card = shown({ ...OUT, departure: null }, NONE);

    expect(card).toContain("Belum lapor keluar");
    expect(card).toContain("Belum lapor kembali");
  });

  it("says so when the photo of leaving is not kept here", () => {
    const card = shown(
      { ...CARD, departure: { ...DEPARTURE, hasPhoto: false } },
      NONE,
    );

    expect(card).toContain("Foto tidak tersimpan di sini.");
    expect(card).not.toContain("/asrama/izin/foto-keluar/");
  });

  it("say the photos were removed after an on-time return, and keep the server's times", () => {
    const card = shown(
      {
        ...CARD,
        status: "completed",
        photosRemoved: "Foto dihapus setelah kembali tepat waktu",
      },
      NONE,
    );

    expect(card).not.toContain("/asrama/izin/foto");
    expect(card.split("Foto dihapus setelah kembali tepat waktu")).toHaveLength(
      3,
    );
    expect(card).toContain("<span>14 Okt 2026, 09.04</span>");
    expect(card).toContain("<span>14 Okt 2026, 16.12</span>");
  });

  it("are not shown on ITMK, nor on leave that waits, was rejected or cancelled", () => {
    const itmk = shown(
      { ...CARD, kind: "skip_activities", departure: null, report: null },
      NONE,
    );
    expect(itmk).not.toContain(">Keluar</b>");
    for (const status of ["submitted", "rejected", "cancelled"] as const) {
      const card = shown(
        { ...CARD, status, departure: null, report: null },
        NONE,
      );
      expect(card).not.toContain(">Keluar</b>");
    }
  });
});

describe("the report of a return on a card", () => {
  it("shows the photo, when it was sent, where it stands and how late", () => {
    const card = shown(CARD, NONE);

    expect(card).toContain(`src="/asrama/izin/foto/${REPORT.id}"`);
    expect(card).toContain("Lapor kembali 14 Okt 2026, 16.12");
    expect(card).toContain(">Menunggu verifikasi BAM</span>");
    expect(card).toContain(">Terlambat 12 menit</span>");
  });

  it("offers Verifikasi and Tolak to BAM - BPHK on a report that waits for BAM", () => {
    const card = shown(CARD, BAM);

    expect(card).toContain(">Verifikasi</button>");
    expect(card).toContain(">Tolak</button>");
    expect(card).not.toContain("Validasi kembali");
    expect(card).not.toContain(">Kembali tepat waktu</option>");
  });

  it("offers Setujui and Tolak to BAM - KI on a report that waits for BAM, and nothing once it no longer waits", () => {
    const ki: LeaveRights = { ...COMPLIANCE, check: true };
    const card = shown(CARD, ki);
    const verified = shown(
      withReport({
        status: "verified",
        verification: { by: "Bima BAM", result: "Diverifikasi", note: "" },
      }),
      ki,
    );

    expect(card).toContain(">Setujui</button>");
    expect(card).toContain(">Tolak</button>");
    expect(card).toContain('maxLength="500"');
    expect(card).not.toContain(">Verifikasi</button>");
    expect(verified).not.toContain("<button");
  });

  it("shows BAM - KI the line in place of Setujui and Tolak on their own report", () => {
    const card = shown(CARD, { ...COMPLIANCE, check: true }, ANI);

    expect(card).toContain(OWN_RECORD_NOTE);
    expect(card).not.toContain("<button");
  });

  it("asks Pengelola Asrama for the Catatan of the return beside Validasi kembali", () => {
    const verified = shown(
      withReport({
        status: "verified",
        verification: { by: "Bima BAM", result: "Diverifikasi", note: "" },
      }),
      MANAGER,
    );

    expect(verified).toContain(">Kembali tepat waktu</option>");
    expect(verified).toContain(">Tidak jadi keluar</option>");
    expect(verified).toContain('aria-label="Catatan keputusan"');
  });

  it("tells Pengelola Asrama that a report waits for BAM, and offers Validasi kembali once BAM verified", () => {
    const waiting = shown(CARD, MANAGER);
    const verified = shown(
      withReport({
        status: "verified",
        verification: { by: "Bima BAM", result: "Diverifikasi", note: "" },
      }),
      MANAGER,
    );

    expect(waiting).toContain("Menunggu verifikasi Badan Asrama Mahasiswa.");
    expect(waiting).not.toContain(">Validasi kembali</button>");
    expect(verified).toContain(">Validasi kembali</button>");
    expect(verified).toContain("BAM: Diverifikasi (Bima BAM)");
  });

  it("shows both decisions and who made them, and offers nothing to a role that only reads", () => {
    const card = shown(
      withReport({
        status: "validated",
        verification: { by: "Bima BAM", result: "Diverifikasi", note: "Jelas" },
        validation: { by: "Pak Pengelola", result: "Divalidasi", note: "" },
      }),
      NONE,
    );

    expect(card).toContain("BAM: Diverifikasi · Jelas (Bima BAM)");
    expect(card).toContain("Pengelola: Divalidasi (Pak Pengelola)");
    expect(card).not.toContain("<button");
  });

  it("says where no photo was kept", () => {
    expect(shown(withReport({ hasPhoto: false }), NONE)).toContain(
      "Foto tidak tersimpan di sini.",
    );
  });
});

describe("Catat sudah kembali on a card", () => {
  it("is offered to BAM - BPHK and Pengelola Asrama on leave that is out, with Waktu kembali up to now", () => {
    for (const rights of [BAM, MANAGER]) {
      const card = shown(OUT, rights);

      expect(card).toContain(">Catat sudah kembali</button>");
      expect(card).toContain('type="datetime-local"');
      expect(card).toContain('max="2026-10-14T17:00"');
      expect(card).toContain("Batas kembali 14 Okt 2026, 16.00");
    }
  });

  it("asks for the Catatan beside it, with the four choices and no text box until Lainnya", () => {
    const card = shown(OUT, MANAGER);

    expect(card).toContain("Catatan");
    for (const words of [
      "Pilih catatan",
      "Kembali tepat waktu",
      "Terlambat kembali",
      "Tidak jadi keluar",
      "Lainnya",
    ]) {
      expect(card).toContain(`>${words}</option>`);
    }
    expect(card).not.toContain('aria-label="Catatan Lainnya"');
  });

  it("is not offered to a role that only reads, nor on leave that is not out", () => {
    expect(shown(OUT, NONE)).not.toContain("Catat sudah kembali");
    expect(shown({ ...OUT, isOut: false }, MANAGER)).not.toContain(
      "Catat sudah kembali",
    );
  });

  it("shows the actual return, how late, and who recorded it", () => {
    const card = shown(
      {
        ...CARD,
        status: "completed",
        report: null,
        returned: {
          at: "14 Okt 2026, 16.20",
          timeliness: { late: true, words: "Terlambat 20 menit" },
          recordedBy: "Bima BAM",
          note: "Catatan: Terlambat kembali",
        },
      },
      NONE,
    );

    expect(card).toContain("Kembali aktual");
    expect(card).toContain(">Terlambat 20 menit</span>");
    expect(card).toContain("Kembali dicatat Bima BAM (dicatat langsung).");
    expect(card).toContain("Catatan: Terlambat kembali");
  });

  it("shows no Catatan line on a return closed before notes", () => {
    const card = shown(
      {
        ...CARD,
        status: "completed",
        report: null,
        returned: {
          at: "14 Okt 2026, 16.20",
          timeliness: { late: false, words: "Tepat waktu" },
          recordedBy: null,
          note: null,
        },
      },
      NONE,
    );

    expect(card).not.toContain("Catatan:");
  });
});

describe("the own card of a resident who is also BAM - BPHK", () => {
  it("shows the report and the line in place of Verifikasi and Tolak", () => {
    const card = shown(CARD, BAM, ANI);

    expect(card).toContain("Lapor kembali 14 Okt 2026, 16.12");
    expect(card).toContain(OWN_RECORD_NOTE);
    expect(card).not.toContain("<button");
  });

  it("shows the line in place of Catat sudah kembali, with the key in capitals too", () => {
    const card = shown(OUT, BAM, ANI.toUpperCase());

    expect(card).toContain(OWN_RECORD_NOTE);
    expect(card).not.toContain("Catat sudah kembali");
  });

  it("offers the checks as before on a card of another resident", () => {
    const other = "00000000-0000-4000-8000-0000000000b2";

    expect(shown(CARD, BAM, other)).toContain(">Verifikasi</button>");
    expect(shown(OUT, BAM, other)).toContain(">Catat sudah kembali</button>");
    expect(shown(CARD, BAM, other)).not.toContain(OWN_RECORD_NOTE);
  });
});

describe("the review of BAM - KI on a card", () => {
  const WAITING: LeaveCard = {
    ...CARD,
    status: "submitted",
    decision: null,
    departure: null,
    report: null,
  };

  it("offers Catatan, Rekomendasikan and Tolak on a request that waits", () => {
    const card = shown(WAITING, COMPLIANCE);

    expect(card).toContain('aria-label="Catatan"');
    expect(card).toContain(">Rekomendasikan</button>");
    expect(card).toContain(">Tolak</button>");
    expect(card).not.toContain(">Setujui</button>");
  });

  it("offers nothing once BAM - KI recommended it, nor on a request that no longer waits", () => {
    const recommended = {
      ...WAITING,
      recommendations: [
        {
          reviewer: "compliance" as const,
          by: "BAM Contoh",
          at: "13 Okt 2026, 10.00",
          note: "",
        },
      ],
    };

    for (const card of [
      recommended,
      { ...WAITING, status: "rejected" as const },
    ]) {
      expect(shown(card, COMPLIANCE)).not.toContain("<button");
    }
  });

  it("shows the line in place of the buttons on the reviewer's own request", () => {
    const card = shown(WAITING, COMPLIANCE, ANI);

    expect(card).toContain(OWN_RECORD_NOTE);
    expect(card).not.toContain("Rekomendasikan");
  });

  it("offers the review of BAM - Kesehatan on sick leave only, until it recommended it", () => {
    const health: LeaveRights = { ...COMPLIANCE, reviewers: ["health"] };
    const sick: LeaveCard = {
      ...WAITING,
      kind: "special",
      specialReason: "sick",
    };
    const byKi = {
      reviewer: "compliance" as const,
      by: "BAM KI Contoh",
      at: "13 Okt 2026, 10.00",
      note: "",
    };

    expect(shown(sick, health)).toContain(">Rekomendasikan</button>");
    expect(shown({ ...sick, recommendations: [byKi] }, health)).toContain(
      ">Rekomendasikan</button>",
    );
    expect(
      shown(
        { ...sick, recommendations: [{ ...byKi, reviewer: "health" }] },
        health,
      ),
    ).not.toContain("<button");
    expect(shown({ ...sick, specialReason: "family" }, health)).not.toContain(
      "<button",
    );
  });
});

describe("the recommendations on a card", () => {
  const KI = {
    reviewer: "compliance" as const,
    by: "BAM KI Contoh",
    at: "13 Okt 2026, 10.00",
    note: "Lengkap.",
  };
  const HEALTH = {
    reviewer: "health" as const,
    by: "BAM Kesehatan Contoh",
    at: "13 Okt 2026, 09.00",
    note: "",
  };
  const WAITING: LeaveCard = { ...CARD, status: "submitted", decision: null };

  it("names who recommended it, when, and the note, in a maroon frame for BAM - KI", () => {
    const card = shown({ ...WAITING, recommendations: [KI] }, MANAGER);

    expect(card).toContain("<dt>Direkomendasikan BAM - KI</dt>");
    expect(card).toContain("BAM KI Contoh · 13 Okt 2026, 10.00 · Lengkap.");
    expect(card).toContain("recommendedCompliance");
    expect(card).toContain(">Diajukan</span>");
  });

  it("shows both labels, in the frame of the one that came first", () => {
    const card = shown({ ...WAITING, recommendations: [HEALTH, KI] }, MANAGER);

    expect(card).toContain("<dt>Direkomendasikan BAM - Kesehatan</dt>");
    expect(card).toContain("<dt>Direkomendasikan BAM - KI</dt>");
    expect(card).toContain("recommendedHealth");
    expect(card).not.toContain("recommendedCompliance");
  });

  it("has no frame and no label while nobody recommended it", () => {
    const card = shown(WAITING, MANAGER);

    expect(card).not.toContain("Direkomendasikan");
    expect(card).not.toContain("recommended");
  });

  it("shows a recommendation made here at once", () => {
    const after = cardAfter(WAITING, {
      ...NOTHING_DONE,
      recommendations: [KI],
    });

    expect(after.recommendations).toEqual([KI]);
    expect(after.status).toBe("submitted");
  });
});

describe("the labels of a card", () => {
  it("shows Di luar asrama in place of Disetujui while the resident is out", () => {
    const card = shown(OUT, NONE);

    expect(card).toContain(">Di luar asrama</span>");
    expect(card).not.toContain(">Disetujui</span>");
    expect(card).not.toContain(">Terlambat</span>");
  });

  it("adds Terlambat once the return time has passed, and says so beside Catat sudah kembali", () => {
    const card = shown({ ...OUT, isLate: true }, MANAGER);

    expect(card).toContain(">Di luar asrama</span>");
    expect(card).toContain(">Terlambat</span>");
    expect(card).toContain("Melewati batas kembali 14 Okt 2026, 16.00");
  });
});

describe("cardAfter", () => {
  it("makes leave Selesai once its report is validated here", () => {
    const after = cardAfter(CARD, { ...NOTHING_DONE, report: "validated" });

    expect(after.status).toBe("completed");
    expect(after.report?.status).toBe("validated");
  });

  it("keeps a request Diajukan once it is recommended here", () => {
    const waiting: LeaveCard = { ...CARD, status: "submitted" };
    const after = cardAfter(waiting, { ...NOTHING_DONE, leave: "recommended" });

    expect(after.status).toBe("submitted");
  });

  it("keeps the leave as it is after a rejected report", () => {
    const after = cardAfter(CARD, { ...NOTHING_DONE, report: "rejected" });

    expect(after.status).toBe("approved");
    expect(after.report?.status).toBe("rejected");
  });

  it("makes leave Selesai, and no longer out, once its return is recorded here", () => {
    const after = cardAfter(OUT, {
      ...NOTHING_DONE,
      recordedAt: "2026-10-14T17:00",
    });

    expect(after.status).toBe("completed");
    expect(after.isOut).toBe(false);
  });

  it("says the picture was removed once the request is approved or rejected here", () => {
    const attachment = {
      name: "bukti-izin.jpg",
      isPdf: false,
      facts: "Gambar · 12 KB",
    };
    const waiting: LeaveCard = { ...CARD, status: "submitted", attachment };

    const approved = cardAfter(waiting, { ...NOTHING_DONE, leave: "approved" });
    const rejected = cardAfter(waiting, { ...NOTHING_DONE, leave: "rejected" });
    const recommended = cardAfter(waiting, {
      ...NOTHING_DONE,
      leave: "recommended",
    });

    expect(approved.attachment).toBeNull();
    expect(approved.attachmentRemoved).toBe(
      "Lampiran dihapus setelah izin disetujui",
    );
    expect(rejected.attachmentRemoved).toBe(
      "Lampiran dihapus setelah izin ditolak",
    );
    expect(recommended.attachment).toEqual(attachment);
    expect(
      cardAfter(CARD, { ...NOTHING_DONE, leave: "approved" }).attachmentRemoved,
    ).toBeNull();
  });

  it("says the photos were removed once an on-time return is validated or recorded here, and keeps them for a late one", () => {
    const onTimeReport = withReport({
      status: "verified",
      timeliness: { late: false, words: "Tepat waktu" },
    });
    const lateReport = withReport({ status: "verified" });
    const removed = "Foto dihapus setelah kembali tepat waktu";

    expect(
      cardAfter(onTimeReport, { ...NOTHING_DONE, report: "validated" })
        .photosRemoved,
    ).toBe(removed);
    expect(
      cardAfter(lateReport, { ...NOTHING_DONE, report: "validated" })
        .photosRemoved,
    ).toBeNull();
    expect(
      cardAfter(OUT, { ...NOTHING_DONE, recordedAt: "2026-10-14T16:00" })
        .photosRemoved,
    ).toBe(removed);
    expect(
      cardAfter(OUT, { ...NOTHING_DONE, recordedAt: "2026-10-14T16:01" })
        .photosRemoved,
    ).toBeNull();
    expect(
      cardAfter(
        { ...OUT, departure: null },
        { ...NOTHING_DONE, recordedAt: "2026-10-14T15:00" },
      ).photosRemoved,
    ).toBeNull();
  });
});

describe("Perpanjang jam kembali on a card", () => {
  const BUTTON = ">Perpanjang jam kembali</button>";
  const EXTENDER: LeaveRights = { ...NONE, extend: "all" };
  const HEALTH: LeaveRights = { ...NONE, extend: "sick" };

  it("is offered on approved leave, out or not, only to a role that extends it", () => {
    expect(shown(CARD, EXTENDER)).toContain(BUTTON);
    expect(shown(OUT, EXTENDER)).toContain(BUTTON);
    expect(shown(CARD, MANAGER)).not.toContain(BUTTON);
    expect(shown(CARD, HEALTH)).not.toContain(BUTTON);
    const sick: LeaveCard = { ...CARD, kind: "special", specialReason: "sick" };
    expect(shown(sick, HEALTH)).toContain(BUTTON);
  });

  it("is not offered on the account's own leave, or once the resident is back", () => {
    expect(shown(CARD, EXTENDER, ANI)).not.toContain(BUTTON);
    expect(shown({ ...CARD, status: "completed" }, EXTENDER)).not.toContain(
      BUTTON,
    );
  });

  it("shows each extension with both times, who, when and why to every role that reads the card", () => {
    const extension = {
      id: "00000000-0000-4000-8000-0000000000e1",
      from: "14 Okt 2026, 16.00",
      to: "14 Okt 2026, 21.00",
      by: "KI Contoh",
      at: "14 Okt 2026, 17.30",
      reason: "Antri di rumah sakit",
    };

    const card = shown({ ...CARD, extensions: [extension] }, NONE);

    expect(card).toContain("<dt>Jam kembali diperpanjang</dt>");
    expect(card).toContain(
      "14 Okt 2026, 16.00 menjadi 14 Okt 2026, 21.00 · KI Contoh · 14 Okt 2026, 17.30 · Antri di rumah sakit",
    );
  });
});
