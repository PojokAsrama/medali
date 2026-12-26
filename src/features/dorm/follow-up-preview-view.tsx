import type { ReactNode } from "react";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { FileSummary, MoreRows, SkippedRows } from "@/ui/file-preview-parts";
import type { FollowUpFilePreview } from "./follow-up-file";
import { followUpName, shownWeekday } from "./follow-up-words";

/** The first ready rows, in a box that scrolls on its own on a phone. */
function ReadyRows({ preview }: { preview: FollowUpFilePreview }) {
  return (
    <>
      <div className={shared.tableWrap}>
        <table className={shared.table}>
          <thead>
            <tr>
              <th>id_bam</th>
              <th>nim</th>
              <th>nama</th>
              <th>pelanggaran</th>
              <th>tindak_lanjut</th>
              <th>tanggal_laksana</th>
            </tr>
          </thead>
          <tbody>
            {preview.firstRows.map((row) => (
              <tr key={row.row}>
                <td>
                  <span className={shared.typed}>{row.idBam}</span>
                </td>
                <td>{row.nim}</td>
                <td>
                  <span className={shared.typed}>{row.name}</span>
                </td>
                <td>
                  <span className={shared.typed}>
                    {shownDay(row.day)} · {row.reason}
                  </span>
                </td>
                <td>{followUpName(row.followUp)}</td>
                <td>{shownWeekday(row.heldDay)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <MoreRows more={preview.ready - preview.firstRows.length} />
    </>
  );
}

/**
 * What a picked follow-up file would do, before anything is saved.
 * `children` are the buttons, shown only when there is a row to save.
 */
export function FollowUpPreviewView({
  name,
  preview,
  children,
}: {
  name: string;
  preview: FollowUpFilePreview;
  children: ReactNode;
}) {
  return (
    <>
      <FileSummary
        name={name}
        ready={preview.ready}
        skipped={preview.skipped}
      />
      {preview.ready > 0 && <ReadyRows preview={preview} />}
      <SkippedRows skipped={preview.skipped} first={preview.firstSkipped} />
      {preview.ready > 0 && <div className={shared.actions}>{children}</div>}
    </>
  );
}
