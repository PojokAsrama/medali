"use client";

import { type FormEvent, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { DialogBox } from "@/ui/dialog-box";
import { FormMessage, type FormState } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import { changePosterAction, removePosterAction } from "./poster-actions";
import { type AudienceChoices, audienceKind } from "./poster-audience";
import { PosterForm } from "./poster-form";
import { type PosterFields, parsePoster } from "./poster-input";
import type { Poster } from "./read-posters";

const START: FormState = { error: null, done: null };

/** "Hapus", which asks first: a removed poster does not come back. */
function RemoveButton({ poster }: { poster: Poster }) {
  const [state, remove, pending] = useSaveState(removePosterAction, START);

  function askFirst(event: FormEvent<HTMLFormElement>) {
    const sure = window.confirm(
      `Hapus poster "${poster.title}"? Poster dan gambarnya dihapus permanen dan tidak lagi tampil untuk mahasiswa.`,
    );
    if (sure) sendForm(event, remove);
    else event.preventDefault();
  }

  return (
    <form onSubmit={askFirst} className={shared.inline}>
      <input type="hidden" name="id" value={poster.id} />
      <button
        type="submit"
        className={shared.danger}
        aria-label={`Hapus poster ${poster.title}`}
        disabled={pending}
      >
        Hapus
      </button>
      <FormMessage state={state} />
    </form>
  );
}

function fieldsOf(poster: Poster): PosterFields {
  const { title, category, startsOn, endsOn } = poster;
  const description = poster.description ?? "";
  return {
    title,
    category,
    description,
    startsOn,
    endsOn,
    audience: audienceKind(poster),
    cohortYears: poster.cohortYears.map(String),
    studyProgramIds: poster.studyProgramIds.map(String),
  };
}

/** "Ubah" and "Hapus" of one poster; the first opens its form in a box. */
export function PosterRowActions({
  poster,
  choices,
}: {
  poster: Poster;
  choices: AudienceChoices;
}) {
  const [isOpen, setOpen] = useState(false);
  // Shown in the row too: the box can be closed before the answer is there.
  const [answer, setAnswer] = useState(START);

  function open() {
    setAnswer(START);
    setOpen(true);
  }

  function close() {
    setAnswer(START);
    setOpen(false);
  }

  function follow(next: FormState) {
    setAnswer(next);
    if (next.done !== null) setOpen(false);
  }

  return (
    <>
      <div className={shared.rowActions}>
        <button
          type="button"
          className={shared.link}
          aria-label={`Ubah poster ${poster.title}`}
          onClick={open}
        >
          Ubah
        </button>
        <RemoveButton poster={poster} />
      </div>
      {!isOpen && <FormMessage state={answer} />}
      {isOpen && (
        <DialogBox label="Ubah poster" onClose={close}>
          <h2 className={shared.heading}>Ubah poster</h2>
          <PosterForm
            posterId={poster.id}
            version={poster.version}
            start={fieldsOf(poster)}
            choices={choices}
            pictureLabel="Ganti gambar (kosongkan bila tetap; maks. 8 MB)"
            check={parsePoster}
            send={changePosterAction}
            onAnswer={follow}
          />
        </DialogBox>
      )}
    </>
  );
}
