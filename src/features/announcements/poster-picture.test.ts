import { describe, expect, it } from "vitest";
import {
  NOT_A_PICTURE,
  PICKED_PICTURE_MAX_BYTES,
  PICTURE_TOO_LARGE,
  pickedPictureFault,
} from "./poster-picture";

describe("pickedPictureFault", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])(
    "takes %s up to 8 MB",
    (type) => {
      const size = PICKED_PICTURE_MAX_BYTES;
      expect(pickedPictureFault({ type, size })).toBeNull();
    },
  );

  it("refuses a picture larger than 8 MB, and says so", () => {
    const size = PICKED_PICTURE_MAX_BYTES + 1;
    expect(pickedPictureFault({ type: "image/png", size })).toBe(
      PICTURE_TOO_LARGE,
    );
  });

  it.each(["application/pdf", "image/svg+xml", ""])(
    "refuses a file of the kind '%s'",
    (type) => {
      expect(pickedPictureFault({ type, size: 10 })).toBe(NOT_A_PICTURE);
    },
  );

  it("refuses an empty file", () => {
    expect(pickedPictureFault({ type: "image/png", size: 0 })).toBe(
      NOT_A_PICTURE,
    );
  });
});
