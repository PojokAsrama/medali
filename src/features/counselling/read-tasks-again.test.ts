import { describe, expect, it, vi } from "vitest";
import { rememberShown, wasShown } from "./read-tasks-again";

vi.mock("next/navigation", () => ({ useRouter: vi.fn() }));

const FIRST = "2026-10-20T03:30:00.000Z";
const SECOND = "2026-10-20T03:31:00.000Z";

describe("coming back to Tugas Saya", () => {
  it("knows a reading shown before, also the one that came from reading again", () => {
    expect(wasShown(FIRST)).toBe(false);
    rememberShown(FIRST);
    expect(wasShown(FIRST)).toBe(true);
    rememberShown(SECOND);
    expect(wasShown(SECOND)).toBe(true);
  });
});
