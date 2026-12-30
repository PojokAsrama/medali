import { describe, expect, it, vi } from "vitest";
import { isShownAgain } from "./read-tasks-again";

vi.mock("next/navigation", () => ({ useRouter: vi.fn() }));

describe("coming back to Tugas Saya", () => {
  it("asks for a new reading only when the same one is shown again", () => {
    expect(isShownAgain("2026-10-20T03:30:00.000Z")).toBe(false);
    expect(isShownAgain("2026-10-20T03:30:00.000Z")).toBe(true);
    expect(isShownAgain("2026-10-20T03:31:00.000Z")).toBe(false);
  });
});
