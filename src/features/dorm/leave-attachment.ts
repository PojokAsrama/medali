import {
  CLARIFICATION_FILE_MAX_BYTES,
  FILE_TOO_LARGE,
} from "@/clarifications/clarification-file";
import {
  type PickedFile,
  shrunkName,
} from "@/clarifications/clarification-input";
import { type FileFault, type FileRule, shapeFault } from "@/files/file-check";
import { JPEG, PNG } from "@/files/file-kinds";

/*
 * The picture of "Lampiran data dukung" of a leave request. Read by the
 * form in the browser, so nothing here may take from the database code.
 */

/**
 * What the server takes as the picture of a request: a JPG or PNG, as
 * large as any other attachment may be.
 */
export const LEAVE_ATTACHMENT_RULE: FileRule = {
  kinds: [JPEG, PNG],
  maxBytes: CLARIFICATION_FILE_MAX_BYTES,
};

/** The part of the file storage that keeps the pictures of the requests. */
export const LEAVE_ATTACHMENT_FOLDER = "leave-attachments";

export const ATTACHMENT_MISSING =
  "Lampirkan gambar data dukung (JPG atau PNG).";
export const ATTACHMENT_WRONG_KIND =
  "Lampiran harus berupa gambar JPG atau PNG.";

/** What the screen says for each thing wrong with a sent picture. */
export const LEAVE_ATTACHMENT_FAULTS: Record<FileFault, string> = {
  "wrong-kind": ATTACHMENT_WRONG_KIND,
  empty: ATTACHMENT_MISSING,
  "too-large": FILE_TOO_LARGE,
  "wrong-content": ATTACHMENT_WRONG_KIND,
};

/**
 * What is wrong with the name or the size of a picked picture, in words,
 * or null. `file` is null when none was picked. It is checked by the name
 * it is sent under: a picture goes as a JPEG once it is made smaller.
 */
export function pickedAttachmentFault(file: PickedFile | null): string | null {
  if (file === null) return ATTACHMENT_MISSING;
  const fault = shapeFault(
    shrunkName(file.name),
    file.size,
    LEAVE_ATTACHMENT_RULE,
  );
  return fault === null ? null : LEAVE_ATTACHMENT_FAULTS[fault];
}
