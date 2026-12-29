"use client";

import type { KeyboardEvent } from "react";
import shared from "@/ui/data-screen.module.css";
import {
  CHOSEN_PUNISHMENTS,
  OTHER_PUNISHMENT_MAX_LENGTH,
} from "./violation-ids";
import { PUNISHMENT_WORDS } from "./violation-words";
import styles from "./violations.module.css";

/**
 * A field that only fills in a part of the form sits inside it, where
 * Enter would send the whole list.
 */
export function keepFormOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Enter") event.preventDefault();
}

/** "Jenis hukuman", with what it is when Hukuman lainnya is chosen. */
export function PunishmentFields({
  punishment,
  onPunishment,
  otherPunishment,
  onOtherPunishment,
}: {
  punishment: string;
  onPunishment: (punishment: string) => void;
  otherPunishment: string;
  onOtherPunishment: (words: string) => void;
}) {
  return (
    <>
      <label className={`${shared.field} ${styles.field}`}>
        Jenis hukuman
        <select
          className={shared.input}
          value={punishment}
          onChange={(event) => onPunishment(event.target.value)}
        >
          {CHOSEN_PUNISHMENTS.map((each) => (
            <option key={each} value={each}>
              {PUNISHMENT_WORDS[each]}
            </option>
          ))}
        </select>
      </label>
      {punishment === "other" && (
        <label className={`${shared.field} ${styles.field}`}>
          Hukuman lainnya
          <input
            className={shared.input}
            placeholder="Sebutkan hukumannya"
            maxLength={OTHER_PUNISHMENT_MAX_LENGTH}
            value={otherPunishment}
            onChange={(event) => onOtherPunishment(event.target.value)}
            onKeyDown={keepFormOnEnter}
          />
        </label>
      )}
    </>
  );
}
