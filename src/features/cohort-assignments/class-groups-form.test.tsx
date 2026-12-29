import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ClassGroupsPreview } from "./class-groups-form";
import { FormingChoice } from "./forming-choice";
import { OneSaveAtATime } from "./one-save";

describe("2. Bentuk kelompok", () => {
  it("offers both ways, with the file chosen first", () => {
    const html = renderToStaticMarkup(
      <OneSaveAtATime>
        <FormingChoice stage={1} round={0} version={0} status={null} />
      </OneSaveAtATime>,
    );

    expect(html).toMatch(/aria-pressed="true"[^>]*>Unggah berkas</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Mengikuti kelas akademik</);
    expect(html).toContain("Unduh contoh berkas");
  });

  it("shows each group of a class with its members, and who has no class", () => {
    const html = renderToStaticMarkup(
      <ClassGroupsPreview
        stage={1}
        round={0}
        preview={{
          groups: [
            {
              name: "3-01",
              programName: "D3 Pajak",
              entryPath: "transfer",
              members: 28,
            },
          ],
          members: 28,
          withoutClass: 3,
        }}
      />,
    );

    expect(html).toContain("1 kelompok dengan 28 anggota.");
    expect(html).toContain("3 mahasiswa tahap Penanaman");
    expect(html).toContain("D3 Pajak (alih program)");
  });
});
