import { describe, expect, it } from "vitest";
import { FILL_WHATSAPP, WHATSAPP_NOT_VALID } from "./schedule-words";
import { checkWhatsappNumber, whatsappChat } from "./whatsapp-number";

describe("checkWhatsappNumber", () => {
  it.each([
    ["081234567890", "6281234567890"],
    ["+6281234567890", "6281234567890"],
    ["6281234567890", "6281234567890"],
    ["  0812-3456-7890 ", "6281234567890"],
    ["+62 812 3456 7890", "6281234567890"],
    ["+62 0812-3456-7890", "6281234567890"],
    ["6208123456789", "628123456789"],
  ])("keeps %s as %s", (sent, kept) => {
    expect(checkWhatsappNumber(sent)).toEqual({ ok: true, value: kept });
  });

  it.each(["", "   ", undefined, null, 812])(
    "asks for a number when none is sent: %s",
    (sent) => {
      expect(checkWhatsappNumber(sent)).toEqual({
        ok: false,
        error: FILL_WHATSAPP,
      });
    },
  );

  it.each([
    "0812345678ab",
    "nomor saya",
    "81234567890",
    "+6181234567890",
    "62+81234567890",
    "0812.3456.7890",
    "08123456",
    "08123456789012345",
  ])("refuses %s", (sent) => {
    expect(checkWhatsappNumber(sent)).toEqual({
      ok: false,
      error: WHATSAPP_NOT_VALID,
    });
  });

  it.each([
    ["081234567", true],
    ["628123456", false],
    ["6281234567", true],
    ["628123456789012", true],
    ["6281234567890123", false],
  ])("takes from 10 to 15 digits once it starts with 62: %s", (sent, kept) => {
    expect(checkWhatsappNumber(sent).ok).toBe(kept);
  });
});

describe("whatsappChat", () => {
  it("opens an empty chat with the number", () => {
    expect(whatsappChat("6281234567890")).toBe("https://wa.me/6281234567890");
  });
});
