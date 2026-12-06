import { describe, expect, it } from "vitest";
import {
  type CameraFacing,
  missingCameraWords,
  otherFacing,
  switchCamera,
} from "./camera-facing";

/** A phone whose cameras open as `opens` says, noting each step in `steps`. */
function phone(opens: (facing: CameraFacing, strictly: boolean) => boolean) {
  const steps: string[] = [];
  return {
    steps,
    stop: () => {
      steps.push("stop");
    },
    start: async (facing: CameraFacing, strictly: boolean) => {
      steps.push(`${facing}${strictly ? " strictly" : ""}`);
      if (!opens(facing, strictly)) throw new Error("OverconstrainedError");
    },
  };
}

describe("otherFacing", () => {
  it("switches between the front and the back camera", () => {
    expect(otherFacing("user")).toBe("environment");
    expect(otherFacing("environment")).toBe("user");
  });
});

describe("missingCameraWords", () => {
  it("names the side that is missing", () => {
    expect(missingCameraWords("user")).toBe("Kamera depan tidak tersedia.");
    expect(missingCameraWords("environment")).toBe(
      "Kamera belakang tidak tersedia.",
    );
  });
});

describe("switchCamera", () => {
  it("lets go of the back camera before the front one opens", async () => {
    const fake = phone(() => true);
    expect(await switchCamera("environment", fake.stop, fake.start)).toBeNull();
    expect(fake.steps).toEqual(["stop", "user strictly"]);
  });

  it("says the front camera is missing and opens the back one again", async () => {
    const fake = phone((facing) => facing === "environment");
    expect(await switchCamera("environment", fake.stop, fake.start)).toBe(
      "Kamera depan tidak tersedia.",
    );
    expect(fake.steps).toEqual([
      "stop",
      "user strictly",
      "stop",
      "environment",
    ]);
  });

  it("says the back camera is missing and opens the front one again", async () => {
    const fake = phone((facing) => facing === "user");
    expect(await switchCamera("user", fake.stop, fake.start)).toBe(
      "Kamera belakang tidak tersedia.",
    );
  });

  it("throws when neither camera opens", async () => {
    const fake = phone(() => false);
    await expect(
      switchCamera("environment", fake.stop, fake.start),
    ).rejects.toThrow();
  });
});
