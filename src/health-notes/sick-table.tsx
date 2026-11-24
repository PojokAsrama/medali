import type { ReactNode } from "react";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { FinalCategoryBadge } from "./category-badge";
import {
  examinerOf,
  ILLNESS_WORDS,
  NOTE_MISSING,
  noteText,
  roomWords,
} from "./health-words";
import type { RecapRow } from "./sick-list";

function HistoryCell({ row }: { row: RecapRow }) {
  const { note } = row;
  if (note === null) {
    return <span className={shared.emptyCell}>{NOTE_MISSING}</span>;
  }
  return (
    <>
      {note.illnesses.map(({ illness }) => (
        <span key={illness} className={shared.badge}>
          {ILLNESS_WORDS[illness]}
        </span>
      ))}
      <small className={shared.detail}>{noteText(note)}</small>
    </>
  );
}

/** What a place adds of its own to a row: under its category, and before its history. */
export interface SickRowMore {
  category: (row: RecapRow) => ReactNode;
  history: (row: RecapRow) => ReactNode;
}

/** A column "Status" a place adds after Kategori, with what each row shows in it. */
export type SickStatusCell = (row: RecapRow) => ReactNode;

/**
 * A last column a place adds with the buttons of each row, with the name
 * the column has in the head. Its cells have no title, so on a phone
 * they take the width of the card.
 */
export interface SickButtons {
  label: string;
  cell: (row: RecapRow) => ReactNode;
}

function SickStudentRow({
  row,
  more,
  status,
  buttons,
}: {
  row: RecapRow;
  more: SickRowMore | undefined;
  status: SickStatusCell | undefined;
  buttons: SickButtons["cell"] | undefined;
}) {
  const { note } = row;
  return (
    <tr>
      <td className={shared.rowHeading} data-title="Mahasiswa">
        <b className={shared.typed}>{row.name}</b>
        <small className={shared.detail}>
          {row.nim} · {row.program}
        </small>
      </td>
      <td data-title="Kamar">{roomWords(row.dorm, row.room)}</td>
      <td data-title="Pengasuh">{row.mentorName ?? "-"}</td>
      <td data-title="Kategori">
        <FinalCategoryBadge final={row.final} showsMark />
        {more?.category(row)}
      </td>
      {status && <td data-title="Status">{status(row)}</td>}
      <td data-title="Riwayat penyakit dan catatan">
        {more?.history(row)}
        <HistoryCell row={row} />
      </td>
      <td data-title="Dicatat">
        {note === null ? (
          "-"
        ) : (
          <>
            {shownDay(note.examinedOn)}
            <small className={shared.detail}>{examinerOf(note)}</small>
          </>
        )}
      </td>
      {buttons && <td>{buttons(row)}</td>}
    </tr>
  );
}

/**
 * The rows of a list of sick students: Mahasiswa, Kamar, Pengasuh,
 * Kategori, "Riwayat penyakit dan catatan" and Dicatat. On a phone each
 * student is a block of its own. A place may add to each row, and may
 * add the column Status and a last column of buttons.
 */
export function SickTable({
  rows,
  more,
  status,
  buttons,
}: {
  rows: readonly RecapRow[];
  more?: SickRowMore;
  status?: SickStatusCell;
  buttons?: SickButtons | undefined;
}) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Mahasiswa</th>
            <th>Kamar</th>
            <th>Pengasuh</th>
            <th>Kategori</th>
            {status && <th>Status</th>}
            <th>Riwayat penyakit dan catatan</th>
            <th>Dicatat</th>
            {buttons && <th aria-label={buttons.label} />}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <SickStudentRow
              key={row.id}
              row={row}
              more={more}
              status={status}
              buttons={buttons?.cell}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
