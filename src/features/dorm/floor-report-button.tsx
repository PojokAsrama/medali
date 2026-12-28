"use client";

import { useState, useTransition } from "react";
import type { Parsed } from "@/parsed";
import shared from "@/ui/data-screen.module.css";
import { DialogBox } from "@/ui/dialog-box";
import { FormMessage, type FormState } from "@/ui/form-message";

const NOT_MADE = "Laporan tidak dapat dibuat. Periksa koneksi, lalu coba lagi.";
const NOT_COPIED = "Tidak dapat menyalin. Pilih teksnya, lalu salin sendiri.";
const SILENT: FormState = { error: null, done: null };

/** The text of a report, to edit, copy or take to WhatsApp. */
function ReportText({ made }: { made: string }) {
  const [text, setText] = useState(made);
  const [state, setState] = useState(SILENT);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState({ error: null, done: "Laporan disalin." });
    } catch {
      setState({ error: NOT_COPIED, done: null });
    }
  }
  return (
    <>
      <label className={shared.field}>
        Teks laporan, dapat diubah
        <textarea
          className={shared.input}
          rows={16}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className={shared.actions}>
        <button type="button" className={shared.button} onClick={copy}>
          Salin
        </button>
        <a
          className={shared.quiet}
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Kirim ke WhatsApp
        </a>
      </div>
      <FormMessage state={state} />
    </>
  );
}

/**
 * A button that makes a report when pressed and shows its text in a box
 * over the screen.
 */
export function ReportButton({
  words,
  heading,
  disabled = false,
  make,
}: {
  words: string;
  /** The heading of the box. */
  heading: string;
  disabled?: boolean;
  make: () => Promise<Parsed<string>>;
}) {
  const [made, setMade] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function open() {
    startTransition(async () => {
      try {
        const result = await make();
        setError(result.ok ? null : result.error);
        setMade(result.ok ? result.value : null);
      } catch {
        setError(NOT_MADE);
      }
    });
  }
  return (
    <>
      <div className={shared.actions}>
        <button
          type="button"
          className={shared.quiet}
          disabled={disabled || pending}
          onClick={open}
        >
          {words}
        </button>
      </div>
      <FormMessage state={{ error, done: null }} />
      {made !== null && (
        <DialogBox label={heading} onClose={() => setMade(null)}>
          <h2 className={shared.heading}>{heading}</h2>
          <ReportText made={made} />
        </DialogBox>
      )}
    </>
  );
}
