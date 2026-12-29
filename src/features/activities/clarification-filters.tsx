"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { STAGES } from "@/academic-periods/stages";
import shared from "@/ui/data-screen.module.css";
import { SEARCH_TEXT_MAX, searchText } from "@/ui/search-text";
import { SEARCH_DELAY_MS } from "@/ui/use-found";
import {
  CLARIFICATION_CHOICE_ORDER,
  CLARIFICATION_CHOICE_WORDS,
  CLARIFICATION_CHOICES,
  type ClarificationFilters,
  choiceNamed,
  clarificationListAddress,
} from "./clarification-list-address";
import { readLevel } from "./schedule-list-address";
import type { ScheduleChoice } from "./verification-choices";

/** What is chosen in the lists beside the search. */
type ChosenFilters = Omit<ClarificationFilters, "query">;

/** The search and the choices as they are drawn for one state. */
export function ClarificationFiltersView({
  typed,
  chosen,
  choices,
  onTyped,
  onChosen,
}: {
  typed: string;
  chosen: ChosenFilters;
  /** The activities offered for the chosen tahap. */
  choices: ScheduleChoice[];
  onTyped: (typed: string) => void;
  onChosen: (chosen: ChosenFilters) => void;
}) {
  return (
    <div className={shared.filters}>
      <input
        type="search"
        className={shared.input}
        placeholder="Cari nama atau NIM"
        aria-label="Cari nama atau NIM"
        value={typed}
        maxLength={SEARCH_TEXT_MAX}
        autoComplete="off"
        onChange={(event) => onTyped(event.target.value)}
      />
      <select
        className={shared.input}
        aria-label="Tahapan"
        value={chosen.stage ?? ""}
        onChange={(event) =>
          onChosen({
            ...chosen,
            stage: readLevel(event.target.value),
            scheduleId: null,
          })
        }
      >
        <option value="">Semua tahapan</option>
        {STAGES.map((name, place) => (
          <option key={name} value={place + 1}>
            {name}
          </option>
        ))}
      </select>
      <select
        className={shared.input}
        aria-label="Kegiatan"
        value={chosen.scheduleId ?? ""}
        onChange={(event) =>
          onChosen({ ...chosen, scheduleId: event.target.value || null })
        }
      >
        <option value="">Semua kegiatan</option>
        {choices.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.words}
          </option>
        ))}
      </select>
      <select
        className={shared.input}
        aria-label="Status"
        value={CLARIFICATION_CHOICES[chosen.status]}
        onChange={(event) =>
          onChosen({ ...chosen, status: choiceNamed(event.target.value) })
        }
      >
        {CLARIFICATION_CHOICE_ORDER.map((choice) => (
          <option key={choice} value={CLARIFICATION_CHOICES[choice]}>
            {CLARIFICATION_CHOICE_WORDS[choice]}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * "Cari nama atau NIM" and the choices above the clarification cards.
 * All are kept in the address of the page: a choice at once, and a typed
 * text after a pause in the typing, in place of the address before it, so
 * going back does not step through every letter.
 */
export function ClarificationFilterRow({
  filters,
  page,
  choices,
}: {
  filters: ClarificationFilters;
  /** The page of the cards the address asked for. */
  page: number;
  choices: ScheduleChoice[];
}) {
  const router = useRouter();
  const [typed, setTyped] = useState(filters.query);
  /**
   * What the address was last asked to hold from here. The next choice
   * adds to it, not to what the page shows, which may still be loading.
   */
  const [asked, setAsked] = useState(filters);
  const heldAddress = clarificationListAddress(filters, page);
  const [held, setHeld] = useState(heldAddress);

  // The address changed. When that was not asked here, as on going back,
  // the fields show what the address holds; the answer to an earlier text
  // must not replace a later one that is still being typed. The page counts
  // too: stepping to one gives up a choice that was still loading.
  if (held !== heldAddress) {
    setHeld(heldAddress);
    const heldFilters = clarificationListAddress(filters);
    if (heldFilters !== clarificationListAddress(asked)) {
      setAsked(filters);
      setTyped(filters.query);
    }
  }

  useEffect(() => {
    const query = searchText(typed) ?? "";
    if (query === asked.query) return;
    const timer = setTimeout(() => {
      const next = { ...asked, query };
      setAsked(next);
      router.replace(clarificationListAddress(next));
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [typed, asked, router]);

  return (
    <ClarificationFiltersView
      typed={typed}
      chosen={asked}
      choices={choices}
      onTyped={setTyped}
      onChosen={(chosen) => {
        const next = { ...chosen, query: searchText(typed) ?? "" };
        setAsked(next);
        router.push(clarificationListAddress(next));
      }}
    />
  );
}
