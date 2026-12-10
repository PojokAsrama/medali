import { describe, expect, it } from "vitest";
import {
  type CameraFacing,
  keptStream,
  missingCameraWords,
  otherFacing,
  switchCamera,
} from "./camera-facing";
import { CAMERA_BUSY, CAMERA_FAILED } from "./camera-fault";

/** What the browser throws, by its name. */
function thrown(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

/**
 * A phone whose cameras open as `opens` says, noting each step in
 * `steps`; a camera that does not open throws `fails`.
 */
function phone(
  opens: (facing: CameraFacing, strictly: boolean) => boolean,
  fails: Error = thrown("OverconstrainedError"),
) {
  const steps: string[] = [];
  return {
    steps,
    stop: () => {
      steps.push("stop");
    },
    start: async (facing: CameraFacing, strictly: boolean) => {
      steps.push(`${facing}${strictly ? " strictly" : ""}`);
      if (!opens(facing, strictly)) throw fails;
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

  it("names a missing camera also when the phone finds none at all", async () => {
    const fake = phone(
      (facing) => facing === "environment",
      thrown("NotFoundError"),
    );
    expect(await switchCamera("environment", fake.stop, fake.start)).toBe(
      "Kamera depan tidak tersedia.",
    );
  });

  it("says the camera is busy, not missing, and opens the one before again", async () => {
    const fake = phone(
      (facing) => facing === "environment",
      thrown("NotReadableError"),
    );
    expect(await switchCamera("environment", fake.stop, fake.start)).toBe(
      CAMERA_BUSY,
    );
    expect(fake.steps).toEqual([
      "stop",
      "user strictly",
      "stop",
      "environment",
    ]);
  });

  it("says the camera failed for anything else unknown", async () => {
    const fake = phone((facing) => facing === "user", new Error("odd"));
    expect(await switchCamera("user", fake.stop, fake.start)).toBe(
      CAMERA_FAILED,
    );
  });

  it("throws when neither camera opens", async () => {
    const fake = phone(() => false);
    await expect(
      switchCamera("environment", fake.stop, fake.start),
    ).rejects.toThrow();
  });
});

describe("keptStream", () => {
  function stream() {
    const track = { stopped: false, stop: () => {} };
    track.stop = () => {
      track.stopped = true;
    };
    const opened = { getTracks: () => [track] } as unknown as MediaStream;
    return { opened, track };
  }

  it("keeps a camera that opens while the camera is still open", () => {
    const { opened, track } = stream();
    expect(keptStream(opened, false)).toBe(opened);
    expect(track.stopped).toBe(false);
  });

  it("lets go at once of a camera that opens after Batal", () => {
    const { opened, track } = stream();
    expect(keptStream(opened, true)).toBeNull();
    expect(track.stopped).toBe(true);
  });
});
