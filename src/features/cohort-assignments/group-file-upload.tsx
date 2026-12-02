"use client";

import { useState, useTransition } from "react";
import { checkFileShape, MAX_FILE_ROWS } from "@/files/csv-file";
import shared from "@/ui/data-screen.module.css";
import { FileDrop } from "@/ui/file-drop";
import styles from "@/ui/file-upload.module.css";
import { FormMessage } from "@/ui/form-message";
import { previewGroupFileAction, saveGroupFileAction } from "./actions";
import {
  GROUP_TEMPLATE_FILE_NAME,
  type GroupFilePreview,
  groupTemplateCsv,
} from "./group-file";
import { GROUP_NAME_MAX } from "./group-name";
import { useChangeAnswer, useOneSave } from "./one-save";

const ASK_BEFORE_REPLACING =
  "Ganti draf dengan isi berkas ini? Susunan dan pengasuh pada draf akan diganti.";

const TEMPLATE_LINK = `data:text/csv;charset=utf-8,${encodeURIComponent(groupTemplateCsv())}`;

/** A picked file with what the server says it would make. */
interface Checked {
  file: File;
  preview: GroupFilePreview;
}

function shown(amount: number): string {
  return amount.toLocaleString("id-ID");
}

function ColumnNotes() {
  return (
    <p className={styles.uploadNote}>
      Satu baris per mahasiswa. Kolom: <b>NIM</b>, <b>Nama Kelompok</b>. Satu
      kelompok hanya berisi mahasiswa dari satu program studi dan jalur. Nama
      kelompok paling banyak {GROUP_NAME_MAX} karakter. Satu berkas paling
      banyak {shown(MAX_FILE_ROWS)} baris dan 1 MB.
    </p>
  );
}

function Summary({
  name,
  cohortYear,
  preview,
}: {
  name: string;
  cohortYear: number;
  preview: GroupFilePreview;
}) {
  const warn = preview.skipped.length > 0 || preview.notInFile > 0;
  return (
    <p
      className={
        warn ? `${styles.fileResult} ${styles.fileWarn}` : styles.fileResult
      }
      role="status"
    >
      <b>{name}</b>: {shown(preview.groups)} kelompok, {shown(preview.members)}{" "}
      anggota. {shown(preview.notInFile)} mahasiswa baru angkatan {cohortYear}{" "}
      tidak ada di berkas dan tetap belum punya kelompok.
      {preview.skipped.length > 0 &&
        ` ${shown(preview.skipped.length)} baris dilewati.`}
    </p>
  );
}

function SkippedRows({ preview }: { preview: GroupFilePreview }) {
  if (preview.skipped.length === 0) return null;
  return (
    <details className={styles.skipped} open>
      <summary>Baris yang dilewati</summary>
      <ul>
        {preview.skipped.map(({ row, nim, reason }) => (
          <li key={row}>
            Baris {shown(row)}
            {nim && ` (${nim})`}: {reason}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * "2. Bentuk kelompok": what the file takes, the sample file, and the
 * place to pick or drop one. A picked file is checked by the server and
 * shown before anything is saved. "Simpan" sends it again, with the
 * version of the draft shown, and asks first when that draft would be
 * replaced.
 */
export function GroupFileUpload({
  cohortYear,
  version,
}: {
  cohortYear: number;
  /** The version of the draft shown, or 0 for an angkatan without one. */
  version: number;
}) {
  const { isSaving, save } = useOneSave();
  const [state, sendChange] = useChangeAnswer(saveGroupFileAction);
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
    const form = new FormData();
    form.set("cohortYear", String(cohortYear));
    form.set("file", file);
    startReading(async () => {
      const preview = await previewGroupFileAction(form);
      if (!preview.ok) return refuse(preview.error);
      setError(null);
      setChecked({ file, preview: preview.value });
    });
  }

  function saveFile(file: File) {
    if (version > 0 && !window.confirm(ASK_BEFORE_REPLACING)) return;
    const form = new FormData();
    form.set("cohortYear", String(cohortYear));
    form.set("version", String(version));
    form.set("file", file);
    save(async () => {
      await sendChange(form);
      setChecked(null);
    });
  }

  return (
    <>
      <ColumnNotes />
      <div className={shared.actions}>
        <a
          href={TEMPLATE_LINK}
          download={GROUP_TEMPLATE_FILE_NAME}
          className={shared.quiet}
        >
          Unduh contoh berkas
        </a>
      </div>
      <FileDrop disabled={reading || isSaving} onPick={pick} />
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
        <>
          <Summary
            name={checked.file.name}
            cohortYear={cohortYear}
            preview={checked.preview}
          />
          <SkippedRows preview={checked.preview} />
          {checked.preview.groups > 0 && (
            <div className={shared.actions}>
              <button
                type="button"
                className={shared.button}
                disabled={isSaving}
                onClick={() => saveFile(checked.file)}
              >
                {isSaving ? "Menyimpan…" : "Simpan"}
              </button>
              <button
                type="button"
                className={shared.quiet}
                disabled={isSaving}
                onClick={() => setChecked(null)}
              >
                Batal
              </button>
            </div>
          )}
        </>
      )}
      <FormMessage state={state} />
    </>
  );
}
