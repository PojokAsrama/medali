import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { SCHEDULED_KINDS } from "./scheduled-kinds";

interface Shown {
  title: string;
  options: { body: string; data: { path: string } };
}

/** Runs what a phone runs, with stand-ins for the parts of the phone. */
function phone() {
  const heard = new Map<string, (event: unknown) => void>();
  const shown: Shown[] = [];
  const opened: string[] = [];
  const self = {
    addEventListener: (name: string, hear: (event: unknown) => void) =>
      heard.set(name, hear),
    registration: {
      showNotification: (title: string, options: Shown["options"]) =>
        shown.push({ title, options }),
    },
    clients: { openWindow: (path: string) => opened.push(path) },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self });
  const waitUntil = () => {};
  return {
    heard,
    shown,
    opened,
    push: (data: unknown) => heard.get("push")?.({ data, waitUntil }),
    press: (path: unknown) =>
      heard.get("notificationclick")?.({
        notification: { close: () => {}, data: { path } },
        waitUntil,
      }),
  };
}

describe("what the phone does with a message", () => {
  it("shows it, and opens its page when it is pressed", () => {
    const { push, press, shown, opened } = phone();
    const message = { title: "Uji", body: "Isi uji", path: "/buka/kegiatan" };
    push({ json: () => message });
    expect(shown[0]).toMatchObject({
      title: "Uji",
      options: { body: "Isi uji", data: { path: "/buka/kegiatan" } },
    });
    press("/buka/kegiatan");
    expect(opened).toEqual(["/buka/kegiatan"]);
  });

  it("always shows something, or an iPhone takes the permission back", () => {
    const { push, shown } = phone();
    push(null);
    expect(shown[0]?.title).toBe("MEDALI");
  });

  it("opens nothing but a page of a notification", () => {
    const { press, opened } = phone();
    press("https://contoh.example/buka/kegiatan");
    press(undefined);
    expect(opened).toEqual(["/", "/"]);
  });

  it("listens to nothing else, so it keeps no page", () => {
    expect([...phone().heard.keys()].sort()).toEqual([
      "notificationclick",
      "push",
    ]);
  });

  it("has a kind to show at the hours of the day", () => {
    expect(SCHEDULED_KINDS.map((each) => each.kind)).toEqual([
      "tomorrow_activities",
    ]);
  });
});
