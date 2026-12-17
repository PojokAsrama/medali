import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhotoStamp } from "./photo-stamp";

describe("PhotoStamp", () => {
  it("shows the name over the time", () => {
    const stamp = renderToStaticMarkup(
      <PhotoStamp name="Mahasiswa Uji Stempel" time="13 Okt 2026, 12.00" />,
    );

    expect(stamp).toMatch(
      /^<figcaption class="[^"]+"><span>Mahasiswa Uji Stempel<\/span><span>13 Okt 2026, 12.00<\/span><\/figcaption>$/,
    );
  });

  it("adds the look of the frame it sits in", () => {
    const stamp = renderToStaticMarkup(
      <PhotoStamp name="Mahasiswa Uji" time="13 Okt 2026" className="bulat" />,
    );

    expect(stamp).toMatch(/<figcaption class="[^"]+ bulat">/);
  });
});
