import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EVALUATION_STATEMENTS } from "./evaluation-statements";
import { OwnEvaluationCard } from "./own-evaluation-card";

const ASKED = {
  sessionId: "00000000-0000-4000-8000-000000000201",
  day: "2026-10-19",
};

describe("OwnEvaluationCard while a session waits for its evaluation", () => {
  const card = renderToStaticMarkup(<OwnEvaluationCard asked={ASKED} />);

  it("shows the title and the day of the session", () => {
    expect(card).toContain("Evaluasi Penyelenggaraan Konseling");
    expect(card).toContain("Sesi konseling tanggal 19 Okt 2026");
  });

  it("shows the scale and the line asking for an explanation of an answer below 3", () => {
    expect(card).toContain("Keterangan skala:");
    expect(card).toContain("1 = Sangat tidak setuju");
    expect(card).toContain("2 = Tidak setuju");
    expect(card).toContain("3 = Netral");
    expect(card).toContain("4 = Setuju");
    expect(card).toContain("5 = Sangat setuju");
    expect(card).toContain(
      "Jika Anda mengisi kurang dari 3, mohon untuk memberikan penjelasan dan memberikan masukan terkait hal-hal yang perlu ditingkatkan dalam penyelenggaraan konseling pada field Saran/Masukan",
    );
  });

  it("shows the nine statements, each with 1 to 5 between Sangat Tidak Setuju and Sangat Setuju", () => {
    for (const statement of EVALUATION_STATEMENTS) {
      expect(card).toContain(statement);
    }
    expect(card.match(/type="radio"/g)).toHaveLength(45);
    expect(card.match(/<fieldset/g)).toHaveLength(9);
    expect(card.match(/Sangat Tidak Setuju/g)).toHaveLength(9);
    expect(card.match(/>Sangat Setuju</g)).toHaveLength(9);
  });

  it("shows Saran/Masukan, required, and Kirim evaluasi", () => {
    expect(card).toContain("Saran/Masukan");
    expect(card).toMatch(/<textarea[^>]*required/);
    expect(card).toContain("Kirim evaluasi");
  });
});

describe("OwnEvaluationCard with no session waiting", () => {
  it("shows nothing", () => {
    expect(renderToStaticMarkup(<OwnEvaluationCard asked={null} />)).toBe("");
  });
});

describe("OwnEvaluationCard once an evaluation is sent", () => {
  it("thanks the student, and shows no form when no other session waits", () => {
    const card = renderToStaticMarkup(
      <OwnEvaluationCard asked={null} thanked />,
    );

    expect(card).toContain(
      "Terima kasih. Evaluasi penyelenggaraan konseling Anda terkirim.",
    );
    expect(card).not.toContain("Kirim evaluasi");
  });

  it("thanks the student above the form of the next session waiting", () => {
    const card = renderToStaticMarkup(
      <OwnEvaluationCard asked={{ ...ASKED, day: "2026-10-21" }} thanked />,
    );

    expect(card).toContain("Terima kasih.");
    expect(card).toContain("Sesi konseling tanggal 21 Okt 2026");
    expect(card).toContain("Kirim evaluasi");
  });
});
