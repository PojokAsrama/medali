import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BamProfilePreview } from "./bam-profile-preview";
import { DormLogos } from "./dorm-logos";

describe("the logos of Asrama", () => {
  it("name PKN STAN, UPK and BAM, then My Dorm last", () => {
    const html = renderToStaticMarkup(<DormLogos />);

    expect(html.match(/aria-label="[^"]*"/g)).toEqual([
      'aria-label="Logo Politeknik Keuangan Negara STAN"',
      'aria-label="Logo Unit Pembangunan Karakter"',
      'aria-label="Logo Badan Asrama Mahasiswa"',
      'aria-label="Logo My Dorm"',
    ]);
  });
});

describe("the preview of the BAM profile web", () => {
  it("opens it in a tab of its own that learns nothing of MEDALI, and frames nothing", () => {
    const html = renderToStaticMarkup(<BamProfilePreview />);

    expect(html).toContain(
      'href="https://profil-bam.vercel.app" target="_blank" rel="noopener noreferrer"',
    );
    expect(html).not.toContain("<iframe");
  });
});
