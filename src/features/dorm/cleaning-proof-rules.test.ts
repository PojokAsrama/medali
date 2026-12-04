import { describe, expect, it } from "vitest";
import {
  PROOF_CLOSED,
  PROOF_JUDGED,
  PROOF_NOT_OPEN,
  PROOF_NOT_TODAY,
} from "./cleaning-messages";
import {
  proofFault,
  proofTimeliness,
  proofWindowAt,
  TIMELINESS_WORDS,
} from "./cleaning-proof-rules";

/** A moment on campus, such as 2026-10-12T05:30. */
function campusAt(time: string, seconds = "00"): Date {
  return new Date(`${time}:${seconds}+07:00`);
}

const DUTY = { day: "2026-10-12", status: "scheduled" } as const;

describe("proofFault", () => {
  it("lets a proof be sent on the duty's day from 05.00 to 09.00 while it waits to be judged", () => {
    for (const time of ["05:00", "06:00", "08:59", "09:00"]) {
      expect(proofFault(DUTY, campusAt(`2026-10-12T${time}`))).toBeNull();
    }
    expect(proofFault(DUTY, campusAt("2026-10-12T09:00", "59"))).toBeNull();
  });

  it("refuses a proof before 05.00 and after 09.00", () => {
    expect(proofFault(DUTY, campusAt("2026-10-12T04:59", "59"))).toEqual(
      PROOF_NOT_OPEN,
    );
    expect(proofFault(DUTY, campusAt("2026-10-12T09:01"))).toEqual(
      PROOF_CLOSED,
    );
    expect(proofFault(DUTY, campusAt("2026-10-12T21:00"))).toEqual(
      PROOF_CLOSED,
    );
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

describe("proofTimeliness", () => {
  it("is tepat waktu for a selfie after up to 06.00, and terlambat from 06.01", () => {
    expect(proofTimeliness(campusAt("2026-10-12T05:10"))).toBe("on_time");
    expect(proofTimeliness(campusAt("2026-10-12T06:00", "59"))).toBe("on_time");
    expect(proofTimeliness(campusAt("2026-10-12T06:01"))).toBe("late");
    expect(proofTimeliness(campusAt("2026-10-12T09:00"))).toBe("late");
  });

  it("names each as the duty shows it", () => {
    expect(TIMELINESS_WORDS).toEqual({
      on_time: "Terkirim · tepat waktu",
      late: "Terkirim · terlambat",
    });
  });
});

describe("proofWindowAt", () => {
  it("says whether sending has not opened yet, is open, or is closed", () => {
    expect(proofWindowAt(campusAt("2026-10-12T04:30"))).toBe("not_open");
    expect(proofWindowAt(campusAt("2026-10-12T05:00"))).toBe("open");
    expect(proofWindowAt(campusAt("2026-10-12T09:00"))).toBe("open");
    expect(proofWindowAt(campusAt("2026-10-12T09:01"))).toBe("closed");
  });
});
