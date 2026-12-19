import { isRefusedForSize } from "@/files/sent-form-size";
import type { Parsed } from "@/parsed";
import type { FormState } from "@/ui/form-message";
import type { PosterFields, PosterInput } from "./poster-input";
import { SEND_FAILED } from "./poster-messages";
import {
  NO_PICTURE,
  PICTURE_FAULTS,
  PICTURE_FILE_NAME,
} from "./poster-picture";

/*
 * What the form of a poster does when it is sent, apart from how it is
 * drawn, so it can be checked without a browser. Nothing here may take
 * from the database code.
 */

/** A poster as the form sends it. */
export interface PosterDraft {
  id: string;
  /** The version the form was opened on; empty for a new poster. */
  version: string;
  fields: PosterFields;
  /** The picked picture made smaller, or null when none was picked. */
  picture: Blob | null;
}

/** What sending needs from the server and the browser. */
export interface SendEdges {
  /** Checks the fields before anything is sent. */
  check: (fields: PosterFields) => Parsed<PosterInput>;
  send: (form: FormData) => Promise<Parsed<string>>;
  /** Throws again what is no failure, as an answer that leads elsewhere. */
  rethrow: (error: unknown) => void;
}

export function posterFormData(draft: PosterDraft): FormData {
  const form = new FormData();
  form.set("id", draft.id);
  form.set("version", draft.version);
  for (const [name, value] of Object.entries(draft.fields)) {
    for (const one of [value].flat()) form.append(name, one);
  }
  if (draft.picture) form.set("picture", draft.picture, PICTURE_FILE_NAME);
  return form;
}

function refused(error: string): FormState {
  return { error, done: null };
}

/**
 * Sends a poster and gives what the form says back: what is wrong,
 * checked here first so nothing is sent then, what the server answered,
 * or that it did not arrive. A new poster must have a picture.
 */
export async function sendPoster(
  draft: PosterDraft,
  edges: SendEdges,
): Promise<FormState> {
  const checked = edges.check(draft.fields);
  if (!checked.ok) return refused(checked.error);
  const isNew = draft.version === "";
  if (isNew && draft.picture === null) return refused(NO_PICTURE);
  const form = posterFormData(draft);
  try {
    const sent = await edges.send(form);
    return sent.ok ? { error: null, done: sent.value } : refused(sent.error);
  } catch (error) {
    edges.rethrow(error);
    if (isRefusedForSize(error, form)) {
      return refused(PICTURE_FAULTS["too-large"]);
    }
    return refused(SEND_FAILED);
  }
}
