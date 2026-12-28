"use client";

import { Fragment, useReducer } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { ClearForm } from "./clear-form";
import { CLEAR_BUTTON } from "./clearing-words";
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
  "Poin",
  "Hukuman",
  "Diumumkan",
  "Status",
  "Tindakan",
];

/**
 * Announced violations for an account that may remove or clear some, with
 * "Putihkan (advokasi diterima)" on each row it may clear and "Hapus
 * (salah input)" on each it may remove. Under a row the form of one, when
 * open; one is open at a time. The last answer shows above the list, as
 * a removed or cleared row leaves it once the page is drawn again. A table, and
 * cards on a phone.
 */
export function RemovableTable({
  rows,
  removableIds,
  clearableIds,
  now,
  empty,
  closer = null,
}: {
  rows: AnnouncedViolation[];
  /** The rows the account may remove now, by the server's clock. */
  removableIds: string[];
  /** The rows the account may clear now, by the server's clock. */
  clearableIds: string[];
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
              const clearable = clearableIds.includes(row.id);
              const clearKey = `putih:${row.id}`;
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
                    <td data-title="Tindakan">
                      {!removable && !clearable && "-"}
                      {clearable && (
                        <button
                          type="button"
                          className={shared.quiet}
                          onClick={() =>
                            tell({ kind: "opened", key: clearKey })
                          }
                        >
                          {CLEAR_BUTTON}
                        </button>
                      )}
                      {removable && (
                        <button
                          type="button"
                          className={shared.quiet}
                          onClick={() => tell({ kind: "opened", key: row.id })}
                        >
                          {REMOVE_BUTTON}
                        </button>
                      )}
                    </td>
                  </tr>
                  {openKey === clearKey && clearable && (
                    <tr>
                      <td colSpan={TITLES.length}>
                        <ClearForm
                          violationId={row.id}
                          name={row.name}
                          day={row.day}
                          onAnswer={(sent) =>
                            tell({
                              kind: "answered",
                              key: clearKey,
                              state: sent,
                            })
                          }
                          onCancel={() => tell({ kind: "cancelled" })}
                        />
                      </td>
                    </tr>
                  )}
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
