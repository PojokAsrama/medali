"use client";

import { unstable_rethrow } from "next/navigation";
import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import styles from "./cleaning.module.css";
import type { CleaningPhotoSide } from "./cleaning-ids";
import { CLEANING_PHOTO_FILE_NAMES, cleaningSendFault } from "./cleaning-photo";
import { sendCleaningPhotoAction } from "./cleaning-proof-actions";
import type { RoomResident } from "./cleaning-proof-store";
import { PhotoCamera } from "./photo-camera";

/** What each camera of a proof says. Both open with the back camera. */
const CAMERAS = {
  before: {
    note: "Foto area yang akan dibersihkan, cukup areanya, tanpa orang.",
    preview: "Pratinjau foto sebelum",
  },
  after: {
    note: "Foto area yang sama setelah bersih, cukup areanya, tanpa orang. Lalu centang siapa saja yang ikut membersihkan.",
    preview: "Pratinjau foto sesudah",
  },
} as const satisfies Record<CleaningPhotoSide, unknown>;

function formOf(
  dutyId: string,
  side: CleaningPhotoSide,
  ticked: string[],
  photo: Blob,
): FormData {
  const form = new FormData();
  form.set("dutyId", dutyId);
  form.set("photoId", crypto.randomUUID());
  form.set("side", side);
  for (const studentId of ticked) form.append("ticked", studentId);
  form.set("photo", photo, CLEANING_PHOTO_FILE_NAMES[side]);
  return form;
}

function Ticks({
  residents,
  ticked,
  onChange,
}: {
  residents: RoomResident[];
  ticked: string[];
  onChange: (ticked: string[]) => void;
}) {
  function toggle(studentId: string, isTicked: boolean): void {
    const others = ticked.filter((id) => id !== studentId);
    onChange(isTicked ? [...others, studentId] : others);
  }
  return (
    <fieldset className={styles.ticks}>
      <legend className={shared.hidden}>Penghuni yang ikut membersihkan</legend>
      {residents.map((resident) => (
        <label key={resident.id}>
          <input
            type="checkbox"
            checked={ticked.includes(resident.id)}
            onChange={(event) => toggle(resident.id, event.target.checked)}
          />{" "}
          {resident.name}
        </label>
      ))}
    </fieldset>
  );
}

/**
 * "Foto sebelum" and "Foto sesudah" of one duty of today: each opens
 * the camera inside the page with the back camera, and "Balik" switches
 * to the front one. The photo after waits for the photo before, and
 * asks who of the room took part, the sender ticked at the start. What
 * a sent photo says stays here; the photos above show it once the page
 * is drawn again.
 */
export function CleaningProofButtons({
  dutyId,
  hasBefore,
  residents,
  senderId,
}: {
  dutyId: string;
  hasBefore: boolean;
  residents: RoomResident[];
  /** The resident who sends, ticked at the start. */
  senderId: string;
}) {
  const [open, setOpen] = useState<CleaningPhotoSide | null>(null);
  const [ticked, setTicked] = useState<string[]>([senderId]);
  const [said, setSaid] = useState<string | null>(null);

  async function send(photo: Blob): Promise<string | null> {
    if (open === null) return null;
    const form = formOf(dutyId, open, open === "after" ? ticked : [], photo);
    try {
      const sent = await sendCleaningPhotoAction(form);
      if (!sent.ok) return sent.error;
      setSaid(sent.value);
      setOpen(null);
      return null;
    } catch (error) {
      unstable_rethrow(error);
      return cleaningSendFault(error, form);
    }
  }

  if (open !== null) {
    const camera = CAMERAS[open];
    return (
      <PhotoCamera
        key={open}
        facing="environment"
        canSwitch
        mirrorsFront
        note={camera.note}
        sendLabel="Kirim"
        previewAlt={camera.preview}
        opensAtOnce
        send={send}
        onCancel={() => setOpen(null)}
      >
        {open === "after" && (
          <Ticks residents={residents} ticked={ticked} onChange={setTicked} />
        )}
      </PhotoCamera>
    );
  }
  return (
    <>
      {said && (
        <p className={shared.done} role="status">
          {said}
        </p>
      )}
      <div className={shared.actions}>
        <button
          type="button"
          className={shared.button}
          onClick={() => {
            setSaid(null);
            setOpen("before");
          }}
        >
          Foto sebelum
        </button>
        <button
          type="button"
          className={shared.button}
          disabled={!hasBefore}
          onClick={() => {
            setSaid(null);
            setOpen("after");
          }}
        >
          Foto sesudah
        </button>
      </div>
      {!hasBefore && (
        <p className={styles.note}>
          Kirim Foto sebelum dulu, lalu Foto sesudah.
        </p>
      )}
    </>
  );
}
