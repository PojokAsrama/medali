// Sample Tahun akademik of this file: 2850 to 2850.
// Sample NIMs of this file: 9937820000 to 9937820099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore, unreachableStore } from "@/files/memory-store";
import { askLeave } from "./ask-leave";
import { FILE_NOT_KEPT, NO_FILE_STORAGE } from "./clarification-messages";
import {
  ASK_NOT_ALLOWED,
  LEAVE_ALREADY_SENT,
  LEAVE_OVERLAPS,
  NOT_A_RESIDENT,
} from "./leave-messages";
import { OUTING_DOES_NOT_FIT } from "./leave-rules";
import {
  addTestResidents,
  leaveById,
  leavesOf,
  sentOuting,
  testPicture,
} from "./test-leave";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October 2850.
const MOMENT = new Date("2850-10-12T03:00:00Z");
const TOMORROW = "2850-10-13";

const MISSING = "Lampirkan gambar data dukung (JPG atau PNG).";
const WRONG_KIND = "Lampiran harus berupa gambar JPG atau PNG.";
const TOO_LARGE = "Ukuran lampiran maksimal 4 MB.";
const MEGABYTE = 1024 * 1024;

const PNG_PICTURE = {
  name: "bukti.png",
  bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]),
};

/** ITMK and Izin khusus on the day after, with nothing wrong in them. */
const OTHER_KINDS = {
  skip_activities: {
    kind: "skip_activities",
    startsAt: `${TOMORROW}T19:00`,
    endsAt: `${TOMORROW}T21:00`,
    destination: "",
    contact: "",
  },
  special: {
    kind: "special",
    specialReason: "family",
    startsAt: `${TOMORROW}T09:00`,
    endsAt: `${TOMORROW}T20:00`,
  },
} as const;

async function addRecords(db: Database) {
  const [ani, bea, senior] = await addTestResidents(
    db,
    2850,
    "Prodi Uji Ajukan Izin",
    ["9937820001", "9937820002", "9937820003"],
  );
  if (!ani || !bea || !senior) throw new Error("The residents were not added.");
  // Angkatan 2849 is in semester 3 then: it lives in no dorm.
  await db
    .update(students)
    .set({ cohortYear: 2849 })
    .where(eq(students.id, senior.studentId));
  return { ani, bea, senior };
}

