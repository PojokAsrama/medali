/*
 * Which camera of the phone the camera inside the page uses, and how
 * "Balik" switches between the front and the back one. Read by the
 * camera in the browser, so nothing here may take from the database code.
 */

import { cameraFault, nameOf } from "./camera-fault";

/** What the browser throws when the phone has no camera on the side asked for. */
const MISSING_CAMERA = new Set(["NotFoundError", "OverconstrainedError"]);

/** Which camera of the phone: the one on the screen's side, or the back one. */
export type CameraFacing = "user" | "environment";

/** The other camera of the phone. */
export function otherFacing(facing: CameraFacing): CameraFacing {
  return facing === "user" ? "environment" : "user";
}

/** What is said when the phone has no camera on that side. */
export function missingCameraWords(facing: CameraFacing): string {
  const side = facing === "user" ? "depan" : "belakang";
  return `Kamera ${side} tidak tersedia.`;
}

/**
 * A camera that opened after the camera inside the page was closed is let
 * go of at once, or its light stays on; otherwise it is kept.
 */
export function keptStream(
  stream: MediaStream,
  closed: boolean,
): MediaStream | null {
  if (!closed) return stream;
  for (const track of stream.getTracks()) track.stop();
  return null;
}

/**
 * Switches from one camera of the phone to the other. The camera in use
 * is let go of first, as some phones cannot open two cameras at once.
 * The other one is asked for strictly, so a phone without it says so
 * instead of giving the same camera again; then the one before opens
 * again, as loosely as it first did. Answers what to say, or null once
 * the other camera shows; throws when neither opens. Only a missing
 * camera is named as missing; anything else says what went wrong.
 */
export async function switchCamera(
  from: CameraFacing,
  stop: () => void,
  start: (facing: CameraFacing, strictly: boolean) => Promise<void>,
): Promise<string | null> {
  const to = otherFacing(from);
  stop();
  try {
    await start(to, true);
    return null;
  } catch (error) {
    stop();
    await start(from, false);
    if (MISSING_CAMERA.has(nameOf(error))) return missingCameraWords(to);
    return cameraFault(error);
  }
}
