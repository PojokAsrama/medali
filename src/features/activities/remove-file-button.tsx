"use client";

import { unstable_rethrow } from "next/navigation";
import { useTransition } from "react";
import shared from "@/ui/data-screen.module.css";
import { answerOr } from "./card-decisions";

/**
 * A button on a card that removes its photo or attachment. It asks
 * first with `question`, and what the server answers goes to `onAnswer`;
 * one that did not arrive is `notSent`.
 */
export function RemoveFileButton<Answer>({
  words,
  question,
  send,
  notSent,
  onAnswer,
}: {
  words: string;
  question: string;
  send: () => Promise<Answer>;
  notSent: Answer;
  onAnswer: (answer: Answer) => void;
}) {
  const [busy, startRemoving] = useTransition();

  function remove() {
    if (!window.confirm(question)) return;
    startRemoving(async () => {
      onAnswer(await answerOr(send, unstable_rethrow, notSent));
    });
  }

  return (
    <button
      type="button"
      className={shared.danger}
      onClick={remove}
      disabled={busy}
    >
      {words}
    </button>
  );
}