describe("askLeave", () => {
  it("keeps a request of the resident as Diajukan, with when it was sent", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);
      const id = crypto.randomUUID();

      const saved = await askLeave(
        db,
        memoryStore(),
        ani,
        id,
        sentOuting(TOMORROW),
        MOMENT,
      );

      expect(saved.ok).toBe(true);
      const kept = await leaveById(db, id);
      expect(kept).toMatchObject({
        studentId: ani.studentId,
        kind: "outing",
        status: "submitted",
        startsAt: new Date("2850-10-13T02:00:00Z"),
        endsAt: new Date("2850-10-13T09:00:00Z"),
        purpose: "Membeli buku kuliah",
        sentAt: MOMENT,
      });
    });
  });

  it("saves nothing and says why for times the rules refuse", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);

      const saved = await askLeave(
        db,
        memoryStore(),
        ani,
        crypto.randomUUID(),
        sentOuting(TOMORROW, { endsAt: `${TOMORROW}T22:00` }),
        MOMENT,
      );

      expect(saved).toEqual({ ok: false, error: OUTING_DOES_NOT_FIT });
      expect(await leavesOf(db, ani.studentId)).toEqual([]);
    });
  });

  it("refuses times that overlap a request of theirs that waits or is approved, and not one cancelled", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);
      const first = crypto.randomUUID();
      await askLeave(
        db,
        memoryStore(),
        ani,
        first,
        sentOuting(TOMORROW),
        MOMENT,
      );

      const overlapping = sentOuting(TOMORROW, {
        startsAt: `${TOMORROW}T15:59`,
        endsAt: `${TOMORROW}T18:00`,
      });
      const refused = await askLeave(
        db,
        memoryStore(),
        ani,
        crypto.randomUUID(),
        overlapping,
        MOMENT,
      );
      const after = sentOuting(TOMORROW, {
        startsAt: `${TOMORROW}T16:00`,
        endsAt: `${TOMORROW}T18:00`,
      });
      const right = await askLeave(
        db,
        memoryStore(),
        ani,
        crypto.randomUUID(),
        after,
        MOMENT,
      );

      expect(refused).toEqual(LEAVE_OVERLAPS);
      expect(right.ok).toBe(true);
      expect(await leavesOf(db, ani.studentId)).toHaveLength(2);
    });
  });

  it("lets two residents ask for the same times", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea: other } = await addRecords(db);

      await askLeave(
        db,
        memoryStore(),
        ani,
        crypto.randomUUID(),
        sentOuting(TOMORROW),
        MOMENT,
      );
      const saved = await askLeave(
        db,
        memoryStore(),
        other,
        crypto.randomUUID(),
        sentOuting(TOMORROW),
        MOMENT,
      );

      expect(saved.ok).toBe(true);
    });
  });

  it("answers a form sent twice the same, and keeps it once", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);
      const id = crypto.randomUUID();

      const first = await askLeave(
        db,
        memoryStore(),
        ani,
        id,
        sentOuting(TOMORROW),
        MOMENT,
      );
      const second = await askLeave(
        db,
        memoryStore(),
        ani,
        id,
        sentOuting(TOMORROW),
        MOMENT,
      );

      expect(second).toEqual(first);
      expect(await leavesOf(db, ani.studentId)).toHaveLength(1);
    });
  });

  it("refuses the key of a request sent before with other words, or by another student", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea: other } = await addRecords(db);
      const id = crypto.randomUUID();
      await askLeave(db, memoryStore(), ani, id, sentOuting(TOMORROW), MOMENT);

      const changed = await askLeave(
        db,
        memoryStore(),
        ani,
        id,
        sentOuting(TOMORROW, { purpose: "Membeli buku tulis" }),
        MOMENT,
      );
      const stranger = await askLeave(
        db,
        memoryStore(),
        other,
        id,
        sentOuting("2850-10-14"),
        MOMENT,
      );

      expect(changed).toEqual(LEAVE_ALREADY_SENT);
      expect(stranger).toEqual(LEAVE_ALREADY_SENT);
      expect(await leavesOf(db, other.studentId)).toEqual([]);
    });
  });

  it("refuses a role that may not ask, BAM - BPHK and Pengelola Asrama among them", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);

      for (const role of ["bam_bphk", "dorm_manager"] as const) {
        const saved = await askLeave(
          db,
          memoryStore(),
          { ...ani, roles: [role] },
          crypto.randomUUID(),
          sentOuting(TOMORROW),
          MOMENT,
        );
        expect(saved).toEqual(ASK_NOT_ALLOWED);
      }
      expect(await leavesOf(db, ani.studentId)).toEqual([]);
    });
  });

  it("refuses a student who lives in no dorm, and an account without a student", async () => {
    await inTestDatabase(async (db) => {
      const { senior } = await addRecords(db);

      const outside = await askLeave(
        db,
        memoryStore(),
        senior,
        crypto.randomUUID(),
        sentOuting(TOMORROW),
        MOMENT,
      );
      const noStudent = await askLeave(
        db,
        memoryStore(),
        { roles: ["student"], studentId: null },
        crypto.randomUUID(),
        sentOuting(TOMORROW),
        MOMENT,
      );

      expect(outside).toEqual(NOT_A_RESIDENT);
      expect(noStudent).toEqual(NOT_A_RESIDENT);
    });
  });
});

