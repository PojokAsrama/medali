// Sample NIMs of this file: 9988720200 to 9988720299.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ConsentPick } from "./consent-picks";
import { STUDENT_NOT_FOUND } from "./consent-words";
import type { CounsellingStudentRow } from "./counselling-list-view";
import { CounsellorConsentPanel } from "./counsellor-consent-panel";
import { followUpOf } from "./follow-up";
import type { ReferralRow } from "./referral-view";
import { SRQ_QUESTIONS } from "./srq-20";
import type { ConsentPicking } from "./use-consent-pick";

const ROW: ReferralRow = {
  studentId: "00000000-0000-4000-8000-000000000201",
  name: "Budi Tindak Lanjut",
  nim: "9988720201",
  program: "D3 Pajak",
  dorm: "cipta_bakti",
  room: null,
  observation: "Menarik diri.",
  markedAt: new Date("2026-10-14T03:00:00Z"),
  markedBy: "Sari Kesehatan",
  consent: null,
  activeSchedule: null,
};

/** The panel's state once the server says the student was never asked. */
function pickingOf(picked: ConsentPick): ConsentPicking {
  return {
    picked,
    looked: { ok: true, value: null },
    sessions: null,
    screening: null,
    message: { error: null, done: null },
    pending: false,
    sessionsKept: 0,
    pick: () => undefined,
    clear: () => undefined,
    send: () => undefined,
    noteSessionKept: () => undefined,
  };
}

describe("Tindak lanjuti of a referral", () => {
  it("puts the referred student in Persetujuan konseling, ready for Kirim permintaan persetujuan", () => {
    const picks: ConsentPick[] = [];
    let broughtIntoView = 0;
    const followUp = followUpOf(
      (student) => picks.push(student),
      () => {
        broughtIntoView += 1;
      },
    );

    followUp(ROW);

    expect(picks).toEqual([
      {
        id: ROW.studentId,
        name: "Budi Tindak Lanjut",
        nim: "9988720201",
        program: "D3 Pajak",
      },
    ]);
    expect(broughtIntoView).toBe(1);
    const [picked] = picks;
    if (!picked) throw new Error("No student was picked.");
    const html = renderToStaticMarkup(
      <CounsellorConsentPanel picking={pickingOf(picked)} />,
    );
    expect(html).toContain("Budi Tindak Lanjut");
    expect(html).toContain("NIM 9988720201 · D3 Pajak");
    expect(html).toContain(">Kirim permintaan persetujuan</button>");
  });
});

const LISTED: CounsellingStudentRow = {
  studentId: "00000000-0000-4000-8000-000000000202",
  name: "Citra Daftar",
  nim: "9988720202",
  program: "D3 Akuntansi",
  status: "open",
  consent: "approved",
  sessions: 1,
  nextDay: null,
  schedule: null,
  sharing: null,
  whatsapp: null,
  screening: null,
};

describe("Buka of a student of Daftar mahasiswa", () => {
  it("puts the student in Persetujuan konseling, and so in Publikasi data kesehatan mental, and brings them into view", () => {
    const picks: ConsentPick[] = [];
    let broughtIntoView = 0;
    const open = followUpOf(
      (student) => picks.push(student),
      () => {
        broughtIntoView += 1;
      },
    );

    open(LISTED);

    expect(picks).toEqual([
      {
        id: LISTED.studentId,
        name: "Citra Daftar",
        nim: "9988720202",
        program: "D3 Akuntansi",
      },
    ]);
    expect(broughtIntoView).toBe(1);
    const [picked] = picks;
    if (!picked) throw new Error("No student was picked.");
    const html = renderToStaticMarkup(
      <CounsellorConsentPanel picking={pickingOf(picked)} />,
    );
    expect(html).toContain("Citra Daftar");
    expect(html).toContain("NIM 9988720202 · D3 Akuntansi");
  });
});

describe("the screening in Buka", () => {
  const PICKED: ConsentPick = {
    id: LISTED.studentId,
    name: "Citra Daftar",
    nim: "9988720202",
    program: "D3 Akuntansi",
  };

  function renderWith(screening: ConsentPicking["screening"]): string {
    return renderToStaticMarkup(
      <CounsellorConsentPanel picking={{ ...pickingOf(PICKED), screening }} />,
    );
  }

  it("shows the 20 questions with the student's Ya or Tidak, and the Keterangan, read only", () => {
    const answers = SRQ_QUESTIONS.map((_, index) => index === 16);
    const html = renderWith({
      ok: true,
      value: { answers, note: "Keterangan uji\ndua baris." },
    });

    expect(html).toContain(">Skrining Kondisimu (SRQ-20)<");
    let before = html.indexOf("Skrining Kondisimu (SRQ-20)");
    SRQ_QUESTIONS.forEach((question, index) => {
      const at = html.indexOf(`${index + 1}. ${question}`);
      expect(at, question).toBeGreaterThan(before);
      before = at;
    });
    expect(html.match(/<b>Ya<\/b>/g)).toHaveLength(1);
    expect(html.match(/<b>Tidak<\/b>/g)).toHaveLength(19);
    expect(html).toMatch(
      /17\. Apakah Anda mempunyai pikiran untuk mengakhiri hidup\?<\/span><b>Ya<\/b>/,
    );
    expect(html).toContain("Keterangan lebih lanjut yang ingin disampaikan");
    expect(html).toContain("Keterangan uji\ndua baris.");
    expect(html).not.toContain('type="radio"');
    expect(html).not.toContain("<textarea");
  });

  it("shows no screening for a student without one", () => {
    const html = renderWith({ ok: true, value: null });
    expect(html).not.toContain("Skrining Kondisimu (SRQ-20)");
  });

  it("says why it was refused", () => {
    const html = renderWith({ ok: false, error: STUDENT_NOT_FOUND });
    expect(html).toContain(STUDENT_NOT_FOUND);
  });
});
