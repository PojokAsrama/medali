"use client";

import { use } from "react";
import shared from "@/ui/data-screen.module.css";
import { ChangeButton } from "./change-button";
import { removeDormHealthNotesAction } from "./dorm-health-actions";
import { removeNotesQuestion } from "./dorm-health-removal-words";
import { SetDormStatusMessage } from "./dorm-health-status-message";

/**
 * "Hapus" on a row of "Mahasiswa asrama yang sakit". It asks first,
 * naming the resident; what is done shows above the list, as the row
 * leaves it once the page is read again.
 */
export function RemoveDormHealthNotesButton({
  studentId,
  name,
}: {
  studentId: string;
  name: string;
}) {
  const setMessage = use(SetDormStatusMessage);
  return (
    <ChangeButton
      send={() => removeDormHealthNotesAction(studentId)}
      question={removeNotesQuestion(name)}
      look={shared.danger}
      onDone={(done) => setMessage({ error: null, done })}
    >
      Hapus
    </ChangeButton>
  );
}
