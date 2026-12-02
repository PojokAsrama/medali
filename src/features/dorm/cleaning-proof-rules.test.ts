import { describe, expect, it } from "vitest";
import { PROOF_JUDGED, PROOF_NOT_TODAY } from "./cleaning-messages";
import { proofFault } from "./cleaning-proof-rules";

/** A moment on campus, such as 2026-10-12T05:30. */
function campusAt(time: string): Date {
  return new Date(`${time}:00+07:00`);
}

const DUTY = { day: "2026-10-12", status: "scheduled" } as const;

describe("proofFault", () => {
  it("lets a proof be sent on the duty's day while it waits to be judged", () => {
    expect(proofFault(DUTY, campusAt("2026-10-12T05:30"))).toBeNull();
  });

  it("refuses a proof on another day", () => {
    expect(proofFault(DUTY, campusAt("2026-10-11T05:30"))).toEqual(
      PROOF_NOT_TODAY,
    );
    expect(proofFault(DUTY, campusAt("2026-10-13T05:30"))).toEqual(
      PROOF_NOT_TODAY,
    );
  });

  it.each(["judged", "validated"] as const)(
    "refuses a proof once the duty is %s",
    (status) => {
      expect(
        proofFault({ ...DUTY, status }, campusAt("2026-10-12T05:30")),
      ).toEqual(PROOF_JUDGED);
    },
  );
});
