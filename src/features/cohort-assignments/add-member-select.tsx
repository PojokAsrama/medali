"use client";

import type { ChangeEvent } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { addMemberAction } from "./actions";
import type { MemberChoiceGroup } from "./add-member";
import { changeForm } from "./change-form";
import styles from "./cohort-assignments.module.css";
import type { DraftKey } from "./draft-change-input";
import { useChangeAnswer, useOneSave } from "./one-save";

/**
 * "Tambah anggota…": the students of the other groups of the draft, of
 * any program studi or jalur, by group. The one chosen moves to this
 * group at once.
 */
export function AddMemberSelect({
  shown,
  groupId,
  groupName,
  choices,
}: {
  /** The draft the choice is shown with. */
  shown: DraftKey;
  groupId: string;
  /** The name of the group, for a screen reader. */
  groupName: string;
  choices: MemberChoiceGroup[];
}) {
  const [state, sendChange] = useChangeAnswer(addMemberAction);
  const { isSaving, save } = useOneSave();

  function add(event: ChangeEvent<HTMLSelectElement>) {
    const studentId = event.target.value;
    if (studentId === "") return;
    save(() =>
      sendChange(changeForm(shown, { studentId, toGroupId: groupId })),
    );
  }

  if (choices.length === 0) return null;
  return (
    <div className={styles.addMember}>
      <select
        className={`${shared.input} ${styles.fit}`}
        value=""
        onChange={add}
        disabled={isSaving}
        aria-label={`Tambah anggota ${groupName}`}
      >
        <option value="">Tambah anggota…</option>
        {choices.map((choice) => (
          <optgroup key={choice.groupName} label={choice.groupName}>
            {choice.students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <FormMessage state={state} />
    </div>
  );
}
