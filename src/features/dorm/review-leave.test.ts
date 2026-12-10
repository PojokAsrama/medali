// Sample Tahun akademik of this file: 2923 to 2923.
// Sample NIMs of this file: 9937981400 to 9937981499.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormLeaveRecommendations } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { memoryStore } from "@/files/memory-store";
import { askLeave } from "./ask-leave";
import { decideLeave, NOTE_TOO_LONG } from "./decide-leave";
import {
  ALREADY_RECOMMENDED,
  LEAVE_NOT_FOUND,
  REJECTION_NEEDS_NOTE,
  REVIEW_NOT_ALLOWED,
  tooLateToDecide,
} from "./leave-messages";
import { OWN_RECORD } from "./own-record";
import { NO_REVIEW, reviewLeave } from "./review-leave";
import { addTestResidents, leaveById, sentOuting } from "./test-leave";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October 2923.
const MOMENT = new Date("2923-10-12T03:00:00Z");

async function reviewerOf(
  db: Database,
  name: string,
  roles: RoleId[],
  studentId: string | null = null,
): Promise<AccountForAccess> {
  const actor = await addTestActor(db, name, roles, studentId);
  return { ...actor, studyProgramId: null };
}

async function addRecords(db: Database) {
  const [ani, bea] = await addTestResidents(db, 2923, "Prodi Uji Periksa", [
    "9937981401",
    "9937981402",
  ]);
  if (!ani || !bea) throw new Error("The residents were not added.");
  const id = crypto.randomUUID();
  const store = memoryStore();
  const saved = await askLeave(
    db,
    store,
    ani,
    id,
    sentOuting("2923-10-13"),
    MOMENT,
  );
  if (!saved.ok) throw new Error(saved.error);
  const compliance = await reviewerOf(db, "BAM KI Uji Periksa", [
    "bam_compliance",
    "student",
  ]);
  const manager = await addTestActor(db, "Pengelola Uji Periksa", [
    "dorm_manager",
  ]);
  return { ani, bea, id, compliance, manager, store };
}

function recommendationsOf(db: Database, leaveId: string) {
  return db
    .select()
    .from(dormLeaveRecommendations)
    .where(eq(dormLeaveRecommendations.leaveId, leaveId));
}

