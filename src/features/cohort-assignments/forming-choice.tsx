"use client";

import { type ComponentProps, useState } from "react";
import { ModeSwitch } from "@/ui/mode-switch";
import { ClassGroupsForm } from "./class-groups-form";
import { GroupFileUpload } from "./group-file-upload";

const MODES = [
  ["upload", "Unggah berkas"],
  ["class", "Mengikuti kelas akademik"],
] as const;

type Mode = (typeof MODES)[number][0];

/** The two ways to form the groups: from a file, or one of each class. */
export function FormingChoice(shown: ComponentProps<typeof GroupFileUpload>) {
  const [mode, setMode] = useState<Mode>("upload");
  return (
    <>
      <ModeSwitch
        legend="Cara membentuk kelompok"
        modes={MODES}
        mode={mode}
        onChoose={setMode}
      />
      {mode === "class" ? (
        <ClassGroupsForm {...shown} />
      ) : (
        <GroupFileUpload {...shown} />
      )}
    </>
  );
}
