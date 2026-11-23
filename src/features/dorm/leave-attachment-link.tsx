"use client";

import { useState } from "react";
import { ClarificationFileDialog } from "@/clarifications/clarification-file-dialog";
import type { ClarificationFile } from "@/clarifications/shown-file";
import shared from "@/ui/data-screen.module.css";
import { leaveAttachmentAddress } from "./leave-address";

/**
 * The picture of a request: its name, pressed to open it in a box over
 * the page with "Unduh". Whether the account may open it is checked by
 * the server when the picture is asked for.
 */
export function LeaveAttachmentLink({
  leaveId,
  attachment,
}: {
  leaveId: string;
  attachment: ClarificationFile;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={shared.link}
        onClick={() => setOpen(true)}
      >
        {attachment.name}
      </button>
      {isOpen && (
        <ClarificationFileDialog
          file={attachment}
          label="Lampiran data dukung"
          addressOf={(isShown) => leaveAttachmentAddress(leaveId, isShown)}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
