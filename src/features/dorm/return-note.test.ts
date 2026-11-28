import { describe, expect, it } from "vitest";
import {
  RETURN_NOTE_CHOICES,
  RETURN_NOTE_MAX_LENGTH,
  RETURN_NOTE_WORDS,
  returnNoteLine,
  returnNoteOf,
} from "./return-note";

describe("returnNoteOf", () => {
  it("offers the four choices in order, with their words", () => {
    expect(
      RETURN_NOTE_CHOICES.map((choice) => RETURN_NOTE_WORDS[choice]),
    ).toEqual([
      "Kembali tepat waktu",
      "Terlambat kembali",
      "Tidak jadi keluar",
      "Lainnya",
    ]);
  });

  it.each(["on_time", "late", "not_left"])(
    "keeps %s with no words",
    (choice) => {
      expect(returnNoteOf(choice, "")).toEqual({
        ok: true,
        value: { choice, text: "" },
      });
    },
  );

  it("asks for a choice when none was sent or it is unknown", () => {
    expect(returnNoteOf("", "")).toEqual({
      ok: false,
      error: "Pilih catatan.",
    });
    expect(returnNoteOf("toString", "")).toEqual({
      ok: false,
      error: "Pilih catatan.",
    });
  });

  it("drops words typed beside a choice that takes none", () => {
    expect(returnNoteOf("late", "sisa ketikan")).toEqual({
      ok: true,
      value: { choice: "late", text: "" },
    });
  });

  it("keeps the trimmed words of Lainnya", () => {
    expect(returnNoteOf("other", "  Dijemput orang tua  ")).toEqual({
      ok: true,
      value: { choice: "other", text: "Dijemput orang tua" },
    });
  });

  it("refuses Lainnya without words", () => {
    const refused = returnNoteOf("other", "   ");
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error).toContain("Lainnya");
  });

  it("holds 200 letters and refuses 201", () => {
    expect(returnNoteOf("other", "a".repeat(RETURN_NOTE_MAX_LENGTH)).ok).toBe(
      true,
    );
    const refused = returnNoteOf(
      "other",
      "a".repeat(RETURN_NOTE_MAX_LENGTH + 1),
    );
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error).toContain("200");
  });
});

describe("returnNoteLine", () => {
  it("is empty for a leave closed before notes", () => {
    expect(returnNoteLine(null, "")).toBeNull();
  });

  it("shows the choice, or the typed words for Lainnya", () => {
    expect(returnNoteLine("late", "")).toBe("Catatan: Terlambat kembali");
    expect(returnNoteLine("other", "Dijemput")).toBe("Catatan: Dijemput");
  });
});
