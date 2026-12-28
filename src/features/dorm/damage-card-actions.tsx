"use client";

import { unstable_rethrow } from "next/navigation";
import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import {
  cancelDamageReportAction,
  sendDamageRepairAction,
} from "./damage-actions";
import { PhotoCamera } from "./photo-camera";

const NOT_SENT =
  "Tidak terkirim. Periksa koneksi internet, lalu coba sekali lagi.";

/** Which of the two is under way: the camera of a repair, or the question of a cancel. */
type Asked = { repair: string } | "cancel" | null;

/** "Foto perbaikan" and "Batalkan laporan" of an open report. */
export function DamageCardActions({
  reportId,
  canRepair,
  canCancel,
}: {
  reportId: string;
  canRepair: boolean;
  canCancel: boolean;
}) {
  const [asked, setAsked] = useState<Asked>(null);
  const [fault, setFault] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendRepair(photoId: string, photo: Blob) {
    const form = new FormData();
    form.set("reportId", reportId);
    form.set("photoId", photoId);
    form.set("photo", photo, "foto-perbaikan.jpg");
    try {
      const sent = await sendDamageRepairAction(form);
      return sent.ok ? null : sent.error;
    } catch (error) {
      unstable_rethrow(error);
      return NOT_SENT;
    }
  }

  async function cancel(): Promise<void> {
    setBusy(true);
    setFault(null);
    try {
      const done = await cancelDamageReportAction(reportId);
      if (!done.ok) setFault(done.error);
    } catch (error) {
      unstable_rethrow(error);
      setFault(NOT_SENT);
    } finally {
      setBusy(false);
    }
  }

  if (asked !== null && asked !== "cancel") {
    return (
      <PhotoCamera
        facing="environment"
        canSwitch
        opensAtOnce
        note="Foto hasil perbaikannya dengan kamera."
        sendLabel="Kirim foto perbaikan"
        previewAlt="Pratinjau foto perbaikan"
        send={(photo) => sendRepair(asked.repair, photo)}
        onCancel={() => setAsked(null)}
      />
    );
  }
  return (
    <>
      <div className={shared.actions}>
        {canRepair && asked === null && (
          <button
            type="button"
            className={shared.button}
            onClick={() => setAsked({ repair: crypto.randomUUID() })}
          >
            Foto perbaikan
          </button>
        )}
        {canCancel && asked === null && (
          <button
            type="button"
            className={shared.quiet}
            onClick={() => setAsked("cancel")}
          >
            Batalkan laporan
          </button>
        )}
        {asked === "cancel" && (
          <>
            <span>Batalkan laporan ini? Laporan hilang dari daftar.</span>
            <button
              type="button"
              className={shared.danger}
              disabled={busy}
              onClick={cancel}
            >
              Ya, batalkan
            </button>
            <button
              type="button"
              className={shared.quiet}
              disabled={busy}
              onClick={() => setAsked(null)}
            >
              Tidak
            </button>
          </>
        )}
      </div>
      {fault !== null && (
        <p className={shared.error} role="alert">
          {fault}
        </p>
      )}
    </>
  );
}
