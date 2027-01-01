import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { KapingSchedulePanel, KapingTeamsPanel } from "./kaping-panels";
import { daysOnEnd, kapingDay } from "./kaping-schedule";
import type { KapingMember } from "./kaping-store";

vi.mock("./kaping-actions", () => ({
  saveKapingTeamsAction: vi.fn(),
  setDayTeamAction: vi.fn(),
}));

const TODAY = "2027-03-02";

const ANI: KapingMember = {
  studentId: "00000000-0000-4000-8000-000000000001",
  name: "Ani Uji",
  nim: "contoh",
  dorm: "cipta_bakti",
  isActive: true,
  memberships: [
    { startsOn: "2027-03-01", group: "a", weekdays: [] },
    { startsOn: "2027-03-08", group: "ki", weekdays: [1] },
  ],
};
const GONE: KapingMember = {
  ...ANI,
  studentId: "2",
  name: "Budi Uji",
  isActive: false,
};

function schedule(mayManage: boolean) {
  const dayTeams = new Map([["2027-03-02", "a"]] as const);
  const days = ["2027-03-01", "2027-03-02", "2027-03-03"].map((day) =>
    kapingDay(day, [ANI], dayTeams),
  );
  return renderToStaticMarkup(
    <KapingSchedulePanel
      month="2027-03"
      days={days}
      today={TODAY}
      mayManage={mayManage}
    />,
  );
}

describe("the schedule of a month", () => {
  it("ends, also in the last month an address can ask for", () => {
    const days = daysOnEnd("9999-12-01", 31);

    expect(days).toHaveLength(31);
    expect(days.at(-1)).toBe("9999-12-31");
  });

  it("names who is in charge, marks a changed day, and offers a change from today on", () => {
    const html = schedule(true);

    expect(html).toContain("Ani Uji");
    expect(html.match(/Diganti/g)).toHaveLength(1);
    expect(html.match(/<form/g)).toHaveLength(2);
  });

  it("offers no change to one who may only look", () => {
    expect(schedule(false)).not.toContain("<form");
  });
});

describe("the teams", () => {
  const teams = (mayManage: boolean) =>
    renderToStaticMarkup(
      <KapingTeamsPanel
        members={[ANI, GONE]}
        today={TODAY}
        mayManage={mayManage}
      />,
    );

  it("lists the active ones with the last team set and the one of now", () => {
    const html = teams(false);

    expect(html).toContain("KI: Senin");
    expect(html).toContain("Sekarang Tim A.");
    expect(html).not.toContain("Budi Uji");
    expect(html).not.toContain("<form");
  });

  it("lets one who manages choose, with what the screen showed", () => {
    const html = teams(true);

    expect(html).toContain('value="2027-03-08 ki:1"');
    expect(html).toContain("Pindahkan tanggal mulainya");
  });
});
