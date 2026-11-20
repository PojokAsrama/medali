"use client";

import { Fragment, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import styles from "@/ui/file-upload.module.css";
import {
  HISTORICAL_FILE_COLUMNS,
  HISTORICAL_FILE_NOTE,
  HISTORICAL_MAX_ROWS,
  HISTORICAL_TEMPLATE_FILE_NAME,
  historicalTemplateCsv,
} from "./historical-file-columns";
import type { SemesterOption } from "./semester-choice";

const TEMPLATE_LINK = `data:text/csv;charset=utf-8,${encodeURIComponent(historicalTemplateCsv())}`;

export const NO_UPLOADABLE_PERIOD =
  "Tidak ada periode yang sudah berakhir dan belum ditutup.";

function ColumnNotes() {
  return (
    <p className={styles.uploadNote}>
      Satu baris per mahasiswa. Kolom:{" "}
      {HISTORICAL_FILE_COLUMNS.map(({ title }, place) => (
        <Fragment key={title}>
          {place > 0 && ", "}
          <b>{title}</b>
        </Fragment>
      ))}
      . {HISTORICAL_FILE_NOTE} Satu berkas paling banyak{" "}
      {HISTORICAL_MAX_ROWS.toLocaleString("id-ID")} baris dan 1 MB.
    </p>
  );
}

/** "Periode akademik": the period the whole file is for. */
function PeriodPick({
  periods,
  periodId,
  disabled,
  onChange,
}: {
  periods: readonly SemesterOption[];
  periodId: string;
  disabled: boolean;
  onChange: (periodId: string) => void;
}) {
  return (
    <div className={shared.form}>
      <label className={shared.field}>
        Periode akademik
        <select
          className={shared.input}
          value={periodId}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Pilih periode</option>
          {periods.map((period) => (
            <option key={period.id} value={period.id}>
              {period.title}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/**
 * "Unggah nilai historis" of Penilaian karakter: the period that has
 * ended and is not closed, what the columns take, and the template.
 * `periods` are those periods, newest first.
 */
export function HistoricalUpload({
  periods,
}: {
  periods: readonly SemesterOption[];
}) {
  const [periodId, setPeriodId] = useState("");

  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Unggah nilai historis</h2>
      <ColumnNotes />
      {periods.length === 0 ? (
        <p className={shared.empty}>{NO_UPLOADABLE_PERIOD}</p>
      ) : (
        <PeriodPick
          periods={periods}
          periodId={periodId}
          disabled={false}
          onChange={setPeriodId}
        />
      )}
      <div className={shared.actions}>
        <a
          href={TEMPLATE_LINK}
          download={HISTORICAL_TEMPLATE_FILE_NAME}
          className={shared.quiet}
        >
          Unduh templat CSV
        </a>
      </div>
    </section>
  );
}
