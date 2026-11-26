// Sample NIMs of this file: 9900002800 to 9900002899.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FilePreview } from "./file-preview";
import { FilePreviewView } from "./file-preview-view";

function preview(changed: Partial<FilePreview>): FilePreview {
  return {
    ready: 0,
    firstRows: [],
    updated: 0,
    firstUpdated: [],
    unchanged: 0,
    broken: 0,
    registered: 0,
    firstSkipped: [],
    repeated: 0,
    ...changed,
  };
}

function shown(of: FilePreview): string {
  return renderToStaticMarkup(
    <FilePreviewView name="uji.csv" preview={of}>
      <button type="button">Simpan</button>
    </FilePreviewView>,
  );
}

describe("FilePreviewView", () => {
  it("counts the rows to update and those already the same, and lists what each update changes", () => {
    const html = shown(
      preview({
        ready: 1,
        updated: 2,
        firstUpdated: [
          {
            row: 3,
            nim: "9900002801",
            name: "Terdaftar Uji",
            changes: "Kelas: 1-01; Email: terdaftar.uji@kampus.example",
          },
        ],
        unchanged: 1,
        firstSkipped: [
          { row: 4, nim: "9900002802", reason: "Datanya sudah sama." },
        ],
      }),
    );

    expect(html).toContain(
      "1 baris siap disimpan, 2 baris akan diperbarui, 1 baris dilewati karena datanya sudah sama.",
    );
    expect(html).toContain("Akan diperbarui:");
    expect(html).toContain("<td>Terdaftar Uji</td>");
    expect(html).toContain(
      "<td>Kelas: 1-01; Email: terdaftar.uji@kampus.example</td>",
    );
    expect(html).toContain("dan 1 baris lainnya.");
    expect(html).toContain("Datanya sudah sama.");
  });

  it("offers to save a file whose rows only update registered students", () => {
    expect(shown(preview({ updated: 1 }))).toContain("Simpan");
    expect(shown(preview({ unchanged: 1 }))).not.toContain("Simpan");
  });
});
