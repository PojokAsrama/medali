"use client";

import { createContext, type ReactNode, useState } from "react";
import { FormMessage, type FormState } from "@/ui/form-message";

export const NO_STATUS_MESSAGE: FormState = { error: null, done: null };

/**
 * Puts what a status change answered above the list. The row may leave
 * the list once the page is read again, as one filtered by another
 * status does, so the message is not kept in the row.
 */
export const SetDormStatusMessage = createContext<(message: FormState) => void>(
  () => undefined,
);

/** The last answer of a status change, above the list it was made in. */
export function DormStatusMessageArea({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<FormState>(NO_STATUS_MESSAGE);
  return (
    <SetDormStatusMessage value={setMessage}>
      <FormMessage state={message} />
      {children}
    </SetDormStatusMessage>
  );
}
