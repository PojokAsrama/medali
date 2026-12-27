"use client";

import {
  previewClearingFileAction,
  saveClearingFileAction,
} from "./clearing-actions";
import {
  CLEARING_FILE_COLUMNS,
  CLEARING_FILE_NOTE,
  CLEARING_TEMPLATE_FILE_NAME,
  clearingTemplateCsv,
} from "./clearing-file-columns";
import { ClearingPreviewView } from "./clearing-preview-view";
import { CsvUploadPanel } from "./csv-upload-panel";
import { FileColumnNotes } from "./file-column-notes";

const TEMPLATE = {
  fileName: CLEARING_TEMPLATE_FILE_NAME,
  csv: clearingTemplateCsv(),
};

/**
 * "Unggah advokasi diterima": the violations of BAM vercel whose appeal
 * BAM accepted, one a row, to clear them at once.
 */
export function ClearingUpload() {
  return (
    <CsvUploadPanel
      title="Unggah advokasi diterima"
      note={
        <FileColumnNotes
          row="Satu baris per pelanggaran yang advokasinya diterima BAM, dari berkas CSV BAM vercel."
          columns={CLEARING_FILE_COLUMNS}
          note={CLEARING_FILE_NOTE}
        />
      }
      template={TEMPLATE}
      previewFile={previewClearingFileAction}
      saveFile={saveClearingFileAction}
    >
      {(name, preview, buttons) => (
        <ClearingPreviewView name={name} preview={preview}>
          {buttons}
        </ClearingPreviewView>
      )}
    </CsvUploadPanel>
  );
}
