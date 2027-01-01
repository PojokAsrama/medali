"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import { dayWords } from "./activity-words";
import { setDayTeamAction } from "./kaping-actions";
import {
  groupWords,
  KAPING_TEAMS,
  type KapingTeam,
  patternTeam,
} from "./kaping-pattern";

const START: FormState = { error: null, done: null };

/** The team to choose, with the one the screen showed. */
function TeamChoice({
  day,
  team,
  pending,
}: {
  day: string;
  team: KapingTeam;
  pending: boolean;
}) {
  const [picked, setPicked] = useState<string>(team);
  return (
    <>
      <input type="hidden" name="seen" value={team} />
      <select
        name="team"
        className={shared.input}
        aria-label={`Tim ${dayWords(day)}`}
        value={picked}
        onChange={(event) => setPicked(event.currentTarget.value)}
      >
        {KAPING_TEAMS.map((each) => (
          <option key={each} value={each}>
            {groupWords(each)}
            {each === patternTeam(day) ? " (sesuai pola)" : ""}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className={shared.quiet}
        disabled={pending || picked === team}
      >
        Ganti tim
      </button>
    </>
  );
}

/** "Ganti tim" of one day. The team of the pattern puts the day back. */
export function KapingDayForm({
  day,
  team,
}: {
  day: string;
  team: KapingTeam;
}) {
  const [state, save, pending] = useSaveState(setDayTeamAction, START);
  return (
    <form
      className={shared.actions}
      onSubmit={(event) => sendForm(event, save)}
    >
      <input type="hidden" name="day" value={day} />
      {/* Made anew once the day has another team; the message stays. */}
      <TeamChoice key={team} day={day} team={team} pending={pending} />
      <FormMessage state={state} />
    </form>
  );
}
