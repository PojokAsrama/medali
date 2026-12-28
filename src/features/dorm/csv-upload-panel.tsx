"use client";

import { type ReactNode, useState, useTransition } from "react";
import { checkFileShape } from "@/files/csv-file";
import type { Parsed } from "@/parsed";
import shared from "@/ui/data-screen.module.css";
import { FileDrop } from "@/ui/file-drop";
import { FileSaveButtons } from "@/ui/file-save-buttons";
import styles from "@/ui/file-upload.module.css";
import { refusedResult, sentOr } from "@/ui/save-not-sent";

/** A picked file with what the server says it would do. */
interface Checked<Preview> {
  /** The key made for the file, so a second press saves it once. */
  id: string;
  file: File;
  preview: Preview;
}

function formWith(file: File): FormData {
  const form = new FormData();
  form.set("file", file);
  return form;
}

/**
 * One kind of CSV file of BAM vercel: what its columns take, its
 * template, and the place to pick or drop a file. A picked file is
 * checked by the server and shown before anything is saved; "Simpan"
 * sends it again, with the key made for it.
 */
export function CsvUploadPanel<Preview extends { ready: number }>({
  title,
  noun = "baris",
  note,
  template,
  previewFile,
  saveFile,
  children,
}: {
  title: string;
  /** What "Simpan (n) …" counts. */
  noun?: string;
  note: ReactNode;
  template: { fileName: string; csv: string };
  previewFile: (form: FormData) => Promise<Parsed<Preview>>;
  saveFile: (form: FormData) => Promise<Parsed<string>>;
  /** Draws what a picked file would do, with the buttons it is given. */
  children: (name: string, preview: Preview, buttons: ReactNode) => ReactNode;
}) {
  const [checked, setChecked] = useState<Checked<Preview> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();

  function refuse(message: string) {
    setChecked(null);
    setDone(null);
    setError(message);
  }

  function pick(file: File) {
    const wrongShape = checkFileShape(file.name, file.size);
    if (wrongShape) return refuse(wrongShape);
    startReading(async () => {
      const preview = await previewFile(formWith(file));
      if (!preview.ok) return refuse(preview.error);
      setError(null);
      setDone(null);
      setChecked({ id: crypto.randomUUID(), file, preview: preview.value });
    });
  }

  function save(sent: Checked<Preview>) {
    const form = formWith(sent.file);
    form.set("id", sent.id);
    startSaving(async () => {
      const saved = await sentOr(() => saveFile(form), refusedResult);
      if (!saved.ok) return refuse(saved.error);
      setChecked(null);
      setError(null);
      setDone(saved.value);
    });
  }

  return (
    <>
      <h2 className={shared.heading}>{title}</h2>
      {note}
      <div className={shared.actions}>
        <a
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(template.csv)}`}
          download={template.fileName}
          className={shared.quiet}
        >
          Unduh templat CSV
        </a>
      </div>
      <FileDrop disabled={reading || saving} onPick={pick} />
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
      {checked &&
        !reading &&
        children(
          checked.file.name,
          checked.preview,
          <FileSaveButtons
            key={checked.id}
            ready={checked.preview.ready}
            noun={noun}
            warning={null}
            saving={saving}
            onSave={() => save(checked)}
            onCancel={() => setChecked(null)}
          />,
        )}
    </>
  );
}
