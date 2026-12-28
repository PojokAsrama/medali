"use client";

import { type ReactNode, useState } from "react";
import { ModeSwitch } from "@/ui/mode-switch";
import { FollowUpUpload } from "./follow-up-upload";
import { ViolationUpload } from "./violation-upload";

const MODES = [
  ["form", "Formulir"],
  ["upload", "Unggah berkas"],
] as const;

type Mode = (typeof MODES)[number][0];

/**
 * "Input dan publikasi pelanggaran" for BAM - KI and BAM - Kabid Sisfo:
 * the form, or the files of BAM vercel: many violations at once, and the
 * weekly one of follow-ups that were not carried out.
 */
export function ViolationInputPanel({ form }: { form: ReactNode }) {
  const [mode, setMode] = useState<Mode>("form");
  return (
    <>
      <ModeSwitch
        legend="Cara input"
        modes={MODES}
        mode={mode}
        onChoose={setMode}
      />
      {mode === "upload" ? (
        <>
          <ViolationUpload />
          <FollowUpUpload />
        </>
      ) : (
        form
      )}
    </>
  );
}
