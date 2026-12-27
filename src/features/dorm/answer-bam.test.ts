// Sample Tahun akademik of this file: 7992 to 7992.
// Sample NIMs of this file: 9990095100 to 9990095199.
import { describe, expect, it } from "vitest";
import * as route from "@/app/data/bam/route";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { type BamReading, bamAnswerer } from "./answer-bam";
import { askLeave } from "./ask-leave";
import type { BamState } from "./bam-state";
import { decideLeave } from "./decide-leave";
import { extendLeave } from "./extend-leave";
import { addTestResidents, sentOuting } from "./test-leave";
import { addTestActor } from "./test-records";
import { addApprovedLeave } from "./test-returns";

const inTestDatabase = withTestDatabase();

const KEY = "made-up-key-for-the-checks-0123456789";
const DAY = "7992-10-12";
const START = new Date("7992-10-11T03:00:00Z");
const NIM = "9990095101";

function noDatabase(): Database {
  throw new Error("The database was asked.");
}

/** The address as the checks read it, with a clock they move by hand. */
function addressOf(more: Partial<BamReading>) {
  const lines: string[] = [];
  const clock = { now: START };
  const answer = bamAnswerer({
    database: noDatabase,
    key: KEY,
    now: () => clock.now,
    log: (line) => lines.push(line),
    ...more,
  });
  const read = (headers: Record<string, string> = {}, query = "") =>
    answer(new Request(`https://medali.test/data/bam${query}`, { headers }));
  const readWithKey = (more: Record<string, string> = {}) =>
    read({ Authorization: `Bearer ${KEY}`, ...more });
  const wait = (seconds: number) => {
    clock.now = new Date(clock.now.getTime() + seconds * 1000);
  };
  return { read, readWithKey, wait, lines };
}

describe("a read without the right key", () => {
  it.each([
    ["no key", {}, ""],
    ["a wrong key", { Authorization: "Bearer wrong" }, ""],
    ["the key in the address", {}, `?key=${KEY}&kunci=${KEY}`],
  ])(
    "is refused with %s, and the database is not asked",
    async (_, headers, query) => {
      const answer = await addressOf({}).read(headers, query);

      expect(answer.status).toBe(401);
      expect(await answer.json()).toEqual({ galat: "Kunci tidak dikenali." });
    },
  );

  it("is refused while no key is set", async () => {
    const answer = await addressOf({ key: null }).readWithKey();

    expect(answer.status).toBe(401);
  });

  it("does not use up the reads of the one with the key", async () => {
    await inTestDatabase(async (db) => {
      const { read, readWithKey } = addressOf({ database: () => db });
      for (let time = 0; time < 30; time += 1) await read();

      expect((await readWithKey()).status).toBe(200);
    });
  });
});

describe("a read with the key", () => {
  it("shows leave from the read after it is approved, and says so when nothing changed", async () => {
    await inTestDatabase(async (db) => {
      const [ani] = await addTestResidents(db, 7992, "Prodi Uji Jawab BAM", [
        NIM,
      ]);
      if (!ani) throw new Error("The resident was not added.");
      const id = crypto.randomUUID();
      const store = memoryStore();
      const asked = await askLeave(db, store, ani, id, sentOuting(DAY), START);
      expect(asked.ok).toBe(true);
      const { readWithKey, wait } = addressOf({ database: () => db });

      const before = await readWithKey();
      const beforeTag = before.headers.get("etag") ?? "";
      expect(await before.text()).not.toContain(NIM);
      wait(60);
      const same = await readWithKey({ "If-None-Match": beforeTag });
      expect(same.status).toBe(304);
      expect(await same.text()).toBe("");
      const weak = await readWithKey({ "If-None-Match": `W/${beforeTag}` });
      expect(weak.status).toBe(304);

      const manager = await addTestActor(db, "Pengelola Uji Jawab BAM", [
        "dorm_manager",
      ]);
      const decided = await decideLeave(db, store, manager, id, "approve", "");
      expect(decided.ok).toBe(true);
      const after = await readWithKey({ "If-None-Match": beforeTag });

      expect(after.status).toBe(200);
      expect(after.headers.get("cache-control")).toBe("private, no-store");
      expect(await after.json()).toMatchObject({
        izin: expect.arrayContaining([
          expect.objectContaining({ id, nim: NIM, status: "disetujui" }),
        ]),
      });
    });
  });

  it("is refused after 10 reads, until the minute is over", async () => {
    await inTestDatabase(async (db) => {
      const { readWithKey, wait } = addressOf({ database: () => db });
      for (let time = 0; time < 10; time += 1) {
        expect((await readWithKey()).status).toBe(200);
      }

      expect((await readWithKey()).status).toBe(429);
      wait(60);
      expect((await readWithKey()).status).toBe(200);
    });
  });
});

describe("the log of the reads", () => {
  it("has one line per read, with no key and no NIM", async () => {
    await inTestDatabase(async (db) => {
      const { readWithKey, lines } = addressOf({ database: () => db });
      await readWithKey();

      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatch(
        /^BAM reading at 7992-10-11T03:00:00\.000Z: sent, \d+ leaves, \d+ health statuses\.$/,
      );
    });
  });

  it("has at most one line a minute for refused reads", async () => {
    const { read, wait, lines } = addressOf({});
    await read({ Authorization: "Bearer wrong-key" });
    await read({ Authorization: "Bearer wrong-key" });

    expect(lines).toEqual([
      "BAM reading at 7992-10-11T03:00:00.000Z: refused, no right key.",
    ]);
    wait(60);
    await read();
    expect(lines).toHaveLength(2);
  });
});

describe("the address of the BAM web", () => {
  it("has nothing to send data to", () => {
    expect(Object.keys(route)).toEqual(["GET"]);
  });
});

describe("leave whose return time was extended", () => {
  it("is given with the new time and another fingerprint, and never with the reason or a new field", async () => {
    await inTestDatabase(async (db) => {
      const [ani] = await addTestResidents(db, 7992, "Prodi Uji Perpanjang", [
        NIM,
      ]);
      if (!ani) throw new Error("The resident was not added.");
      const compliance = await addTestActor(db, "KI Uji Jawab BAM", [
        "bam_compliance",
      ]);
      const id = await addApprovedLeave(db, ani.studentId, compliance.id, {
        startsAt: `${DAY}T09:00`,
        endsAt: `${DAY}T17:00`,
      });
      const { readWithKey } = addressOf({ database: () => db });
      const leaveIn = async (answer: Response) => {
        const { izin } = (await answer.json()) as BamState;
        return izin.find((leave) => leave.nim === NIM);
      };
      const before = await readWithKey();
      const tag = before.headers.get("etag") ?? "";
      const given = await leaveIn(before);

      const extended = await extendLeave(
        db,
        { ...compliance, studyProgramId: null },
        id,
        `${DAY}T21:00`,
        "Antri di rumah sakit",
      );
      const after = await readWithKey({ "If-None-Match": tag });

      expect(extended.ok).toBe(true);
      expect(after.status).toBe(200);
      expect(after.headers.get("etag")).not.toBe(tag);
      expect(await leaveIn(after)).toEqual({
        ...given,
        selesai: `${DAY}T21:00:00+07:00`,
      });
    });
  });
});
