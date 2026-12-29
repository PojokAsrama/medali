import type { ShownKey } from "./draft-change-input";

/**
 * A change to the groups of a draft as the tab sends it: the Tahapan,
 * the round, the version of the draft that is shown, and what the change names.
 */
export function changeForm(
  shown: ShownKey,
  fields: Record<string, string> = {},
): FormData {
  const form = new FormData();
  form.set("stage", String(shown.stage));
  form.set("round", String(shown.round));
  form.set("version", String(shown.version));
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
}
