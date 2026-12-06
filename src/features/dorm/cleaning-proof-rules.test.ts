import { describe, expect, it } from "vitest";
import {
  PROOF_JUDGED,
  PROOF_NOT_TODAY,
  proofClosed,
  proofNotOpen,
} from "./cleaning-messages";
import { DEFAULT_PROOF_HOURS, type ProofHours } from "./cleaning-proof-hours";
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
const HOURS = DEFAULT_PROOF_HOURS;
/** Hours a dorm was given: 04.30, on time up to 05.15, closed after 07.00. */
const SET: ProofHours = {
  opensAt: "04:30",
  onTimeUntil: "05:15",
  closesAt: "07:00",
};
const PROOF_NOT_OPEN = proofNotOpen(HOURS);
const PROOF_CLOSED = proofClosed(HOURS);

describe("proofFault", () => {
  it("lets a proof be sent on the duty's day from 05.00 to 09.00 while it waits to be judged", () => {
    for (const time of ["05:00", "06:00", "08:59", "09:00"]) {
      expect(
        proofFault(DUTY, campusAt(`2026-10-12T${time}`), HOURS),
      ).toBeNull();
    }
    expect(
      proofFault(DUTY, campusAt("2026-10-12T09:00", "59"), HOURS),
    ).toBeNull();
  });

  it("refuses a proof before 05.00 and after 09.00", () => {
    expect(proofFault(DUTY, campusAt("2026-10-12T04:59", "59"), HOURS)).toEqual(
      PROOF_NOT_OPEN,
    );
    expect(proofFault(DUTY, campusAt("2026-10-12T09:01"), HOURS)).toEqual(
      PROOF_CLOSED,
    );
    expect(proofFault(DUTY, campusAt("2026-10-12T21:00"), HOURS)).toEqual(
      PROOF_CLOSED,
    );
  });

  it("refuses a proof on another day", () => {
    expect(proofFault(DUTY, campusAt("2026-10-11T05:30"), HOURS)).toEqual(
      PROOF_NOT_TODAY,
    );
    expect(proofFault(DUTY, campusAt("2026-10-13T05:30"), HOURS)).toEqual(
      PROOF_NOT_TODAY,
    );
  });

  it.each(["judged", "validated"] as const)(
    "refuses a proof once the duty is %s",
    (status) => {
      expect(
        proofFault({ ...DUTY, status }, campusAt("2026-10-12T05:30"), HOURS),
      ).toEqual(PROOF_JUDGED);
    },
  );
});

describe("the hours set for a dorm", () => {
  it("open, close and judge on time by those hours, not by 05.00 to 09.00", () => {
    expect(proofWindowAt(campusAt("2026-10-12T04:29"), SET)).toBe("not_open");
    expect(proofFault(DUTY, campusAt("2026-10-12T04:30"), SET)).toBeNull();
    expect(proofFault(DUTY, campusAt("2026-10-12T07:01"), SET)).toEqual(
      proofClosed(SET),
    );
    expect(proofTimeliness(campusAt("2026-10-12T05:15"), SET)).toBe("on_time");
    expect(proofTimeliness(campusAt("2026-10-12T05:16"), SET)).toBe("late");
  });

  it("are named in what a refused proof says", () => {
    expect(proofNotOpen(SET).error).toBe(
      "Kirim bukti pembersihan dibuka pukul 04.30 WIB.",
    );
    expect(proofClosed(SET).error).toBe(
      "Kirim bukti pembersihan sudah ditutup pukul 07.00 WIB, jadi tidak ada yang tersimpan.",
    );
  });
});

describe("proofTimeliness", () => {
  it("is tepat waktu for a photo after up to 06.00, and terlambat from 06.01", () => {
    expect(proofTimeliness(campusAt("2026-10-12T05:10"), HOURS)).toBe(
      "on_time",
    );
    expect(proofTimeliness(campusAt("2026-10-12T06:00", "59"), HOURS)).toBe(
      "on_time",
    );
    expect(proofTimeliness(campusAt("2026-10-12T06:01"), HOURS)).toBe("late");
    expect(proofTimeliness(campusAt("2026-10-12T09:00"), HOURS)).toBe("late");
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
    expect(proofWindowAt(campusAt("2026-10-12T04:30"), HOURS)).toBe("not_open");
    expect(proofWindowAt(campusAt("2026-10-12T05:00"), HOURS)).toBe("open");
    expect(proofWindowAt(campusAt("2026-10-12T09:00"), HOURS)).toBe("open");
    expect(proofWindowAt(campusAt("2026-10-12T09:01"), HOURS)).toBe("closed");
  });
});
