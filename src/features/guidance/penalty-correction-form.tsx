"use client";

import { useState } from "react";
import {
  CATEGORY_WORDS,
  LEVEL_WORDS,
} from "@/discipline-penalties/penalty-kinds";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import { correctPenaltyAction } from "./penalty-actions";
import type { CorrectablePenalty, CorrectionState } from "./penalty-correction";
import {
  DECISION_NUMBER_MAX_LENGTH,
  PENALTY_DESCRIPTION_MAX_LENGTH,
} from "./penalty-ids";
import { ruleOf } from "./penalty-rules";
import {
  keepFormOnEnter,
  type SocialWorkChoice,
  SocialWorkPart,
} from "./penalty-social-work";
import notes from "./violation-notes.module.css";

const START: CorrectionState = { error: null, done: null, current: null };

/** The kerja sosial of a kept penalty, as the form asks it. */
function choiceOf(penalty: CorrectablePenalty): SocialWorkChoice {
  return {
    forms: penalty.socialWorkForms,
    other: penalty.socialWorkOther,
    place: penalty.socialWorkPlace ?? "campus",
    start: penalty.socialWorkStartsOn ?? "",
  };
}

/**
 * The form of "Ubah": the student, Kategori and Jenjang shown but fixed,
 * and Tanggal pelanggaran, Nomor keputusan, Uraian and the kerja sosial
 * filled in from the penalty kept. Refused because someone changed the
 * penalty first, it takes the values kept now, so the person sees them.
 */
export function PenaltyCorrectionForm({
  penalty,
  onDone,
}: {
  penalty: CorrectablePenalty;
  /** Told what was done once the change is kept. */
  onDone: (message: string) => void;
}) {
  const [shown, setShown] = useState(penalty);
  const [day, setDay] = useState(penalty.day);
  const [decisionNumber, setDecisionNumber] = useState(penalty.decisionNumber);
  const [description, setDescription] = useState(penalty.description);
  const [work, setWork] = useState(() => choiceOf(penalty));

  function take(current: CorrectablePenalty) {
    setShown(current);
    setDay(current.day);
    setDecisionNumber(current.decisionNumber);
    setDescription(current.description);
    setWork(choiceOf(current));
  }

  async function correct(
    before: CorrectionState,
    form: FormData,
  ): Promise<CorrectionState> {
    const after = await correctPenaltyAction(before, form);
    if (after.current) take(after.current);
    if (after.done) onDone(after.done);
    return after;
  }

  const [state, save, pending] = useSaveState(correct, START);

  return (
    // noValidate: the server says what is wrong, in the app's own words.
    <form
      onSubmit={(event) => sendForm(event, save)}
      className={shared.form}
      noValidate
    >
      <input type="hidden" name="id" value={shown.id} />
      <input type="hidden" name="version" value={shown.version} />
      <input type="hidden" name="studentId" value={shown.studentId} />
      <input type="hidden" name="category" value={shown.category} />
      <input type="hidden" name="level" value={shown.level} />
      <p className={`${shared.field} ${notes.full}`}>
        Mahasiswa
        <b>{shown.name}</b>
      </p>
      <p className={shared.field}>
        Kategori
        <b>{CATEGORY_WORDS[shown.category]}</b>
      </p>
      <p className={shared.field}>
        Jenjang
        <b>Jenjang {LEVEL_WORDS[shown.level]}</b>
      </p>
      <label className={`${shared.field} ${notes.field}`}>
        Tanggal pelanggaran
        <input
          name="day"
          type="date"
          max={shown.recordedOn}
          className={shared.input}
          value={day}
          onChange={(event) => setDay(event.target.value)}
        />
      </label>
      <label className={`${shared.field} ${notes.field}`}>
        Nomor keputusan
        <input
          name="decisionNumber"
          className={shared.input}
          placeholder="Opsional"
          maxLength={DECISION_NUMBER_MAX_LENGTH}
          value={decisionNumber}
          onChange={(event) => setDecisionNumber(event.target.value)}
          onKeyDown={keepFormOnEnter}
        />
      </label>
      <label className={`${shared.field} ${notes.field} ${notes.full}`}>
        Uraian pelanggaran
        <textarea
          name="description"
          rows={3}
          className={shared.input}
          maxLength={PENALTY_DESCRIPTION_MAX_LENGTH}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <SocialWorkPart
        rule={ruleOf(shown.category, shown.level)}
        choice={work}
        day={day}
        hasAgency={shown.hasAgency}
        onChange={setWork}
      />
      <div className={notes.full}>
        <FormMessage state={state} />
      </div>
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          Simpan
        </button>
      </div>
    </form>
  );
}
