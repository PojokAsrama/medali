import { describe, expect, it } from "vitest";
import {
  notesRemovedMessage,
  removeNotesQuestion,
} from "./dorm-health-removal-words";

describe("the words of Hapus on Asrama > Kesehatan", () => {
  it("asks first, naming the student", () => {
    expect(removeNotesQuestion("Ani Contoh")).toBe(
      "Hapus semua catatan kesehatan dan status Ani Contoh? Catatan tidak akan tampil lagi.",
    );
  });

  it("says whose notes were removed", () => {
    expect(notesRemovedMessage("Ani Contoh")).toBe(
      "Catatan kesehatan dan status Ani Contoh dihapus.",
    );
  });
});
