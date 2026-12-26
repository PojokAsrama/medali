"use client";

import { CsvUploadPanel } from "./csv-upload-panel";
import { FileColumnNotes } from "./file-column-notes";
import {
  previewScheduleFileAction,
  saveScheduleFileAction,
} from "./schedule-file-actions";
import {
  SCHEDULE_FILE_COLUMNS,
  SCHEDULE_FILE_NOTE,
  SCHEDULE_TEMPLATE_FILE_NAME,
  scheduleTemplateCsv,
} from "./schedule-file-columns";
import { SchedulePreviewView } from "./schedule-preview-view";

const TEMPLATE = {
  fileName: SCHEDULE_TEMPLATE_FILE_NAME,
  csv: scheduleTemplateCsv(),
};

/** "Unggah jadwal": the repeating dorm activities of BAM vercel, one a row. */
export function ScheduleUpload() {
  return (
    <CsvUploadPanel
      title="Unggah jadwal"
      noun="kegiatan"
      note={
        <FileColumnNotes
          row="Satu baris per kegiatan berulang, dari berkas CSV BAM vercel."
          columns={SCHEDULE_FILE_COLUMNS}
          note={SCHEDULE_FILE_NOTE}
        />
      }
      template={TEMPLATE}
      previewFile={previewScheduleFileAction}
      saveFile={saveScheduleFileAction}
    >
      {(name, preview, buttons) => (
        <SchedulePreviewView name={name} preview={preview}>
          {buttons}
        </SchedulePreviewView>
      )}
    </CsvUploadPanel>
  );
}
