"use client";

import { Fragment, useState, useTransition } from "react";
import { checkFileShape, MAX_FILE_ROWS } from "@/files/csv-file";
import shared from "@/ui/data-screen.module.css";
import { FileDrop } from "@/ui/file-drop";
import styles from "@/ui/file-upload.module.css";
import { previewViolationFileAction } from "./violation-file-actions";
import {
  VIOLATION_FILE_COLUMNS,
  VIOLATION_FILE_NOTE,
  VIOLATION_TEMPLATE_FILE_NAME,
  violationTemplateCsv,
} from "./violation-file-columns";
import type { ViolationFilePreview } from "./violation-file-preview";
import { ViolationFilePreviewView } from "./violation-file-preview-view";

const TEMPLATE_LINK = `data:text/csv;charset=utf-8,${encodeURIComponent(violationTemplateCsv())}`;

/** A picked file with what the server says it would do. */
interface Checked {
  /** The key made for the file, so a second press saves it once. */
  id: string;
  file: File;
  preview: ViolationFilePreview;
}

function formWith(file: File): FormData {
  const form = new FormData();
  form.set("file", file);
  return form;
}

function ColumnNotes() {
  return (
    <p className={styles.uploadNote}>
      Satu baris per pelanggaran, dari berkas CSV BAM vercel. Kolom:{" "}
      {VIOLATION_FILE_COLUMNS.map(({ title }, place) => (
        <Fragment key={title}>
          {place > 0 && ", "}
          <b>{title}</b>
        </Fragment>
      ))}
      . {VIOLATION_FILE_NOTE} Satu berkas paling banyak{" "}
      {MAX_FILE_ROWS.toLocaleString("id-ID")} baris dan 1 MB.
    </p>
  );
}

/**
 * "Unggah berkas" of Pelanggaran: what the columns take, the template,
 * and the place to pick or drop a file. A picked file is checked by the
 * server and shown before anything is saved.
 */
export function ViolationUpload() {
  const [checked, setChecked] = useState<Checked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, startReading] = useTransition();

  function refuse(message: string) {
    setChecked(null);
    setError(message);
  }

  function pick(file: File) {
    const wrongShape = checkFileShape(file.name, file.size);
    if (wrongShape) return refuse(wrongShape);
    startReading(async () => {
      const preview = await previewViolationFileAction(formWith(file));
      if (!preview.ok) return refuse(preview.error);
      setError(null);
      setChecked({ id: crypto.randomUUID(), file, preview: preview.value });
    });
  }

  return (
    <>
      <h2 className={shared.heading}>Unggah berkas pelanggaran</h2>
      <ColumnNotes />
      <div className={shared.actions}>
        <a
          href={TEMPLATE_LINK}
          download={VIOLATION_TEMPLATE_FILE_NAME}
          className={shared.quiet}
        >
          Unduh templat CSV
        </a>
      </div>
      <FileDrop disabled={reading} onPick={pick} />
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
        <ViolationFilePreviewView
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
        </ViolationFilePreviewView>
      )}
    </>
  );
}
