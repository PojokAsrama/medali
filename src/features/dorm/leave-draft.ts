import { FILE_TOO_LARGE } from "@/clarifications/clarification-file";
import { shrunkName } from "@/clarifications/clarification-input";
import { isRefusedForSize } from "@/files/sent-form-size";
import type { Parsed } from "@/parsed";
import {
  ATTACHMENT_WRONG_KIND,
  pickedAttachmentFault,
} from "./leave-attachment";

/*
 * What "Ajukan izin" does with its picture before it is sent, apart from
 * how the form is drawn, so it can be checked without a browser. Read by
 * the form in the browser: nothing here may take from the database code.
 */

/** The field the picture of "Lampiran data dukung" is sent in. */
export const ATTACHMENT_FIELD = "attachment";

/** Makes a picture smaller, or gives null when the browser cannot read it as one. */
type Shrink = (file: Blob) => Promise<Blob | null>;

/** A browser sends an empty file when none was picked. */
function pickedOf(form: FormData): File | null {
  const picked = form.get(ATTACHMENT_FIELD);
  return picked instanceof File && picked.size > 0 ? picked : null;
}

/** A picture the browser fails on counts as one it cannot read. */
async function shrunk(file: File, shrink: Shrink): Promise<Blob | null> {
  try {
    return await shrink(file);
  } catch (error) {
    console.error("A picked picture was not made smaller.", error);
    return null;
  }
}

/**
 * The form to send, with its picture made smaller as a JPEG, or what is
 * wrong with the picture, said before anything is sent.
 */
export async function readyLeaveForm(
  form: FormData,
  shrink: Shrink,
): Promise<Parsed<FormData>> {
  const file = pickedOf(form);
  const fault = pickedAttachmentFault(file);
  if (fault !== null || file === null) {
    return { ok: false, error: fault ?? ATTACHMENT_WRONG_KIND };
  }
  const smaller = await shrunk(file, shrink);
  if (smaller === null) return { ok: false, error: ATTACHMENT_WRONG_KIND };
  const ready = new FormData();
  for (const [field, value] of form) {
    if (field !== ATTACHMENT_FIELD) ready.append(field, value);
  }
  ready.set(ATTACHMENT_FIELD, smaller, shrunkName(file.name));
  return { ok: true, value: ready };
}

/**
 * What the form says when its send failed for the size of what was sent;
 * null for any other failure.
 */
export function leaveSendFault(error: unknown, form: FormData): string | null {
  return isRefusedForSize(error, form) ? FILE_TOO_LARGE : null;
}
