import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  openingAddress,
  openingCookieName,
} from "@/notifications/opening-address";
import { currentStage } from "@/settings";
import { GET } from "./route";

/** Stands in for the signed-in account and for the browser's cookies. */
const visit = vi.hoisted(() => ({
  account: null as { id: string } | null,
  set: [] as { name: string; value: string }[],
}));

vi.mock("@/auth/current-account", () => ({
  currentAccount: async () => visit.account,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    set(name: string, value: string) {
      visit.set.push({ name, value });
    },
  }),
}));

vi.mock("next/navigation", () => ({
  redirect(address: string) {
    throw new Error(`to ${address}`);
  },
}));

function open(tujuan: string): Promise<never> {
  return GET(new Request("https://medali.example/"), {
    params: Promise.resolve({ tujuan }),
  });
}

beforeEach(() => {
  visit.account = null;
  visit.set.length = 0;
});

describe("a pressed notification", () => {
  it("opens its page for someone who is signed in", async () => {
    visit.account = { id: "akun-uji" };
    await expect(open("kegiatan")).rejects.toThrow("to /asrama/kegiatan");
    expect(visit.set).toEqual([]);
  });

  it("keeps its page while someone signs in first", async () => {
    await expect(open("kegiatan")).rejects.toThrow("to /masuk");
    expect(visit.set).toEqual([
      { name: openingCookieName(currentStage()), value: "kegiatan" },
    ]);
  });

  it("never leads to an address that is not on the list", async () => {
    await expect(open("https://contoh.example")).rejects.toThrow("to /masuk");
    expect(visit.set).toEqual([]);
    visit.account = { id: "akun-uji" };
    await expect(open("//contoh.example")).rejects.toThrow(/to \/$/);
    expect(openingAddress("constructor")).toBeNull();
  });
});
