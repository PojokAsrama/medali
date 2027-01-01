import { describe, expect, it } from "vitest";
import { DEFAULT_PROOF_HOURS } from "./cleaning-proof-hours";
import { type ClosedDuty, missOf } from "./cleaning-proposal";

const ANI = "ani";

function duty(id: string, time: string | null, ticked: string[] = [ANI]) {
  const after =
    time === null
      ? null
      : {
          sentAt: new Date(`2026-12-30T${time}:00+07:00`),
          ticked: new Set(ticked),
        };
  return { id, hours: DEFAULT_PROOF_HOURS, after, isJudgedEarly: false };
}

function missed(...duties: ClosedDuty[]) {
  const found = missOf(ANI, duties);
  return found && [found.duty.id, found.miss];
}

describe("missOf", () => {
  it("is nothing for who was ticked on a photo up to and with batas tepat waktu", () => {
    expect(missed()).toBeNull();
    expect(missed(duty("a", "06:00"))).toBeNull();
    expect(missed(duty("a", "06:01"))).toEqual(["a", "late"]);
  });

  it("is the same for everyone of a room that sent nothing, and for who was not ticked", () => {
    expect(missed(duty("a", null))).toEqual(["a", "not_sent"]);
    expect(missed(duty("a", "05:30", ["bea"]))).toEqual(["a", "not_ticked"]);
    expect(missed(duty("a", "08:00", ["bea"]))).toEqual(["a", "not_ticked"]);
  });

  it("is only a late photo for a duty judged before sending closed", () => {
    const early = { isJudgedEarly: true };

    expect(missed({ ...duty("a", null), ...early })).toBeNull();
    expect(missed({ ...duty("a", "05:30", ["bea"]), ...early })).toBeNull();
    expect(missed({ ...duty("a", "06:30"), ...early })).toEqual(["a", "late"]);
  });

  it("gives one answer for a day with two duties", () => {
    const other = duty("a", "05:30", ["bea"]);

    expect(missed(other, duty("b", "05:40"))).toBeNull();
    expect(missed(other, duty("b", "07:00"))).toEqual(["b", "late"]);
    expect(missed(duty("a", "05:30"), duty("b", null))).toEqual([
      "b",
      "not_sent",
    ]);
  });
});
