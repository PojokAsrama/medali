"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { JPEG } from "@/files/file-kinds";
import shared from "@/ui/data-screen.module.css";
import { shrunkSize } from "@/ui/photo-size";
import { type CameraFacing, keptStream, switchCamera } from "./camera-facing";
import { CAMERA_FAILED, cameraFault, NO_CAMERA_HERE } from "./camera-fault";
import styles from "./leave.module.css";

/** How much of the detail a sent photo keeps: enough to see the dorm. */
const JPEG_QUALITY = 0.72;

/** Where the camera stands: shut, opening, showing what it sees, or a photo taken. */
type Stage = "shut" | "opening" | "live" | "taken";

interface TakenPhoto {
  blob: Blob;
  preview: string;
}

function stopCamera(stream: MediaStream | null): void {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

/** What the camera shows now, made smaller and drawn as a JPEG, mirrored or not. */
function frameOf(
  video: HTMLVideoElement,
  mirrored: boolean,
): Promise<Blob | null> {
  const size = shrunkSize({
    width: video.videoWidth,
    height: video.videoHeight,
  });
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (context === null) return Promise.resolve(null);
  if (mirrored) {
    context.translate(size.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(video, 0, 0, size.width, size.height);
  return new Promise((resolve) => {
    canvas.toBlob(resolve, JPEG.contentType, JPEG_QUALITY);
  });
}

/**
 * The camera of the phone inside the page, and only the camera, as the
 * photo must be taken where the person is now. "Buka kamera" shows what
 * it sees, "Ambil foto" keeps that, made smaller, and the send button
 * sends it, or "Ulangi" takes it again. When the camera is not given, it
 * says why and how to allow it. While the photo is on its way every
 * button waits, so a second press sends nothing more. `send` answers what
 * went wrong, or null once it is sent. `children` shows under the photo.
 * Where it may switch, "Balik" changes between the front and the back
 * camera while it shows what it sees.
 */
export function PhotoCamera({
  facing,
  note,
  sendLabel,
  previewAlt,
  opensAtOnce = false,
  canSwitch = false,
  mirrorsFront = false,
  send,
  onCancel,
  children,
}: {
  /** The camera it opens with. */
  facing: CameraFacing;
  /** What is said above the camera. */
  note: ReactNode;
  sendLabel: string;
  previewAlt: string;
  /** Whether the camera opens as soon as it shows, without "Buka kamera". */
  opensAtOnce?: boolean;
  /** Whether "Balik" switches between the front and the back camera. */
  canSwitch?: boolean;
  /** Whether the front camera shows and takes the photo as in a mirror. */
  mirrorsFront?: boolean;
  send: (photo: Blob) => Promise<string | null>;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const openedAtOnce = useRef(false);
  // Whether the camera was closed, as a camera may still be on its way then.
  const closedRef = useRef(false);
  const [stage, setStage] = useState<Stage>("shut");
  const [photo, setPhoto] = useState<TakenPhoto | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [switching, setSwitching] = useState(false);
  // The camera in use: a ref for the steps still waiting, a state for the view.
  const facingRef = useRef<CameraFacing>(facing);
  const [facingNow, setFacingNow] = useState<CameraFacing>(facing);
  const mirrored = mirrorsFront && facingNow === "user";

  // The camera is let go of when the camera closes.
  useEffect(() => {
    closedRef.current = false;
    return () => {
      closedRef.current = true;
      stopCamera(streamRef.current);
    };
  }, []);
  // The preview is kept by the browser until it is let go of.
  useEffect(() => {
    if (photo === null) return;
    return () => URL.revokeObjectURL(photo.preview);
  }, [photo]);

  function shut(): void {
    stopCamera(streamRef.current);
    streamRef.current = null;
  }

  /** Opens that camera into the view; strictly, or another one may come. */
  async function start(which: CameraFacing, strictly: boolean): Promise<void> {
    const video = videoRef.current;
    if (video === null) throw new Error("The camera view is gone.");
    const opened = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: strictly ? { exact: which } : which },
      audio: false,
    });
    const stream = keptStream(opened, closedRef.current);
    if (stream === null) return;
    streamRef.current = stream;
    facingRef.current = which;
    setFacingNow(which);
    video.srcObject = stream;
    await video.play();
  }

  async function switchSide(): Promise<void> {
    if (switching) return;
    setSwitching(true);
    setFault(null);
    try {
      setFault(await switchCamera(facingRef.current, shut, start));
    } catch (error) {
      shut();
      setFault(cameraFault(error));
      setStage("shut");
    } finally {
      setSwitching(false);
    }
  }

  async function open(): Promise<void> {
    closedRef.current = false;
    setFault(null);
    setPhoto(null);
    const video = videoRef.current;
    if (!navigator.mediaDevices?.getUserMedia || video === null) {
      setFault(NO_CAMERA_HERE);
      return;
    }
    setStage("opening");
    try {
      await start(facingRef.current, false);
      setStage("live");
    } catch (error) {
      shut();
      setFault(cameraFault(error));
      setStage("shut");
    }
  }

  // Opened once only, also where the page is drawn twice to find faults.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it opens once, when the camera first shows.
  useEffect(() => {
    if (!opensAtOnce || openedAtOnce.current) return;
    openedAtOnce.current = true;
    void open();
  }, []);

  async function take(): Promise<void> {
    const video = videoRef.current;
    if (video === null || video.videoWidth === 0) return;
    const blob = await frameOf(video, mirrored);
    shut();
    if (blob === null) {
      setFault(CAMERA_FAILED);
      setStage("shut");
      return;
    }
    setPhoto({ blob, preview: URL.createObjectURL(blob) });
    setStage("taken");
  }

  async function sendTaken(): Promise<void> {
    if (photo === null || sending) return;
    setSending(true);
    setFault(null);
    try {
      setFault(await send(photo.blob));
    } finally {
      setSending(false);
    }
  }

  function cancel(): void {
    closedRef.current = true;
    shut();
    onCancel();
  }

  const busy = stage === "opening" || sending;
  return (
    <div className={styles.camera}>
      <p className={styles.note}>{note}</p>
      <video
        ref={videoRef}
        className={
          mirrored
            ? `${styles.cameraView} ${styles.mirrored}`
            : styles.cameraView
        }
        hidden={stage !== "live"}
        playsInline
        muted
      />
      {photo !== null && (
        // biome-ignore lint/performance/noImgElement: the picture exists only in this browser, where the image optimiser of the server cannot fetch it.
        <img
          src={photo.preview}
          alt={previewAlt}
          className={styles.cameraView}
        />
      )}
      {children}
      <div className={shared.actions}>
        {stage === "live" && (
          <button
            type="button"
            className={shared.button}
            disabled={switching}
            onClick={take}
          >
            Ambil foto
          </button>
        )}
        {stage === "live" && canSwitch && (
          <button
            type="button"
            className={shared.quiet}
            disabled={switching}
            aria-label="Balik: ganti kamera depan/belakang"
            onClick={switchSide}
          >
            Balik
          </button>
        )}
        {stage === "taken" && (
          <>
            <button
              type="button"
              className={shared.button}
              disabled={busy}
              onClick={sendTaken}
            >
              {sending ? "Mengirim…" : sendLabel}
            </button>
            <button
              type="button"
              className={shared.quiet}
              disabled={busy}
              onClick={open}
            >
              Ulangi
            </button>
          </>
        )}
        {(stage === "shut" || stage === "opening") && (
          <button
            type="button"
            className={shared.button}
            disabled={busy}
            onClick={open}
          >
            {stage === "opening" ? "Membuka kamera…" : "Buka kamera"}
          </button>
        )}
        <button
          type="button"
          className={shared.quiet}
          disabled={sending}
          onClick={cancel}
        >
          Batal
        </button>
      </div>
      {fault !== null && (
        <p className={shared.error} role="alert">
          {fault}
        </p>
      )}
    </div>
  );
}
