import { describe, expect, it } from "vitest";
import { removalQuestion } from "./removal-words";

describe("removalQuestion", () => {
  it("warns only for the mentor of an old group whose lists are not complete", () => {
    const plain = removalQuestion("Budi Contoh", "Pengasuh", false);
    const warned = removalQuestion("Budi Contoh", "Pengasuh", true);

    expect(plain).toContain("Hapus akun Budi Contoh (Pengasuh)?");
    expect(plain).not.toContain("kelompok lama");
    expect(warned).toContain(plain);
    expect(warned).toContain("daftar hadirnya belum lengkap");
  });
});
