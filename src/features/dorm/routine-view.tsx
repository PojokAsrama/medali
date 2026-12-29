"use client";

import { type ReactNode, useState } from "react";
import shared from "@/ui/data-screen.module.css";
import type { ActivityRow } from "./activity-row";
import { RoutinePanel } from "./routine-panel";
import { ScheduleUpload } from "./schedule-upload";
import type { ScheduleUploads } from "./schedule-uploads";
import { ScheduleUploadsPanel } from "./schedule-uploads-panel";

/**
 * Kegiatan rutin, and for an account that may upload a schedule file
 * "Unggah jadwal" above the list and "Riwayat unggahan jadwal" under it.
 */
export function RoutineView({
  routines,
  actionsOf,
  uploads,
  uploadsAddress,
}: {
  routines: ActivityRow[];
  actionsOf: ((activity: ActivityRow) => ReactNode) | null;
  /** The files saved before, or null for an account that may not upload. */
  uploads: ScheduleUploads | null;
  /** The address of a page of the files saved before. */
  uploadsAddress: (page: number) => string;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      {isOpen && uploads && (
        <section className={shared.panel}>
          <ScheduleUpload />
          <div className={shared.actions}>
            <button
              type="button"
              className={shared.quiet}
              onClick={() => setOpen(false)}
            >
              Tutup
            </button>
          </div>
        </section>
      )}
      <RoutinePanel routines={routines} actionsOf={actionsOf}>
        {uploads && !isOpen && (
          <button
            type="button"
            className={shared.quiet}
            onClick={() => setOpen(true)}
          >
            Unggah jadwal
          </button>
        )}
      </RoutinePanel>
      {uploads && (
        <ScheduleUploadsPanel uploads={uploads} addressOf={uploadsAddress} />
      )}
    </>
  );
}
