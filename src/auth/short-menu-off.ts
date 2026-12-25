import { vi } from "vitest";

// Every check runs with the short menu off, so the whole suite keeps
// proving that turning it off brings everything back as before. The
// checks of the short menu itself turn it on by hand.
vi.mock("@/auth/roles", async (original) => ({
  ...(await original<typeof import("@/auth/roles")>()),
  SHORT_MENU_ON: false,
}));
