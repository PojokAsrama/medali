"use client";

import { Fragment, useState, useTransition } from "react";
import { checkFileShape } from "@/files/csv-file";
import shared from "@/ui/data-screen.module.css";
import { FileDrop } from "@/ui/file-drop";
import styles from "@/ui/file-upload.module.css";
import { previewHistoricalFileAction } from "./historical-actions";
import {
  HISTORICAL_FILE_COLUMNS,
  HISTORICAL_FILE_NOTE,
  HISTORICAL_MAX_ROWS,
  HISTORICAL_TEMPLATE_FILE_NAME,
  historicalTemplateCsv,
} from "./historical-file-columns";
import type { HistoricalFilePreview } from "./historical-file-preview";
import { HistoricalFilePreviewView } from "./historical-file-preview-view";
import type { SemesterOption } from "./semester-choice";

const TEMPLATE_LINK = `data:text/csv;charset=utf-8,${encodeURIComponent(historicalTemplateCsv())}`;

export const NO_UPLOADABLE_PERIOD =
  "Tidak ada periode yang sudah berakhir dan belum ditutup.";

/** A picked file with what the server says it would do. */
interface Checked {
  file: File;
  preview: HistoricalFilePreview;
}

function formWith(file: File, periodId: string): FormData {
  const form = new FormData();
  form.set("file", file);
  form.set("periodId", periodId);
  return form;
}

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
 * ended and is not closed, what the columns take, the template, and the
 * place to pick or drop a file once a period is picked. A picked file is
 * checked by the server and shown, with Nilai akhir and Huruf, before
 * anything is saved. `periods` are those periods, newest first.
 */
export function HistoricalUpload({
  periods,
}: {
  periods: readonly SemesterOption[];
}) {
  const [periodId, setPeriodId] = useState("");
  const [checked, setChecked] = useState<Checked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, startReading] = useTransition();

  function refuse(message: string) {
    setChecked(null);
    setError(message);
  }

  function choose(chosen: string) {
    // A preview belongs to the period it was made for.
    setChecked(null);
    setError(null);
    setPeriodId(chosen);
  }

  function pick(file: File) {
    const wrongShape = checkFileShape(file.name, file.size);
    if (wrongShape) return refuse(wrongShape);
    startReading(async () => {
      const preview = await previewHistoricalFileAction(
        formWith(file, periodId),
      );
      if (!preview.ok) return refuse(preview.error);
      setError(null);
      setChecked({ file, preview: preview.value });
    });
  }

  const busy = reading;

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
          disabled={busy}
          onChange={choose}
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
      {periods.length > 0 && (
        <FileDrop disabled={busy || periodId === ""} onPick={pick} />
      )}
      {reading && (
        <p className={shared.detail} role="status">
          Membaca berkas…
        </p>
      )}
      {error && !reading && (
        <p className={`${styles.fileResult} ${styles.fileWarn}`} role="alert">
          {error}
        </p>
      )}
      {checked && !reading && (
        <HistoricalFilePreviewView
          name={checked.file.name}
          preview={checked.preview}
        >
          <button
            type="button"
            className={shared.quiet}
            onClick={() => setChecked(null)}
          >
            Batal
          </button>
        </HistoricalFilePreviewView>
      )}
    </section>
  );
}