describe("reviewLeave by BAM - KI", () => {
  it("rejects a request that waits with the note, as Pengelola Asrama does", async () => {
    await inTestDatabase(async (db) => {
      const { id, compliance } = await addRecords(db);

      const reviewed = await reviewLeave(
        db,
        null,
        compliance,
        id,
        "reject",
        "  Lampiran tidak terbaca.  ",
      );

      expect(reviewed).toEqual({ ok: true, value: "rejected" });
      const kept = await leaveById(db, id);
      expect(kept).toMatchObject({
        status: "rejected",
        decidedBy: compliance.id,
        decisionNote: "Lampiran tidak terbaca.",
      });
      expect(kept?.decidedAt).toBeInstanceOf(Date);
    });
  });

  it("asks for a note to reject, and refuses one longer than 500 letters", async () => {
    await inTestDatabase(async (db) => {
      const { id, compliance } = await addRecords(db);

      expect(
        await reviewLeave(db, null, compliance, id, "reject", "  "),
      ).toEqual(REJECTION_NEEDS_NOTE);
      expect(
        await reviewLeave(
          db,
          null,
          compliance,
          id,
          "recommend",
          "a".repeat(501),
        ),
      ).toEqual(NOTE_TOO_LONG);
      expect(
        await reviewLeave(db, null, compliance, id, "approve", ""),
      ).toEqual(NO_REVIEW);
      expect((await leaveById(db, id))?.status).toBe("submitted");
      expect(await recommendationsOf(db, id)).toHaveLength(0);
    });
  });

  it("recommends a request, with or without a note, which stays Diajukan", async () => {
    await inTestDatabase(async (db) => {
      const { id, compliance } = await addRecords(db);

      const reviewed = await reviewLeave(
        db,
        null,
        compliance,
        id,
        "recommend",
        " Lengkap. ",
      );

      expect(reviewed).toEqual({ ok: true, value: "recommended" });
      expect((await leaveById(db, id))?.status).toBe("submitted");
      const [kept] = await recommendationsOf(db, id);
      expect(kept).toMatchObject({
        reviewer: "compliance",
        recommendedBy: compliance.id,
        note: "Lengkap.",
      });
      expect(kept?.recommendedAt).toBeInstanceOf(Date);
    });
  });

  it("refuses a second review of the same role once it recommended a request", async () => {
    await inTestDatabase(async (db) => {
      const { id, compliance } = await addRecords(db);
      const other = await reviewerOf(db, "BAM KI Lain Uji Periksa", [
        "bam_compliance",
      ]);
      await reviewLeave(db, null, compliance, id, "recommend", "");

      expect(await reviewLeave(db, null, other, id, "recommend", "")).toEqual(
        ALREADY_RECOMMENDED,
      );
      expect(
        await reviewLeave(db, null, compliance, id, "reject", "Salah."),
      ).toEqual(ALREADY_RECOMMENDED);
      expect(await recommendationsOf(db, id)).toHaveLength(1);
      expect((await leaveById(db, id))?.status).toBe("submitted");
    });
  });

  it("refuses a review of the reviewer's own request", async () => {
    await inTestDatabase(async (db) => {
      const { ani, id } = await addRecords(db);
      const herself = await reviewerOf(
        db,
        "Ani sebagai BAM KI",
        ["bam_compliance", "student"],
        ani.studentId,
      );

      expect(await reviewLeave(db, null, herself, id, "recommend", "")).toEqual(
        OWN_RECORD,
      );
      expect(
        await reviewLeave(db, null, herself, id, "reject", "Batal."),
      ).toEqual(OWN_RECORD);
      expect((await leaveById(db, id))?.status).toBe("submitted");
      expect(await recommendationsOf(db, id)).toHaveLength(0);
    });
  });

  it("refuses a review on a request that no longer waits", async () => {
    await inTestDatabase(async (db) => {
      const { id, compliance, manager } = await addRecords(db);
      await decideLeave(db, null, manager, id, "approve", "");

      expect(
        await reviewLeave(db, null, compliance, id, "recommend", ""),
      ).toEqual(tooLateToDecide("approved"));
      expect(
        await reviewLeave(db, null, compliance, id, "reject", "Salah."),
      ).toEqual(tooLateToDecide("approved"));
      expect((await leaveById(db, id))?.decidedBy).toBe(manager.id);
    });
  });

  it("answers a request that is not there as not found", async () => {
    await inTestDatabase(async (db) => {
      const { compliance } = await addRecords(db);

      expect(
        await reviewLeave(
          db,
          null,
          compliance,
          crypto.randomUUID(),
          "recommend",
          "",
        ),
      ).toEqual(LEAVE_NOT_FOUND);
      expect(
        await reviewLeave(db, null, compliance, "bukan-kunci", "recommend", ""),
      ).toEqual(LEAVE_NOT_FOUND);
    });
  });

  it("lets Pengelola Asrama decide a recommended request as usual", async () => {
    await inTestDatabase(async (db) => {
      const { id, compliance, manager } = await addRecords(db);
      await reviewLeave(db, null, compliance, id, "recommend", "");

      expect(await decideLeave(db, null, manager, id, "approve", "")).toEqual({
        ok: true,
        value: "approved",
      });
    });
  });
});

describe("reviewLeave by any other role", () => {
  it.each(["dorm_manager", "bam_bphk", "head_of_unit", "student"] as RoleId[])(
    "refuses %s",
    async (role) => {
      await inTestDatabase(async (db) => {
        const { id } = await addRecords(db);
        const actor = await reviewerOf(db, "Akun Uji Tanpa Hak Periksa", [
          role,
        ]);

        for (const review of ["recommend", "reject"]) {
          expect(
            await reviewLeave(db, null, actor, id, review, "Catatan."),
          ).toEqual(REVIEW_NOT_ALLOWED);
        }
        expect((await leaveById(db, id))?.status).toBe("submitted");
        expect(await recommendationsOf(db, id)).toHaveLength(0);
      });
    },
  );
});

