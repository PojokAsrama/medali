import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { EvaluationRecap } from "./evaluation-recap";
import { EvaluationRecapPanel } from "./evaluation-recap-panel";
import { EVALUATION_STATEMENTS } from "./evaluation-statements";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

const ODD = {
  id: "00000000-0000-4000-8000-000000000401",
  title: "Ganjil 2026/2027",
};
const EVEN = {
  id: "00000000-0000-4000-8000-000000000402",
  title: "Genap 2025/2026",
};

const SHOWN: EvaluationRecap = {
  semesters: [ODD, EVEN],
  semester: ODD,
  counsellors: [],
  counsellor: null,
  count: 3,
  shown: {
    statements: EVALUATION_STATEMENTS.map((_, index) => ({
      average: index === 0 ? 13 / 3 : 4,
      counts: index === 0 ? [0, 0, 0, 2, 1] : [0, 0, 0, 3, 0],
    })),
    suggestions: ["Antrean lama.", "Bagus."],
  },
};

describe("EvaluationRecapPanel from 3 evaluations on", () => {
  const panel = renderToStaticMarkup(<EvaluationRecapPanel recap={SHOWN} />);

  it("shows the title, the semester picked among the others, and the number of evaluations", () => {
    expect(panel).toContain("Rekap Evaluasi Konseling");
    expect(panel).toContain("Ganjil 2026/2027");
    expect(panel).toContain("Genap 2025/2026");
    expect(panel).toMatch(/<option[^>]*selected[^>]*>Ganjil 2026\/2027/);
    expect(panel).toContain("Jumlah evaluasi: 3");
  });

  it("shows each statement with its average and how many answered 1 to 5", () => {
    for (const statement of EVALUATION_STATEMENTS) {
      expect(panel).toContain(statement);
    }
    expect(panel).toContain("4,33");
    expect(panel).toContain("4,00");
    expect(panel).toContain("Rata-rata");
  });

  it("lists Saran/Masukan", () => {
    expect(panel).toContain("Saran/Masukan");
    expect(panel).toContain("Antrean lama.");
    expect(panel).toContain("Bagus.");
  });
});

describe("EvaluationRecapPanel while fewer than 3 evaluations are sent", () => {
  const panel = renderToStaticMarkup(
    <EvaluationRecapPanel recap={{ ...SHOWN, count: 2, shown: null }} />,
  );

  it("shows only the line saying when the recap shows", () => {
    expect(panel).toContain("Rekap tampil setelah ada 3 evaluasi.");
    expect(panel).not.toContain("Jumlah evaluasi");
    expect(panel).not.toContain("Rata-rata");
    expect(panel).not.toContain(EVALUATION_STATEMENTS[0]);
  });
});

describe("Konselor on Rekap Evaluasi Konseling", () => {
  const AYU = {
    id: "00000000-0000-4000-8000-000000000411",
    name: "Ayu, M.Psi.",
  };
  const BUDI = {
    id: "00000000-0000-4000-8000-000000000412",
    name: "Budi, M.Psi.",
  };

  function panelOf(recap: EvaluationRecap): string {
    return renderToStaticMarkup(<EvaluationRecapPanel recap={recap} />);
  }

  it("offers Semua konselor first, then each Konselor, beside Semester", () => {
    const html = panelOf({ ...SHOWN, counsellors: [AYU, BUDI] });

    expect(html).toContain('aria-label="Konselor"');
    expect(html.indexOf('aria-label="Semester"')).toBeLessThan(
      html.indexOf('aria-label="Konselor"'),
    );
    expect(html).toMatch(
      /<option value=""( selected="")?>Semua konselor<\/option>/,
    );
    expect(html.indexOf("Semua konselor")).toBeLessThan(
      html.indexOf("Ayu, M.Psi."),
    );
    expect(html).toContain(`value="${BUDI.id}"`);
  });

  it("marks the Konselor shown as chosen", () => {
    const html = panelOf({
      ...SHOWN,
      counsellors: [AYU, BUDI],
      counsellor: AYU,
    });

    expect(html).toContain(`<option value="${AYU.id}" selected="">`);
  });

  it("offers Saya sendiri to Konselor", () => {
    const own = { id: AYU.id, name: "Saya sendiri" };
    const html = panelOf({ ...SHOWN, counsellors: [own] });

    expect(html).toContain(">Saya sendiri</option>");
    expect(html).not.toContain("Budi");
  });

  it("has no Konselor to pick when there is none besides Semua konselor", () => {
    expect(panelOf(SHOWN)).not.toContain('aria-label="Konselor"');
  });
});
