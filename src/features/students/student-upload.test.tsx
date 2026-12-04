import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StudentUpload } from "./student-upload";

describe("the student file upload of Pengaturan Mahasiswa", () => {
  const html = renderToStaticMarkup(<StudentUpload cohortYears={[2026]} />);

  it("names the 1 MB limit and no limit on the number of rows", () => {
    expect(html).toContain("Satu berkas paling besar 1 MB.");
    expect(html).not.toContain("baris dan 1 MB");
  });
});
