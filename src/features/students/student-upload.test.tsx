import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StudentUpload } from "./student-upload";

describe("the student file upload of Pengaturan Mahasiswa", () => {
  const html = renderToStaticMarkup(<StudentUpload cohortYears={[2026]} />);

  it("says how Semester and Tahapan are written", () => {
    expect(html).toContain(
      "Semester: 1 sampai 8. Tahapan: Penanaman, Penumbuhan, Pengembangan, atau Pematangan.",
    );
  });

  it("names the 1 MB limit and no limit on the number of rows", () => {
    expect(html).toContain("Satu berkas paling besar 1 MB.");
    expect(html).not.toContain("baris dan 1 MB");
  });
});
