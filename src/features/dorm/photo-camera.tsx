"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { JPEG } from "@/files/file-kinds";
import shared from "@/ui/data-screen.module.css";
import { shrunkSize } from "@/ui/photo-size";
import { CAMERA_FAILED, cameraFault, NO_CAMERA_HERE } from "./camera-fault";
import styles from "./leave.module.css";

/** How much of the detail a sent photo keeps: enough to see the dorm. */
const JPEG_QUALITY = 0.72;

/** Where the camera stands: shut, opening, showing what it sees, or a photo taken. */
type Stage = "shut" | "opening" | "live" | "taken";

/** Which camera of the phone: the one on the screen's side, or the back one. */
export type CameraFacing = "user" | "environment";

interface TakenPhoto {
  blob: Blob;
  preview: string;
}

function stopCamera(stream: MediaStream | null): void {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

/** What the camera shows now, made smaller and drawn as a JPEG. */
function frameOf(video: HTMLVideoElement): Promise<Blob | null> {
  const size = shrunkSize({
    width: video.videoWidth,
    height: video.videoHeight,
  });
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (context === null) return Promise.resolve(null);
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
 */
export function PhotoCamera({
  facing,
  note,
  sendLabel,
  previewAlt,
  opensAtOnce = false,
  send,
  onCancel,
  children,
}: {
  facing: CameraFacing;
  /** What is said above the camera. */
  note: ReactNode;
  sendLabel: string;
  previewAlt: string;
  /** Whether the camera opens as soon as it shows, without "Buka kamera". */
  opensAtOnce?: boolean;
  send: (photo: Blob) => Promise<string | null>;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const openedAtOnce = useRef(false);
  const [stage, setStage] = useState<Stage>("shut");
  const [photo, setPhoto] = useState<TakenPhoto | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // The camera is let go of when the camera closes.
  useEffect(() => () => stopCamera(streamRef.current), []);
  // The preview is kept by the browser until it is let go of.
  useEffect(() => {
    if (photo === null) return;
    return () => URL.revokeObjectURL(photo.preview);
  }, [photo]);

  function shut(): void {
    stopCamera(streamRef.current);
    streamRef.current = null;
  }

  async function open(): Promise<void> {
    setFault(null);
    setPhoto(null);
    const video = videoRef.current;
    if (!navigator.mediaDevices?.getUserMedia || video === null) {
      setFault(NO_CAMERA_HERE);
      return;
    }
    setStage("opening");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing },
        audio: false,
      });
      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();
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
    const blob = await frameOf(video);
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
    shut();
    onCancel();
  }

  const busy = stage === "opening" || sending;
  return (
    <div className={styles.camera}>
      <p className={styles.note}>{note}</p>
      <video
        ref={videoRef}
        className={styles.cameraView}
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
          <button type="button" className={shared.button} onClick={take}>
            Ambil foto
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
