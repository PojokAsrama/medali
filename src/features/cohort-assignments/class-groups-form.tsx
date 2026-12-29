"use client";

import { useState, useTransition } from "react";
import { stageName } from "@/academic-periods/stages";
import type { Parsed } from "@/parsed";
import shared from "@/ui/data-screen.module.css";
import styles from "@/ui/file-upload.module.css";
import { FormMessage } from "@/ui/form-message";
import { previewClassGroupsAction, saveClassGroupsAction } from "./actions";
import type { AssignmentStatus } from "./assignment-steps";
import { changeForm } from "./change-form";
import {
  askBeforeClasses,
  type ClassGroupPreview,
  type ClassPreview,
  type MarkedPreview,
} from "./class-groups";
import { batchLabel } from "./intake-summary";
import { useChangeAnswer, useOneSave } from "./one-save";

function shown(amount: number): string {
  return amount.toLocaleString("id-ID");
}

function GroupRow({ group }: { group: ClassGroupPreview }) {
  return (
    <tr>
      <td data-title="Kelompok">
        <b>{group.name}</b>
      </td>
      <td data-title="Program studi">{batchLabel(group)}</td>
      <td data-title="Anggota">{shown(group.members)}</td>
    </tr>
  );
}

/** The groups the classes would make, and how many students have no class. */
export function ClassGroupsPreview({
  stage,
  round,
  preview,
}: {
  stage: number;
  round: number;
  preview: ClassPreview;
}) {
  const placed =
    round > 0
      ? "anggota kelompok yang dirombak"
      : `mahasiswa tahap ${stageName(stage)} yang belum punya kelompok`;
  return (
    <>
      <p className={shared.detail}>
        {shown(preview.groups.length)} kelompok dengan {shown(preview.members)}{" "}
        anggota. {shown(preview.withoutClass)} {placed} tidak punya kelas
        akademik, jadi tidak masuk kelompok mana pun.
      </p>
      <div className={shared.tableWrap}>
        <table className={`${shared.table} ${shared.stacked}`}>
          <thead>
            <tr>
              <th>Kelompok</th>
              <th>Program studi</th>
              <th>Anggota</th>
            </tr>
          </thead>
          <tbody>
            {preview.groups.map((group) => (
              <GroupRow key={group.name} group={group} />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/**
 * "Mengikuti kelas akademik": "Lihat pembagian" shows the groups the
 * classes would make before anything is saved. "Simpan" has the server
 * read the classes again, and asks first when a draft would be replaced.
 */
export function ClassGroupsForm({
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
  const [state, sendChange] = useChangeAnswer(saveClassGroupsAction);
  const [answer, setAnswer] = useState<Parsed<MarkedPreview> | null>(null);
  const [reading, startReading] = useTransition();

  function look() {
    const form = changeForm({ stage, round, version });
    startReading(async () => {
      setAnswer(await previewClassGroupsAction(form));
    });
  }

  function saveClasses(mark: string) {
    const question = askBeforeClasses(status);
    if (question !== null && !window.confirm(question)) return;
    const form = changeForm({ stage, round, version }, { mark });
    save(async () => {
      await sendChange(form);
      setAnswer(null);
    });
  }

  return (
    <>
      <p className={styles.uploadNote}>
        Satu kelompok untuk setiap <b>Kelas akademik</b> pada data mahasiswa,
        dengan nama kelasnya. Mahasiswa dari program studi atau jalur berbeda
        tidak dicampur, walaupun nama kelasnya sama.
      </p>
      <div className={shared.actions}>
        <button
          type="button"
          className={shared.quiet}
          disabled={reading || isSaving}
          onClick={look}
        >
          {reading ? "Membaca kelas…" : "Lihat pembagian"}
        </button>
      </div>
      {answer && !answer.ok && (
        <p className={`${styles.fileResult} ${styles.fileWarn}`} role="alert">
          {answer.error}
        </p>
      )}
      {answer?.ok && (
        <>
          <ClassGroupsPreview
            stage={stage}
            round={round}
            preview={answer.value}
          />
          <div className={shared.actions}>
            <button
              type="button"
              className={shared.button}
              disabled={reading || isSaving}
              onClick={() => saveClasses(answer.value.mark)}
            >
              {isSaving ? "Menyimpan…" : "Simpan"}
            </button>
            <button
              type="button"
              className={shared.quiet}
              disabled={isSaving}
              onClick={() => setAnswer(null)}
            >
              Batal
            </button>
          </div>
        </>
      )}
      <FormMessage state={state} />
    </>
  );
}
