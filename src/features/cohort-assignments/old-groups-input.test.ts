import { describe, expect, it } from "vitest";
import { CHOOSE_A_GROUP, parseOldGroups, sentChoice } from "./old-groups-input";
import { NOT_UNDERSTOOD } from "./refusals";

const PERIOD = "33333333-3333-4333-8333-333333333333";
const GROUP = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const KEY = { stage: "2", version: "0", round: "1", periodId: PERIOD };

describe("parseOldGroups", () => {
  it("reads each group with its last meeting, as the form sends them", () => {
    const choices = [
      { groupId: GROUP, lastMeeting: 0 },
      { groupId: OTHER, lastMeeting: 4 },
    ];

    expect(parseOldGroups(KEY, choices.map(sentChoice))).toEqual({
      ok: true,
      value: { stage: 2, version: 0, round: 1, periodId: PERIOD, choices },
    });
  });

  it("asks for a group when none is ticked", () => {
    expect(parseOldGroups(KEY, [])).toEqual(CHOOSE_A_GROUP);
  });

  it("takes none for a regrouping that was started, to set it aside", () => {
    expect(parseOldGroups({ ...KEY, version: "3" }, [])).toMatchObject({
      ok: true,
      value: { version: 3, choices: [] },
    });
  });

  it.each([
    ["a meeting a period does not have", [`${GROUP}:5`]],
    ["a meeting below 0", [`${GROUP}:-1`]],
    ["no meeting", [GROUP]],
    ["what is no group", ["semua:1"]],
    ["a group named twice", [`${GROUP}:1`, `${GROUP}:2`]],
  ])("refuses %s", (_, sent) => {
    expect(parseOldGroups(KEY, sent)).toEqual(NOT_UNDERSTOOD);
  });

  it("refuses the penetapan itself, which regroups nothing", () => {
    expect(parseOldGroups({ ...KEY, round: "0" }, [`${GROUP}:1`])).toEqual(
      NOT_UNDERSTOOD,
    );
  });
});
