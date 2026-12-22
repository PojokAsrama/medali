"use client";

import { Fragment, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { toneBadge } from "@/ui/tone-badge";
import { CancelUploadForm } from "./cancel-upload-form";
import type { ShownUpload } from "./violation-uploads";
import { shownHour } from "./violation-words";

const TITLES = ["Diunggah", "Berkas", "Baris", "Status", "Pembatalan"];

export const NO_UPLOADS = "Belum ada berkas pelanggaran yang diunggah.";

function shown(amount: number): string {
  return amount.toLocaleString("id-ID");
}

function StatusCell({ upload }: { upload: ShownUpload }) {
  if (upload.cancelledAt === null) {
    return <span className={toneBadge("good")}>Berlaku</span>;
  }
  return (
    <>
      <span className={toneBadge("plain")}>Dibatalkan</span>
      <small className={`${shared.detail} ${shared.typed}`}>
        {upload.cancelledBy} · {shownHour(upload.cancelledAt)}
      </small>
      <small className={`${shared.detail} ${shared.typed}`}>
        {upload.cancelReason}
      </small>
    </>
  );
}

/**
 * The uploads of "Riwayat unggahan", with "Batalkan" on each that may
 * still be cancelled. Under a row its form, when open; one is open at a
 * time. The last answer shows above the list. A table, and cards on a
 * phone.
 */
export function UploadHistoryTable({ uploads }: { uploads: ShownUpload[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [answer, setAnswer] = useState<FormState | null>(null);
  return (
    <>
      {answer !== null && <FormMessage state={answer} />}
      {uploads.length === 0 ? (
        <p className={shared.empty}>{NO_UPLOADS}</p>
      ) : (
        <div className={shared.tableWrap}>
          <table className={`${shared.table} ${shared.stacked}`}>
            <thead>
              <tr>
                {TITLES.map((title) => (
                  <th key={title}>{title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {uploads.map((upload) => (
                <Fragment key={upload.id}>
                  <tr>
                    <td className={shared.rowHeading} data-title="Diunggah">
                      <b>{shownHour(upload.enteredAt)}</b>
                      <small className={`${shared.detail} ${shared.typed}`}>
                        {upload.enteredBy}
                      </small>
                    </td>
                    <td data-title="Berkas">
                      <span className={shared.typed}>
                        Unggah berkas ({upload.fileName})
                      </span>
                    </td>
                    <td data-title="Baris">
                      {shown(upload.rows)} baris
                      {upload.inForce !== upload.rows && (
                        <small className={shared.detail}>
                          {shown(upload.inForce)} masih berlaku
                        </small>
                      )}
                    </td>
                    <td data-title="Status">
                      <StatusCell upload={upload} />
                    </td>
                    <td data-title="Pembatalan">
                      {upload.cancellable ? (
                        <button
                          type="button"
                          className={shared.quiet}
                          onClick={() => {
                            setAnswer(null);
                            setOpenId(upload.id);
                          }}
                        >
                          Batalkan
                        </button>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                  {openId === upload.id && upload.cancellable && (
                    <tr>
                      <td colSpan={TITLES.length}>
                        <CancelUploadForm
                          uploadId={upload.id}
                          fileName={upload.fileName}
                          onAnswer={(sent) => {
                            setAnswer(sent);
                            if (sent.done) setOpenId(null);
                          }}
                          onClose={() => setOpenId(null)}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
