import { describe, expect, it } from "vitest";
import {
  type CancelledRow,
  isUploadCancellable,
  rowCancelStep,
} from "./upload-cancel-rules";

const SAVED = new Date("2026-12-21T12:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;

describe("isUploadCancellable", () => {
  it("allows Batalkan up to 7 days after the upload was saved", () => {
    const upload = { enteredAt: SAVED, cancelledAt: null };

    expect(isUploadCancellable(upload, SAVED)).toBe(true);
    expect(
      isUploadCancellable(upload, new Date(SAVED.getTime() + 7 * DAY_MS)),
    ).toBe(true);
    expect(
      isUploadCancellable(upload, new Date(SAVED.getTime() + 7 * DAY_MS + 1)),
    ).toBe(false);
  });

  it("refuses an upload cancelled before", () => {
    expect(
      isUploadCancellable({ enteredAt: SAVED, cancelledAt: SAVED }, SAVED),
    ).toBe(false);
  });
});

describe("rowCancelStep", () => {
  const NOW = new Date("2026-12-22T12:00:00Z");
  // The row counts from 00:00 on campus on 23 December.
  const AFTER = new Date("2026-12-22T17:00:00Z");
  const ROW: CancelledRow = {
    announcedAt: new Date("2026-12-21T14:00:00Z"),
    enteredAt: new Date("2026-12-21T12:00:00Z"),
    fromFile: true,
    reducedAt: null,
    clearedAt: null,
    punishment: "tks",
    appeal: null,
    appealDecidedAt: null,
    latestLetterAt: null,
  };

  it("removes an announced row, as Hapus (salah input) does", () => {
    expect(rowCancelStep(ROW, NOW)).toBe("remove");
  });

  it("cancels a row not announced yet, as Batalkan on Jadwal publikasi does", () => {
    expect(
      rowCancelStep(
        { ...ROW, announcedAt: new Date("2026-12-23T14:00:00Z") },
        NOW,
      ),
    ).toBe("cancel");
  });

  it("stops at a row Pengelola Asrama reduced, or one an SP issued counted", () => {
    expect(rowCancelStep({ ...ROW, reducedAt: NOW }, NOW)).toBe("reduced");
    expect(
      rowCancelStep(
        {
          ...ROW,
          latestLetterAt: AFTER,
        },
        AFTER,
      ),
    ).toBe("in_letter");
  });
});
