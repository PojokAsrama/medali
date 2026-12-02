"use client";

import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import {
  sendDepartureReportAction,
  sendReturnReportAction,
} from "./leave-actions";
import { PhotoCamera } from "./photo-camera";
import {
  REPORT_CAMERA_WORDS,
  type ReportKind,
  reportSendFault,
} from "./return-photo";

function formOf(
  kind: ReportKind,
  leaveId: string,
  reportId: string,
  photo: Blob,
): FormData {
  const form = new FormData();
  form.set("leaveId", leaveId);
  form.set("reportId", reportId);
  form.set("photo", photo, REPORT_CAMERA_WORDS[kind].fileName);
  return form;
}

/** What sends each report. */
const SEND_ACTIONS = {
  departure: sendDepartureReportAction,
  return: sendReturnReportAction,
} as const satisfies Record<ReportKind, unknown>;

/**
 * "Lapor keluar asrama" or "Lapor kembali ke asrama" opened: the camera
 * of the phone on the screen's side, and "Kirim laporan keluar" or
 * "Kirim laporan kembali" sends its photo. The key of the report keeps
 * it once on the server.
 */
export function ReportCamera({
  kind,
  leaveId,
  reportId,
  note,
  onSent,
  onCancel,
}: {
  kind: ReportKind;
  leaveId: string;
  reportId: string;
  /** What is said above the camera. */
  note: ReactNode;
  onSent: (words: string) => void;
  onCancel: () => void;
}) {
  const words = REPORT_CAMERA_WORDS[kind];

  async function send(photo: Blob): Promise<string | null> {
    const form = formOf(kind, leaveId, reportId, photo);
    try {
      const sent = await SEND_ACTIONS[kind](form);
      if (!sent.ok) return sent.error;
      onSent(sent.value);
      return null;
    } catch (error) {
      unstable_rethrow(error);
      return reportSendFault(error, form, kind);
    }
  }

  return (
    <PhotoCamera
      facing="user"
      note={note}
      sendLabel={words.send}
      previewAlt={words.preview}
      send={send}
      onCancel={onCancel}
    />
  );
}
