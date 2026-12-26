"use client";

import { CsvUploadPanel } from "./csv-upload-panel";
import { FileColumnNotes } from "./file-column-notes";
import {
  previewFollowUpFileAction,
  saveFollowUpFileAction,
} from "./follow-up-actions";
import {
  FOLLOW_UP_FILE_COLUMNS,
  FOLLOW_UP_FILE_NOTE,
  FOLLOW_UP_TEMPLATE_FILE_NAME,
  followUpTemplateCsv,
} from "./follow-up-file-columns";
import { FollowUpPreviewView } from "./follow-up-preview-view";

const TEMPLATE = {
  fileName: FOLLOW_UP_TEMPLATE_FILE_NAME,
  csv: followUpTemplateCsv(),
};

/**
 * "Unggah tindak lanjut mingguan": the violations of BAM vercel whose
 * Binsik or TKS was not carried out, one a row.
 */
export function FollowUpUpload() {
  return (
    <CsvUploadPanel
      title="Unggah tindak lanjut mingguan"
      note={
        <FileColumnNotes
          row="Satu baris per pelanggaran yang Binsik atau TKS-nya tidak dilaksanakan, dari berkas CSV BAM vercel."
          columns={FOLLOW_UP_FILE_COLUMNS}
          note={FOLLOW_UP_FILE_NOTE}
        />
      }
      template={TEMPLATE}
      previewFile={previewFollowUpFileAction}
      saveFile={saveFollowUpFileAction}
    >
      {(name, preview, buttons) => (
        <FollowUpPreviewView name={name} preview={preview}>
          {buttons}
        </FollowUpPreviewView>
      )}
    </CsvUploadPanel>
  );
}
