import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GroupFileUpload } from "./group-file-upload";
import { OneSaveAtATime } from "./one-save";

describe("the groups file upload of 2. Bentuk kelompok", () => {
  const html = renderToStaticMarkup(
    <OneSaveAtATime>
      <GroupFileUpload cohortYear={2047} version={0} status={null} />
    </OneSaveAtATime>,
  );

  it("names the 1 MB limit and no limit on the number of rows", () => {
    expect(html).toContain("Satu berkas paling besar 1 MB.");
    expect(html).not.toContain("baris dan 1 MB");
  });
});
