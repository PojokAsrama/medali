"use client";

import { type FormEvent, useState, useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { sentOr } from "@/ui/save-not-sent";
import styles from "./counselling.module.css";
import { saveDutyAction } from "./duty-actions";
import { ChangedCell } from "./duty-changed";
import { DUTY_DAY_NAMES, DUTY_DAYS, isDutyDay } from "./duty-days";
import type { DutyRow } from "./duty-view";
import { NOT_ON_DUTY } from "./duty-words";
import { refusedOutcome } from "./not-sent";
import type { DutyOutcome } from "./save-duty";

function stateOf(outcome: DutyOutcome | null): FormState {
  if (outcome === null) return { error: null, done: null };
  if (outcome.kind === "kept") return { error: null, done: outcome.done };
  return { error: outcome.error, done: null };
}

/** The ticks of Senin to Jumat of one Konselor, with "Simpan". */
function DutyDayForm({
  row,
  onSaid,
}: {
  row: DutyRow;
  onSaid: (outcome: DutyOutcome | null) => void;
}) {
  const [pending, startSending] = useTransition();

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const days = new FormData(event.currentTarget)
      .getAll("days")
      .map(Number)
      .filter(isDutyDay);
    const seen = row.changedAt === null ? null : row.changedAt.toISOString();
    onSaid(null);
    startSending(async () => {
      onSaid(
        await sentOr(
          () => saveDutyAction({ accountId: row.accountId, days, seen }),
          refusedOutcome,
        ),
      );
    });
  }

  return (
    <form onSubmit={send} className={styles.dutyForm}>
      <fieldset className={shared.roles}>
        <legend className={shared.hidden}>Hari bertugas {row.name}</legend>
        {DUTY_DAYS.map((day) => (
          <label key={day} className={shared.role}>
            <input
              type="checkbox"
              name="days"
              value={day}
              defaultChecked={row.days.includes(day)}
            />
            <span>{DUTY_DAY_NAMES[day]}</span>
          </label>
        ))}
      </fieldset>
      {row.days.length === 0 && (
        <span className={styles.sub}>{NOT_ON_DUTY}</span>
      )}
      <button type="submit" className={shared.quiet} disabled={pending}>
        Simpan<span className={shared.hidden}> hari bertugas {row.name}</span>
      </button>
    </form>
  );
}

/**
 * The list Kepala Unit sets: each Konselor with the ticks of Senin to
 * Jumat and "Simpan", and what the last save said above it. A row is
 * drawn anew once its days change, so after a save, or a refusal because
 * a colleague saved first, it shows the days kept.
 */
export function DutySetTable({ rows }: { rows: DutyRow[] }) {
  const [said, setSaid] = useState<DutyOutcome | null>(null);
  return (
    <>
      <FormMessage state={stateOf(said)} />
      <div className={shared.tableWrap}>
        <table className={`${shared.table} ${shared.stacked}`}>
          <thead>
            <tr>
              <th>Konselor</th>
              <th>Hari bertugas</th>
              <th>Diubah</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.accountId}>
                <td className={shared.rowHeading} data-title="Konselor">
                  <b className={shared.typed}>{row.name}</b>
                </td>
                <td data-title="Hari bertugas">
                  <DutyDayForm
                    key={row.changedAt?.toISOString() ?? "never"}
                    row={row}
                    onSaid={setSaid}
                  />
                </td>
                <td data-title="Diubah">
                  <ChangedCell row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
