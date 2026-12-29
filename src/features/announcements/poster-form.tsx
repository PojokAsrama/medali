"use client";

import { unstable_rethrow } from "next/navigation";
import { type FormEvent, useRef, useState, useTransition } from "react";
import type { Parsed } from "@/parsed";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import styles from "./announcements.module.css";
import { AudienceFields } from "./audience-fields";
import type { AudienceChoices } from "./poster-audience";
import {
  CATEGORY_TITLES,
  DESCRIPTION_MAX_LENGTH,
  POSTER_CATEGORIES,
  TITLE_MAX_LENGTH,
} from "./poster-ids";
import type { PosterFields, PosterInput } from "./poster-input";
import { CHOOSER_KINDS } from "./poster-picture";
import { sendPoster } from "./poster-send";
import { usePickedPicture } from "./use-picked-picture";

const START: FormState = { error: null, done: null };

/**
 * The fields of a poster, new or being changed. What is filled in stays
 * when something is wrong. While it is sent nothing can be pressed, so a
 * second press sends nothing more.
 */
export function PosterForm({
  posterId,
  version,
  start,
  choices,
  pictureLabel,
  check,
  send,
  onAnswer,
}: {
  posterId: string;
  /** The version the form was opened on; empty for a new poster. */
  version: string;
  start: PosterFields;
  choices: AudienceChoices;
  pictureLabel: string;
  check: (fields: PosterFields) => Parsed<PosterInput>;
  send: (form: FormData) => Promise<Parsed<string>>;
  /** Told what the form says each time, so the screen around it can follow. */
  onAnswer: (answer: FormState) => void;
}) {
  const [fields, setFields] = useState(start);
  const [answer, setAnswer] = useState(START);
  const [sending, startSending] = useTransition();
  // Set at the press itself: `sending` is known only once the form is
  // drawn again, and a second press can come before that.
  const isOnItsWay = useRef(false);
  const { picture, reading, pick } = usePickedPicture((error) =>
    say({ error, done: null }),
  );

  function say(next: FormState) {
    setAnswer(next);
    onAnswer(next);
  }

  function change(changed: Partial<PosterFields>) {
    setFields((before) => ({ ...before, ...changed }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isOnItsWay.current || reading) return;
    isOnItsWay.current = true;
    startSending(async () => {
      try {
        const sent = await sendPoster(
          { id: posterId, version, fields, picture: picture?.blob ?? null },
          { check, send, rethrow: unstable_rethrow },
        );
        say(sent);
      } finally {
        isOnItsWay.current = false;
      }
    });
  }

  return (
    <form className={shared.form} onSubmit={submit} noValidate>
      <label className={`${shared.field} ${styles.full}`}>
        Judul
        <input
          type="text"
          className={shared.input}
          maxLength={TITLE_MAX_LENGTH}
          value={fields.title}
          onChange={(event) => change({ title: event.target.value })}
        />
      </label>
      <label className={shared.field}>
        Kategori
        <select
          className={shared.input}
          value={fields.category}
          onChange={(event) => change({ category: event.target.value })}
        >
          {POSTER_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_TITLES[category]}
            </option>
          ))}
        </select>
      </label>
      <label className={shared.field}>
        Tanggal mulai
        <input
          type="date"
          className={shared.input}
          value={fields.startsOn}
          onChange={(event) => change({ startsOn: event.target.value })}
        />
      </label>
      <label className={shared.field}>
        Tanggal selesai
        <input
          type="date"
          className={shared.input}
          min={fields.startsOn}
          value={fields.endsOn}
          onChange={(event) => change({ endsOn: event.target.value })}
        />
      </label>
      <AudienceFields fields={fields} choices={choices} onChange={change} />
      <label className={`${shared.field} ${styles.full}`}>
        Keterangan (opsional)
        <textarea
          className={shared.input}
          rows={3}
          maxLength={DESCRIPTION_MAX_LENGTH}
          value={fields.description}
          onChange={(event) => change({ description: event.target.value })}
        />
      </label>
      <label className={`${shared.field} ${styles.full}`}>
        {pictureLabel}
        <input
          type="file"
          className={shared.input}
          accept={CHOOSER_KINDS}
          disabled={reading || sending}
          onChange={pick}
        />
      </label>
      {picture !== null && (
        <div className={styles.full}>
          {/* biome-ignore lint/performance/noImgElement: the picture is still in the browser, where the image optimiser of the server cannot reach it. */}
          <img
            src={picture.preview}
            alt="Pratinjau poster"
            className={styles.preview}
          />
        </div>
      )}
      <div className={shared.actions}>
        <button
          type="submit"
          className={shared.button}
          disabled={reading || sending}
        >
          {sending ? "Menyimpan…" : "Simpan poster"}
        </button>
      </div>
      <FormMessage state={answer} />
    </form>
  );
}
