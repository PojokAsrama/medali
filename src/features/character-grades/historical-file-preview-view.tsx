import type { ReactNode } from "react";
import { GradeLetterBadge } from "@/character-grades/grade-letter-badge";
import { shownFinal, shownPart } from "@/character-grades/grade-words";
import shared from "@/ui/data-screen.module.css";
import { FileSummary, MoreRows, SkippedRows } from "@/ui/file-preview-parts";
import type {
  HistoricalFilePreview,
  HistoricalPreviewRow,
} from "./historical-file-preview";

function ReadyRow({ row }: { row: HistoricalPreviewRow }) {
  const { parts } = row;
  return (
    <tr>
      <td>{row.nim}</td>
      <td>
        <span className={shared.typed}>{row.name}</span>
      </td>
      <td>{shownPart(parts.attendance)}</td>
      <td>{shownPart(parts.mentoring)}</td>
      <td>{shownPart(parts.siku)}</td>
      <td>{shownPart(parts.skpm)}</td>
      <td>{shownFinal(row.grade)}</td>
      <td>
        <GradeLetterBadge grade={row.grade} />
      </td>
    </tr>
  );
}

/** The first ready rows, in a box that scrolls sideways on a phone. */
function ReadyRows({ preview }: { preview: HistoricalFilePreview }) {
  return (
    <>
      <div className={shared.tableWrap}>
        <table className={shared.table}>
          <thead>
            <tr>
              <th>nim</th>
              <th>nama</th>
              <th>kehadiran</th>
              <th>pengasuhan</th>
              <th>siku</th>
              <th>skpm</th>
              <th>Nilai akhir</th>
              <th>Huruf</th>
            </tr>
          </thead>
          <tbody>
            {preview.firstRows.map((row) => (
              <ReadyRow key={row.row} row={row} />
            ))}
          </tbody>
        </table>
      </div>
      <MoreRows more={preview.ready - preview.firstRows.length} />
    </>
  );
}

/**
 * What a picked historical grade file would do, before anything is
 * saved. `children` are the buttons, shown only when there is a row to
 * save.
 */
export function HistoricalFilePreviewView({
  name,
  preview,
  children,
}: {
  name: string;
  preview: HistoricalFilePreview;
  children: ReactNode;
}) {
  return (
    <>
      <FileSummary
        name={name}
        ready={preview.ready}
        skipped={preview.skipped}
        duplicates={preview.duplicates}
      />
      {preview.ready > 0 && <ReadyRows preview={preview} />}
      <SkippedRows skipped={preview.skipped} first={preview.firstSkipped} />
      {preview.ready > 0 && <div className={shared.actions}>{children}</div>}
    </>
  );
}
