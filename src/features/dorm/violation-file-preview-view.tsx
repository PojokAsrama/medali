import type { ReactNode } from "react";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { FileSummary, MoreRows, SkippedRows } from "@/ui/file-preview-parts";
import type { ViolationFilePreview } from "./violation-file-preview";
import { punishmentText, shownHour } from "./violation-words";

/** The first ready rows, in a box that scrolls on its own on a phone. */
function ReadyRows({ preview }: { preview: ViolationFilePreview }) {
  return (
    <>
      <div className={shared.tableWrap}>
        <table className={shared.table}>
          <thead>
            <tr>
              <th>id_bam</th>
              <th>nim</th>
              <th>nama</th>
              <th>kode_jenis</th>
              <th>alasan</th>
              <th>poin</th>
              <th>hukuman</th>
              <th>tanggal</th>
              <th>diumumkan</th>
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
                <td>{row.typeCode}</td>
                <td>{row.reason}</td>
                <td>{row.points}</td>
                <td>{punishmentText(row.punishment, row.otherPunishment)}</td>
                <td>{shownDay(row.day)}</td>
                <td>{shownHour(row.announcedAt)}</td>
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
 * What a picked violation file would do, before anything is saved.
 * `children` are the buttons, shown only when there is a row to save.
 */
export function ViolationFilePreviewView({
  name,
  preview,
  children,
}: {
  name: string;
  preview: ViolationFilePreview;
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
