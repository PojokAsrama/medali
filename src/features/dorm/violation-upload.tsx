"use client";

import { CsvUploadPanel } from "./csv-upload-panel";
import { FileColumnNotes } from "./file-column-notes";
import {
  previewViolationFileAction,
  saveViolationFileAction,
} from "./violation-file-actions";
import {
  VIOLATION_FILE_COLUMNS,
  VIOLATION_FILE_NOTE,
  VIOLATION_TEMPLATE_FILE_NAME,
  violationTemplateCsv,
} from "./violation-file-columns";
import { ViolationFilePreviewView } from "./violation-file-preview-view";

const TEMPLATE = {
  fileName: VIOLATION_TEMPLATE_FILE_NAME,
  csv: violationTemplateCsv(),
};

/** "Unggah berkas pelanggaran": the violations of BAM vercel, one a row. */
export function ViolationUpload() {
  return (
    <CsvUploadPanel
      title="Unggah berkas pelanggaran"
      note={
        <FileColumnNotes
          row="Satu baris per pelanggaran, dari berkas CSV BAM vercel."
          columns={VIOLATION_FILE_COLUMNS}
          note={VIOLATION_FILE_NOTE}
        />
      }
      template={TEMPLATE}
      previewFile={previewViolationFileAction}
      saveFile={saveViolationFileAction}
    >
      {(name, preview, buttons) => (
        <ViolationFilePreviewView name={name} preview={preview}>
          {buttons}
        </ViolationFilePreviewView>
      )}
    </CsvUploadPanel>
  );
}
