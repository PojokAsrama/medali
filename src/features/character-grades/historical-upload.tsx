"use client";

import { Fragment, useState, useTransition } from "react";
import { checkFileShape } from "@/files/csv-file";
import shared from "@/ui/data-screen.module.css";
import { FileDrop } from "@/ui/file-drop";
import { FileSaveButtons } from "@/ui/file-save-buttons";
import styles from "@/ui/file-upload.module.css";
import {
  refusedResult,
  SAVE_FAILED,
  SAVE_NOT_SENT,
  sentOr,
} from "@/ui/save-not-sent";
import {
  previewHistoricalFileAction,
  saveHistoricalFileAction,
} from "./historical-actions";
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
  /** The key made for the file, so a second press saves it once. */
  id: string;
  /** The period the file was checked for. */
  periodId: string;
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

/** Whether a save that failed may be pressed again on the same preview. */
function keepsPicked(error: string): boolean {
  return error === SAVE_NOT_SENT || error === SAVE_FAILED;
}

/**
 * "Unggah nilai historis" of Penilaian karakter: the period that has
 * ended and is not closed, what the columns take, the template, and the
 * place to pick or drop a file once a period is picked. A picked file is
 * checked by the server and shown, with Nilai akhir and Huruf, before
 * anything is saved; "Simpan" sends it again, with the key made for it,
 * so a second press saves it once. `periods` are those periods, newest
 * first.
 */
export function HistoricalUpload({
  periods,
}: {
  periods: readonly SemesterOption[];
}) {
  const [periodId, setPeriodId] = useState("");
  const [checked, setChecked] = useState<Checked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();

  function refuse(message: string) {
    setChecked(null);
    setDone(null);
    setError(message);
  }

  function choose(chosen: string) {
    // A preview belongs to the period it was made for.
    setChecked(null);
    setError(null);
    setDone(null);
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
      setDone(null);
      setChecked({
        id: crypto.randomUUID(),
        periodId,
        file,
        preview: preview.value,
      });
    });
  }

  function save(sent: Checked) {
    const form = formWith(sent.file, sent.periodId);
    form.set("id", sent.id);
    startSaving(async () => {
      const saved = await sentOr(
        () => saveHistoricalFileAction(form),
        refusedResult,
      );
      if (!saved.ok && keepsPicked(saved.error)) return setError(saved.error);
      if (!saved.ok) return refuse(saved.error);
      setChecked(null);
      setError(null);
      setPeriodId("");
      setDone(saved.value);
    });
  }

  const busy = reading || saving;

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
      {done && !reading && (
        <p className={styles.fileResult} role="status">
          {done}
        </p>
      )}
      {checked && !reading && (
        <HistoricalFilePreviewView
          name={checked.file.name}
          preview={checked.preview}
        >
          <FileSaveButtons
            ready={checked.preview.ready}
            warning={null}
            saving={saving}
            onSave={() => save(checked)}
            onCancel={() => setChecked(null)}
          />
        </HistoricalFilePreviewView>
      )}
    </section>
  );
}