describe("askLeave with its picture", () => {
  it("keeps the picture in the file storage, with its name, kind and size on the request", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);
      const store = memoryStore();
      const id = crypto.randomUUID();

      const saved = await askLeave(
        db,
        store,
        ani,
        id,
        sentOuting(TOMORROW, { attachment: PNG_PICTURE }),
        MOMENT,
      );

      expect(saved.ok).toBe(true);
      const kept = await leaveById(db, id);
      expect(kept).toMatchObject({
        fileName: "bukti.png",
        fileContentType: "image/png",
        fileSize: PNG_PICTURE.bytes.length,
      });
      expect(kept?.fileKey).toMatch(/^leave-attachments\//);
      expect(store.files.get(kept?.fileKey ?? "")).toEqual({
        bytes: PNG_PICTURE.bytes,
        contentType: "image/png",
      });
    });
  });

  it.each(["outing", "skip_activities", "special"] as const)(
    "saves nothing and asks for a picture when %s comes without one",
    async (kind) => {
      await inTestDatabase(async (db) => {
        const { ani } = await addRecords(db);
        const store = memoryStore();
        const more = kind === "outing" ? {} : OTHER_KINDS[kind];

        const saved = await askLeave(
          db,
          store,
          ani,
          crypto.randomUUID(),
          sentOuting(TOMORROW, { ...more, attachment: null }),
          MOMENT,
        );

        expect(saved).toEqual({ ok: false, error: MISSING });
        expect(await leavesOf(db, ani.studentId)).toEqual([]);
        expect(store.files.size).toBe(0);
      });
    },
  );

  it("takes a picture for ITMK and Izin khusus too", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea } = await addRecords(db);

      const skipping = await askLeave(
        db,
        memoryStore(),
        ani,
        crypto.randomUUID(),
        sentOuting(TOMORROW, OTHER_KINDS.skip_activities),
        MOMENT,
      );
      const special = await askLeave(
        db,
        memoryStore(),
        bea,
        crypto.randomUUID(),
        sentOuting(TOMORROW, OTHER_KINDS.special),
        MOMENT,
      );

      expect(skipping.ok).toBe(true);
      expect(special.ok).toBe(true);
    });
  });

  it.each([
    [
      "a PDF",
      { name: "surat.pdf", bytes: new Uint8Array([0x25, 0x50]) },
      WRONG_KIND,
    ],
    [
      "a file named JPG that holds no picture",
      { name: "foto.jpg", bytes: new Uint8Array([1, 2, 3]) },
      WRONG_KIND,
    ],
    ["a picture over 4 MB", testPictureOf(4 * MEGABYTE + 1), TOO_LARGE],
    ["an empty file", { name: "foto.jpg", bytes: new Uint8Array() }, MISSING],
  ])("refuses %s, and keeps nothing", async (_name, attachment, error) => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);
      const store = memoryStore();

      const saved = await askLeave(
        db,
        store,
        ani,
        crypto.randomUUID(),
        sentOuting(TOMORROW, { attachment }),
        MOMENT,
      );

      expect(saved).toEqual({ ok: false, error });
      expect(await leavesOf(db, ani.studentId)).toEqual([]);
      expect(store.files.size).toBe(0);
    });
  });

  it("saves nothing where file keeping is off, or the file storage cannot be reached", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);

      const off = await askLeave(
        db,
        null,
        ani,
        crypto.randomUUID(),
        sentOuting(TOMORROW),
        MOMENT,
      );
      const unreachable = await askLeave(
        db,
        unreachableStore(),
        ani,
        crypto.randomUUID(),
        sentOuting(TOMORROW),
        MOMENT,
      );

      expect(off).toEqual(NO_FILE_STORAGE);
      expect(unreachable).toEqual(FILE_NOT_KEPT);
      expect(await leavesOf(db, ani.studentId)).toEqual([]);
    });
  });

  it("keeps one picture for a form sent twice, and none for a refused request", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);
      const store = memoryStore();
      const id = crypto.randomUUID();

      await askLeave(db, store, ani, id, sentOuting(TOMORROW), MOMENT);
      await askLeave(db, store, ani, id, sentOuting(TOMORROW), MOMENT);
      const overlapping = await askLeave(
        db,
        store,
        ani,
        crypto.randomUUID(),
        sentOuting(TOMORROW),
        MOMENT,
      );

      expect(overlapping).toEqual(LEAVE_OVERLAPS);
      expect(store.files.size).toBe(1);
    });
  });

  it("refuses the key of a request sent before with another picture", async () => {
    await inTestDatabase(async (db) => {
      const { ani } = await addRecords(db);
      const id = crypto.randomUUID();
      await askLeave(db, memoryStore(), ani, id, sentOuting(TOMORROW), MOMENT);

      const changed = await askLeave(
        db,
        memoryStore(),
        ani,
        id,
        sentOuting(TOMORROW, { attachment: testPicture("lain.jpg") }),
        MOMENT,
      );

      expect(changed).toEqual(LEAVE_ALREADY_SENT);
    });
  });
});

/** A JPEG of a size in bytes. */
function testPictureOf(size: number) {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff]);
  return { name: "besar.jpg", bytes };
}