describe("reviewLeave by BAM - Kesehatan", () => {
  async function addSick(db: Database, studentId: string) {
    const id = crypto.randomUUID();
    const saved = await askLeave(
      db,
      memoryStore(),
      { roles: ["student"], studentId },
      id,
      sentOuting("2923-10-14", {
        kind: "special",
        specialReason: "sick",
        purpose: "Berobat ke dokter gigi",
      }),
      MOMENT,
    );
    if (!saved.ok) throw new Error(saved.error);
    return id;
  }

  it("rejects and recommends Izin khusus for Sakit atau berobat", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea } = await addRecords(db);
      const health = await reviewerOf(db, "BAM Kesehatan Uji", ["bam_health"]);
      const toRecommend = await addSick(db, bea.studentId);
      const toReject = await addSick(db, ani.studentId);

      expect(
        await reviewLeave(
          db,
          null,
          health,
          toRecommend,
          "recommend",
          "Sesuai.",
        ),
      ).toEqual({ ok: true, value: "recommended" });
      expect(
        await reviewLeave(
          db,
          null,
          health,
          toReject,
          "reject",
          "Tanpa surat dokter.",
        ),
      ).toEqual({ ok: true, value: "rejected" });

      const [kept] = await recommendationsOf(db, toRecommend);
      expect(kept).toMatchObject({ reviewer: "health", note: "Sesuai." });
      expect(await leaveById(db, toReject)).toMatchObject({
        status: "rejected",
        decidedBy: health.id,
      });
    });
  });

  it("refuses any other kind of request as one that is not there", async () => {
    await inTestDatabase(async (db) => {
      const { id } = await addRecords(db);
      const health = await reviewerOf(db, "BAM Kesehatan Uji", ["bam_health"]);

      for (const review of ["recommend", "reject"]) {
        expect(
          await reviewLeave(db, null, health, id, review, "Catatan."),
        ).toEqual(LEAVE_NOT_FOUND);
      }
      expect((await leaveById(db, id))?.status).toBe("submitted");
      expect(await recommendationsOf(db, id)).toHaveLength(0);
    });
  });

  it("keeps the recommendations of BAM - Kesehatan and BAM - KI side by side", async () => {
    await inTestDatabase(async (db) => {
      const { bea, compliance } = await addRecords(db);
      const health = await reviewerOf(db, "BAM Kesehatan Uji", ["bam_health"]);
      const id = await addSick(db, bea.studentId);

      await reviewLeave(db, null, health, id, "recommend", "");
      expect(
        await reviewLeave(db, null, compliance, id, "recommend", ""),
      ).toEqual({
        ok: true,
        value: "recommended",
      });
      expect(
        await reviewLeave(db, null, health, id, "reject", "Salah."),
      ).toEqual(ALREADY_RECOMMENDED);
      expect(await recommendationsOf(db, id)).toHaveLength(2);
    });
  });
});

describe("the picture of a request a reviewer rejects", () => {
  it("is removed from the file storage at once, and stays when the request is recommended", async () => {
    await inTestDatabase(async (db) => {
      const { id, compliance, store } = await addRecords(db);

      await reviewLeave(db, store, compliance, id, "reject", "Tidak sesuai.");

      expect(store.files.size).toBe(0);
      const kept = await leaveById(db, id);
      expect(kept?.status).toBe("rejected");
      expect(kept?.fileKey).toBeNull();
      expect(kept?.fileRemovedAt).toBeInstanceOf(Date);
    });
    await inTestDatabase(async (db) => {
      const { id, compliance, store } = await addRecords(db);

      await reviewLeave(db, store, compliance, id, "recommend", "");

      expect(store.files.size).toBe(1);
      expect((await leaveById(db, id))?.fileRemovedAt).toBeNull();
    });
  });
});
