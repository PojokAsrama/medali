import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GroupFileUpload } from "./group-file-upload";
import { OneSaveAtATime } from "./one-save";

describe("the groups file upload of 2. Bentuk kelompok", () => {
  const html = renderToStaticMarkup(
    <OneSaveAtATime>
      <GroupFileUpload stage={1} round={0} version={0} status={null} />
    </OneSaveAtATime>,
  );

  it("names the 1 MB limit and no limit on the number of rows", () => {
    expect(html).toContain("Satu berkas paling besar 1 MB.");
    expect(html).not.toContain("baris dan 1 MB");
  });

  it("says a group holds one program studi and one jalur, of any angkatan", () => {
    expect(html).toContain(
      "satu program studi dan satu jalur, dari angkatan mana pun",
    );
  });
});
