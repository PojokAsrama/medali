import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CleaningProofButtons } from "./cleaning-proof-buttons";

vi.mock("./cleaning-proof-actions", () => ({
  sendCleaningPhotoAction: vi.fn(),
}));

const SENDER = "00000000-0000-4000-8000-0000000000c1";

function buttons(hasBefore: boolean): string {
  return renderToStaticMarkup(
    <CleaningProofButtons
      dutyId="00000000-0000-4000-8000-0000000000d1"
      hasBefore={hasBefore}
      residents={[{ id: SENDER, name: "Penghuni Contoh" }]}
      senderId={SENDER}
    />,
  );
}

describe("CleaningProofButtons", () => {
  it("names the after photo Foto sesudah, not a selfie", () => {
    const html = buttons(true);
    expect(html).toContain("Foto sebelum");
    expect(html).toContain("Foto sesudah");
    expect(html.toLowerCase()).not.toContain("selfie");
  });

  it("asks for the photo before first while there is none", () => {
    expect(buttons(false)).toContain(
      "Kirim Foto sebelum dulu, lalu Foto sesudah.",
    );
  });
});
