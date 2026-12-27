import { vi } from "vitest";

// Every check runs with nothing paused, so the whole suite keeps proving
// that turning the pause off brings everything back. The checks of the
// pause itself turn it on by hand.
vi.mock("@/auth/roles", async (original) => ({
  ...(await original<typeof import("@/auth/roles")>()),
  ACTIONS_PAUSED: false,
}));
