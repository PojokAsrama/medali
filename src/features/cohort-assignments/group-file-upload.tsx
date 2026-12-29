"use client";

import { useState, useTransition } from "react";
import { stageName } from "@/academic-periods/stages";
import { checkFileShape } from "@/files/csv-file";
import shared from "@/ui/data-screen.module.css";
import { FileDrop } from "@/ui/file-drop";
import { FileSummary, SkippedRows } from "@/ui/file-preview-parts";
import styles from "@/ui/file-upload.module.css";
import { FormMessage } from "@/ui/form-message";
import { previewGroupFileAction, saveGroupFileAction } from "./actions";
import type { AssignmentStatus } from "./assignment-steps";
import { changeForm } from "./change-form";
import {
  askBeforeReplacing,
  GROUP_TEMPLATE_FILE_NAME,
  type GroupFilePreview,
  groupTemplateCsv,
  NO_GROUP_IN_FILE,
} from "./group-file";
import { GROUP_NAME_MAX } from "./group-name";
import { useChangeAnswer, useOneSave } from "./one-save";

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
      kelompok hanya berisi mahasiswa dari satu program studi dan satu jalur,
      dari angkatan mana pun. Nama kelompok paling banyak {GROUP_NAME_MAX}{" "}
      karakter. Satu berkas paling besar 1 MB.
    </p>
  );
}

/**
 * The rows of a checked file, then the groups it would make and the
 * waiting students of the Tahapan that none of them holds, with the rows
 * skipped.
 */
function Preview({
  name,
  stage,
  round,
  preview,
}: {
  name: string;
  stage: number;
  round: number;
  preview: GroupFilePreview;
}) {
  const left =
    round > 0
      ? "anggota kelompok yang dirombak"
      : `mahasiswa tahap ${stageName(stage)} yang belum punya kelompok`;
  return (
    <>
      <FileSummary
        name={name}
        ready={preview.members}
        skipped={preview.skipped}
      />
      <p className={shared.detail}>
        {shown(preview.groups)} kelompok dengan {shown(preview.members)}{" "}
        anggota. {shown(preview.notInFile)} {left} tidak masuk kelompok mana pun
        dari berkas ini.
      </p>
      <SkippedRows skipped={preview.skipped} first={preview.firstSkipped} />
    </>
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
  stage,
  round,
  version,
  status,
}: {
  /** The Tahapan: 1 for Penanaman to 4 for Pematangan. */
  stage: number;
  /** 0 for the penetapan, and from 1 for a regrouping. */
  round: number;
  /** The version of the draft shown, or 0 without one. */
  version: number;
  /** Null while there is no draft to replace. */
  status: AssignmentStatus | null;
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
    const form = changeForm({ stage, round, version });
    form.set("file", file);
    startReading(async () => {
      const preview = await previewGroupFileAction(form);
      if (!preview.ok) return refuse(preview.error);
      setError(null);
      setChecked({ file, preview: preview.value });
    });
  }

  function saveFile(file: File) {
    const question = askBeforeReplacing(status);
    if (question !== null && !window.confirm(question)) return;
    const form = changeForm({ stage, round, version });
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
          <Preview
            name={checked.file.name}
            stage={stage}
            round={round}
            preview={checked.preview}
          />
          {checked.preview.groups === 0 && (
            <p
              className={`${styles.fileResult} ${styles.fileWarn}`}
              role="alert"
            >
              {NO_GROUP_IN_FILE}
            </p>
          )}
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
