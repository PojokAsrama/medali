"use client";

import type { KeyboardEvent } from "react";
import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import styles from "./discipline-penalties.module.css";
import {
  OTHER_SOCIAL_WORK_MAX_LENGTH,
  SOCIAL_WORK_FORMS,
  SOCIAL_WORK_PLACES,
  type SocialWorkForm,
  type SocialWorkPlace,
} from "./penalty-ids";
import { type PenaltyRule, socialWorkEnd } from "./penalty-rules";
import {
  SOCIAL_WORK_FORM_WORDS,
  SOCIAL_WORK_PLACE_WORDS,
} from "./penalty-words";
import notes from "./violation-notes.module.css";

/*
 * The kerja sosial part of a penalty form, shared by "Catat pelanggaran"
 * and "Ubah".
 */

export const AGENCY_ONLY = " (khusus mahasiswa dengan instansi asal)";

/**
 * A text box sits inside a form, where Enter would send the whole
 * penalty while the person only means to finish typing.
 */
export function keepFormOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Enter") event.preventDefault();
}

/** What the kerja sosial part asks, as the person fills it. */
export interface SocialWorkChoice {
  forms: SocialWorkForm[];
  other: string;
  place: SocialWorkPlace;
  start: string;
}

/**
 * The kerja sosial part of a Jenjang that carries it: Bentuk, with a text
 * for "lainnya", Lokasi, Mulai, and the day it ends. The Instansi asal is
 * offered only for a student who has one.
 */
export function SocialWorkPart({
  rule,
  choice,
  day,
  hasAgency,
  onChange,
}: {
  rule: PenaltyRule;
  choice: SocialWorkChoice;
  day: string;
  hasAgency: boolean;
  onChange: (choice: SocialWorkChoice) => void;
}) {
  const length = rule.socialWork;
  if (length === null) return null;
  function toggle(form: SocialWorkForm) {
    const forms = choice.forms.includes(form)
      ? choice.forms.filter((each) => each !== form)
      : [...choice.forms, form];
    onChange({ ...choice, forms });
  }
  return (
    <>
      <fieldset className={`${styles.choices} ${notes.full}`}>
        <legend className={shared.label}>Bentuk kerja sosial</legend>
        {SOCIAL_WORK_FORMS.map((form) => (
          <label key={form} className={styles.choice}>
            <input
              type="checkbox"
              name="socialWorkForms"
              value={form}
              checked={choice.forms.includes(form)}
              onChange={() => toggle(form)}
            />
            {SOCIAL_WORK_FORM_WORDS[form]}
          </label>
        ))}
      </fieldset>
      {choice.forms.includes("other") && (
        <label className={`${shared.field} ${notes.field} ${notes.full}`}>
          Bentuk kerja sosial lainnya
          <input
            name="socialWorkOther"
            className={shared.input}
            placeholder="Sebutkan bentuk kerja sosial lainnya"
            maxLength={OTHER_SOCIAL_WORK_MAX_LENGTH}
            value={choice.other}
            onChange={(event) =>
              onChange({ ...choice, other: event.target.value })
            }
            onKeyDown={keepFormOnEnter}
          />
        </label>
      )}
      <label className={`${shared.field} ${notes.field} ${notes.full}`}>
        Lokasi kerja sosial
        <select
          name="socialWorkPlace"
          className={shared.input}
          value={choice.place}
          onChange={(event) => {
            const place = SOCIAL_WORK_PLACES.find(
              (each) => each === event.target.value,
            );
            if (place) onChange({ ...choice, place });
          }}
        >
          {SOCIAL_WORK_PLACES.map((place) => {
            const closed = place === "home_agency" && !hasAgency;
            return (
              <option key={place} value={place} disabled={closed}>
                {SOCIAL_WORK_PLACE_WORDS[place]}
                {closed ? AGENCY_ONLY : ""}
              </option>
            );
          })}
        </select>
      </label>
      <label className={`${shared.field} ${notes.field}`}>
        Mulai kerja sosial
        <input
          name="socialWorkStart"
          type="date"
          min={day}
          className={shared.input}
          value={choice.start}
          onChange={(event) =>
            onChange({ ...choice, start: event.target.value })
          }
        />
      </label>
      <p className={`${shared.detail} ${notes.full}`}>
        {choice.start === ""
          ? "Isi tanggal mulai untuk melihat kapan kerja sosial selesai."
          : `Selesai pada ${shownDay(socialWorkEnd(choice.start, length))}.`}
      </p>
    </>
  );
}
