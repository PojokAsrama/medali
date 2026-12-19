"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { addPosterAction } from "./poster-actions";
import type { AudienceChoices } from "./poster-audience";
import { PosterForm } from "./poster-form";
import type { PosterFields } from "./poster-input";
import { parseNewPoster } from "./poster-input";

/**
 * "Tambah poster". After a poster is saved the form starts again, empty
 * and with a new key, and says the last one was saved. `newPosterId` is
 * the key of the first poster, and `today` the day on campus.
 */
export function NewPosterPanel({
  newPosterId,
  today,
  choices,
}: {
  newPosterId: string;
  today: string;
  choices: AudienceChoices;
}) {
  const [posterId, setPosterId] = useState(newPosterId);
  // "Poster disimpan." of the last poster, until the next one has an answer.
  const [saved, setSaved] = useState<string | null>(null);
  const start: PosterFields = {
    title: "",
    category: "character_campaign",
    description: "",
    startsOn: today,
    endsOn: "",
    audience: "all",
    cohortYears: [],
    studyProgramIds: [],
  };

  function follow({ done }: FormState) {
    setSaved(done);
    if (done !== null) setPosterId(crypto.randomUUID());
  }

  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Tambah poster</h2>
      <PosterForm
        key={posterId}
        posterId={posterId}
        version=""
        start={start}
        choices={choices}
        pictureLabel="Gambar poster (JPG, PNG, atau WebP, maks. 8 MB)"
        check={(fields) => parseNewPoster(fields, today)}
        send={addPosterAction}
        onAnswer={follow}
      />
      <FormMessage state={{ error: null, done: saved }} />
    </section>
  );
}
