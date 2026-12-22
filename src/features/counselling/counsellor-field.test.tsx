import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CounsellorField, onDutyOn, pickOnDay } from "./counsellor-field";
import type { DutyChoice } from "./duty-view";
import { ANY_COUNSELLOR, NO_COUNSELLOR_ON_DAY } from "./duty-words";
import { RegisterForm } from "./register-form";

const INDAH: DutyChoice = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Indah Permatasari, M.Psi., Psikolog",
  days: [1, 2, 3, 4, 5],
};
const YUSUF: DutyChoice = {
  id: "00000000-0000-4000-8000-000000000002",
  name: "Yusuf Hidayat, S.E., M.Si.",
  days: [2, 4],
};

// 21 October 2026 is a Rabu, 22 October a Kamis.
const RABU = "2026-10-21";
const KAMIS = "2026-10-22";

function fieldOf(day: string, chosen = ""): string {
  return renderToStaticMarkup(
    <CounsellorField
      counsellors={[INDAH, YUSUF]}
      day={day}
      chosen={chosen}
      onChoose={() => undefined}
    />,
  );
}

describe("Konselor on Daftar konseling sukarela", () => {
  it("offers Siapa saja yang tersedia first, then the Konselor on duty that weekday", () => {
    const html = fieldOf(KAMIS);

    expect(html).toContain("Konselor");
    expect(html).toContain('name="counsellor"');
    expect(html.indexOf(ANY_COUNSELLOR)).toBeLessThan(html.indexOf("Indah"));
    expect(html).toMatch(
      new RegExp(`<option value=""( selected="")?>${ANY_COUNSELLOR}</option>`),
    );
    expect(html).toContain(`value="${INDAH.id}"`);
    expect(html).toContain(`value="${YUSUF.id}"`);
    expect(html).not.toContain(NO_COUNSELLOR_ON_DAY);
  });

  it("leaves out a Konselor not on duty that weekday", () => {
    const html = fieldOf(RABU);

    expect(html).toContain(`value="${INDAH.id}"`);
    expect(html).not.toContain(`value="${YUSUF.id}"`);
  });

  it("offers only Siapa saja yang tersedia, with a line, when nobody is on duty that day", () => {
    const html = renderToStaticMarkup(
      <CounsellorField
        counsellors={[YUSUF]}
        day={RABU}
        chosen=""
        onChoose={() => undefined}
      />,
    );

    expect(html.match(/<option/g)).toHaveLength(1);
    expect(html).toContain(NO_COUNSELLOR_ON_DAY);
  });

  it("finds the Konselor on duty by the weekday of the day", () => {
    expect(onDutyOn([INDAH, YUSUF], KAMIS)).toEqual([INDAH, YUSUF]);
    expect(onDutyOn([INDAH, YUSUF], RABU)).toEqual([INDAH]);
    expect(onDutyOn([INDAH, YUSUF], "2026-10-24")).toEqual([]);
  });

  it("sits after Jam on the form, with tomorrow's Konselor offered", () => {
    const html = renderToStaticMarkup(
      <RegisterForm tomorrow={KAMIS} counsellors={[INDAH, YUSUF]} />,
    );

    expect(html.indexOf('name="hour"')).toBeLessThan(
      html.indexOf('name="counsellor"'),
    );
    expect(html.indexOf('name="counsellor"')).toBeLessThan(
      html.indexOf('name="way"'),
    );
    expect(html).toContain(`value="${YUSUF.id}"`);
  });
});

describe("changing Tanggal yang diinginkan", () => {
  it("keeps the Konselor picked while on duty on the new day, and unpicks them otherwise", () => {
    expect(pickOnDay([INDAH, YUSUF], KAMIS, YUSUF.id)).toBe(YUSUF.id);
    expect(pickOnDay([INDAH, YUSUF], RABU, YUSUF.id)).toBe("");
    expect(pickOnDay([INDAH, YUSUF], RABU, INDAH.id)).toBe(INDAH.id);
    expect(pickOnDay([INDAH, YUSUF], "", INDAH.id)).toBe("");
    expect(pickOnDay([INDAH, YUSUF], RABU, "")).toBe("");
  });

  it("shows no line about the day while the date is cleared", () => {
    expect(fieldOf("")).not.toContain(NO_COUNSELLOR_ON_DAY);
  });
});
