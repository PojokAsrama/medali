"use client";

import { useCallback, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { SEARCH_TEXT_MAX } from "@/ui/search-text";
import { sendForm } from "@/ui/send-form";
import { useFound } from "@/ui/use-found";
import { useSaveState } from "@/ui/use-save-state";
import styles from "./activities.module.css";
import type { GuardPerson } from "./dorm-guards";

const START: FormState = { error: null, done: null };

type Save = (before: FormState, form: FormData) => Promise<FormState>;

function Pick({
  person,
  day,
  save,
}: {
  person: GuardPerson;
  day: string;
  save: Save;
}) {
  const [state, send, pending] = useSaveState(save, START);
  return (
    <form onSubmit={(event) => sendForm(event, send)}>
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="studentId" value={person.id} />
      <button
        type="submit"
        className={shared.quiet}
        disabled={pending}
        aria-label={`Tunjuk ${person.name}`}
      >
        Tunjuk
      </button>
      {(state.error !== null || state.done !== null) && (
        <FormMessage state={state} />
      )}
    </form>
  );
}

/**
 * The search for the Jaga of a date, with "Tunjuk" on each resident found.
 * `search` must be the same function at every draw.
 */
export function GuardPicker({
  day,
  search,
  save,
}: {
  day: string;
  search: (day: string, query: string) => Promise<GuardPerson[]>;
  save: Save;
}) {
  const [query, setQuery] = useState("");
  const searchDay = useCallback(
    (text: string) => search(day, text),
    [search, day],
  );
  const found = useFound(query, searchDay);
  return (
    <>
      <input
        type="search"
        className={shared.input}
        aria-label="Tunjuk Jaga asrama"
        placeholder="Tunjuk: ketik nama atau NIM"
        value={query}
        maxLength={SEARCH_TEXT_MAX}
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul className={styles.countList}>
        {found.map((person) => (
          <li key={person.id} className={styles.countRow}>
            <span className={styles.countWho}>
              <b>{person.name}</b>
              <span className={shared.detail}>{person.nim}</span>
            </span>
            <Pick person={person} day={day} save={save} />
          </li>
        ))}
      </ul>
    </>
  );
}
