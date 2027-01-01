import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { openingCookieName } from "@/notifications/opening-address";
import { phoneCookieName } from "@/notifications/phone-cookie";
import { readPhonesOf, turnOnPhone } from "@/notifications/phones";
import { currentStage } from "@/settings";
import { returnFromGoogle } from "./return-from-google";
import { startSession } from "./sessions";
import { addTestAccount } from "./test-records";

/** Stands in for Google, the browser's cookies and the app's database. */
const visit = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: null as Database | null,
  sessionToken: "",
}));

vi.mock("./finish-sign-in", () => ({
  finishSignIn: async () => ({
    result: "signed_in",
    sessionToken: visit.sessionToken,
  }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get(name: string) {
      const value = visit.cookies.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set(name: string, value: string) {
      if (value === "") visit.cookies.delete(name);
      else visit.cookies.set(name, value);
    },
  }),
}));

vi.mock("next/navigation", () => ({
  redirect(address: string) {
    throw new Error(`to ${address}`);
  },
}));

vi.mock("@/db/database", () => ({ database: () => visit.db }));

const inTestDatabase = withTestDatabase();
const NOW = new Date();
const OPENING = openingCookieName(currentStage());

/** Budi has notifications on; then an account signs in on that phone. */
async function signInOnPhoneOfBudi(db: Database, as: "budi" | "siti") {
  visit.db = db;
  const budi = await addTestAccount(db, { email: "budi@kampus.example" });
  const siti = await addTestAccount(db, { email: "siti@kampus.example" });
  const phone = { endpoint: "hp-uji", p256dh: "kunci", auth: "rahasia" };
  const tokens = { token: "token-hp", oldToken: undefined };
  await turnOnPhone(db, budi, phone, tokens, NOW);
  visit.cookies.set(phoneCookieName(currentStage()), "token-hp");
  visit.cookies.set(OPENING, "kegiatan");
  visit.sessionToken = await startSession(db, { budi, siti }[as], NOW);
  const request = new Request("https://medali.example/masuk/google/kembali");
  const gone = await returnFromGoogle(request).catch(
    (error: Error) => error.message,
  );
  return { gone, phones: await readPhonesOf(db, [budi]) };
}

beforeEach(() => visit.cookies.clear());

describe("signing in with Google on a phone with notifications on", () => {
  it("keeps them for the same person, and opens the pressed page once", async () => {
    await inTestDatabase(async (db) => {
      const { gone, phones } = await signInOnPhoneOfBudi(db, "budi");
      expect(gone).toBe("to /asrama/kegiatan");
      expect(phones).toHaveLength(1);
      expect(visit.cookies.has(OPENING)).toBe(false);
    });
  });

  it("stops them for another person, who gets their own first page", async () => {
    await inTestDatabase(async (db) => {
      const { gone, phones } = await signInOnPhoneOfBudi(db, "siti");
      expect(gone).toBe("to /");
      expect(phones).toEqual([]);
      expect(visit.cookies.has(OPENING)).toBe(false);
    });
  });
});
