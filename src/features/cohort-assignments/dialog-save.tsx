"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import type { FormState } from "@/ui/form-message";
import { useChangeAnswer, useOneSave } from "./one-save";

type ChangeAction = (before: FormState, form: FormData) => Promise<FormState>;

interface DialogSave {
  /** What the last save answered. */
  state: FormState;
  isSaving: boolean;
  isOpen: boolean;
  /** Whether a save was sent since the box opened, so an older refusal is not shown. */
  isSent: boolean;
  dialog: RefObject<HTMLDialogElement | null>;
  open: () => void;
  /** What the box tells when it closes. */
  closed: () => void;
  send: (form: FormData) => void;
}

/**
 * A change to a draft made in a box over the page: a save closes the box
 * and is told beside the button, and a refusal stays in the box to be
 * corrected.
 */
export function useDialogSave(action: ChangeAction): DialogSave {
  const [state, sendChange] = useChangeAnswer(action);
  const { isSaving, save } = useOneSave();
  const [isOpen, setOpen] = useState(false);
  const [isSent, setSent] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (state.done !== null) dialog.current?.close();
  }, [state]);

  return {
    state,
    isSaving,
    isOpen,
    isSent,
    dialog,
    open() {
      setSent(false);
      setOpen(true);
    },
    closed() {
      setOpen(false);
    },
    send(form) {
      setSent(true);
      save(() => sendChange(form));
    },
  };
}
