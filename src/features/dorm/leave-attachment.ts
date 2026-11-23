import { CLARIFICATION_FILE_MAX_BYTES } from "@/clarifications/clarification-file";
import type { FileRule } from "@/files/file-check";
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
