"use client";

import { Fragment, useReducer } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import type { FollowUpCloser } from "./follow-up-note";
import { historyAfter, NO_ROW_OPEN } from "./history-state";
import { REMOVE_BUTTON } from "./removal-words";
import { RemoveForm } from "./remove-form";
import type { AnnouncedViolation } from "./violation-announcement";
import { ViolationCells } from "./violation-lists";

const TITLES = [
  "Tanggal",
  "Mahasiswa",
  "Alasan pelanggaran",
  "Hukuman",
  "Diumumkan",
  "Status",
  "Penghapusan",
];

/**
 * Announced violations for an account that may remove some, with "Hapus
 * (salah input)" on each row it may remove. Under a row its form, when
 * open; one is open at a time. The last answer shows above the list, as
 * a removed row leaves it once the page is drawn again. A table, and
 * cards on a phone.
 */
export function RemovableTable({
  rows,
  removableIds,
  now,
  empty,
  closer = null,
}: {
  rows: AnnouncedViolation[];
  /** The rows the account may remove now, by the server's clock. */
  removableIds: string[];
  now: Date;
  /** Said in place of the list when it holds no rows. */
  empty: string;
  /** The account as one that closes follow-ups, or null when it does not. */
  closer?: FollowUpCloser | null;
}) {
  const [state, tell] = useReducer(historyAfter, NO_ROW_OPEN);
  const { openKey, answer } = state;
  if (rows.length === 0) {
    return (
      <>
        {answer !== null && <FormMessage state={answer.state} />}
        <p className={shared.empty}>{empty}</p>
      </>
    );
  }
  return (
    <>
      {answer !== null && <FormMessage state={answer.state} />}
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
            {rows.map((row) => {
              const removable = removableIds.includes(row.id);
              return (
                <Fragment key={row.id}>
                  <tr>
                    <ViolationCells
                      row={row}
                      now={now}
                      reader="staff"
                      withStudent
                      closer={closer}
                    />
                    <td data-title="Penghapusan">
                      {removable ? (
                        <button
                          type="button"
                          className={shared.quiet}
                          onClick={() => tell({ kind: "opened", key: row.id })}
                        >
                          {REMOVE_BUTTON}
                        </button>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                  {openKey === row.id && removable && (
                    <tr>
                      <td colSpan={TITLES.length}>
                        <RemoveForm
                          violationId={row.id}
                          name={row.name}
                          day={row.day}
                          onAnswer={(sent) =>
                            tell({ kind: "answered", key: row.id, state: sent })
                          }
                          onCancel={() => tell({ kind: "cancelled" })}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
