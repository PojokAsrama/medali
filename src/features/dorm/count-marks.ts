import type { CountMarks } from "./count-ids";

/*
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

/**
 * The participants who are absent, have a note or a reason, as a log
 * line keeps them: every other one was Hadir without a note.
 */
export function loggedMarks(marks: CountMarks): CountMarks {
  const logged: CountMarks = {};
  for (const [id, mark] of Object.entries(marks)) {
    const isPlain = !mark.isAbsent && mark.note === "" && !mark.reason;
    if (!isPlain) logged[id] = mark;
  }
  return logged;
}
