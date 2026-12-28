// Sample Tahun akademik of this file: 3730 to 3730.
// Sample NIMs of this file: 9990095200 to 9990095299.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { AccountForAccess } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { dormLeaveExtensions } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { extendLeave, extensionReachOf } from "./extend-leave";
import {
  EXTEND_NOT_ALLOWED,
  EXTENSION_OVERLAPS,
  EXTENSION_REASON_NEEDED,
  EXTENSION_REASON_TOO_LONG,
  EXTENSION_TOO_FAR,
  ITMK_NOT_EXTENDED,
  NEW_END_NEEDED,
  notExtendable,
  notLaterThan,
} from "./extension-rules";
import { readLeaveCard } from "./leave-list";
import { LEAVE_NOT_FOUND } from "./leave-messages";
import { readOwnLeave } from "./own-leave";
import { OWN_RECORD } from "./own-record";
import { recordReturn } from "./record-return";
import { addTestResidents, leaveById } from "./test-leave";
import { addTestActor, EVERYONE } from "./test-records";
import {
  addApprovedLeave,
  addTestReport,
  campusAt,
  ON_TIME_NOTE,
} from "./test-returns";

const inTestDatabase = withTestDatabase();

const TIMES = { startsAt: "3730-10-13T09:00", endsAt: "3730-10-13T17:00" };
const NEW_END = "3730-10-13T21:00";
const REASON = "Antri di rumah sakit";

async function addRecords(db: Database) {
  const [ani, bea] = await addTestResidents(db, 3730, "Prodi Uji Perpanjang", [
    "9990095201",
    "9990095202",
  ]);
  if (!ani || !bea) throw new Error("The residents were not added.");
  const manager = await addTestActor(db, "Pengelola Uji Perpanjang", [
    "dorm_manager",
  ]);
  async function actorOf(
    roles: RoleId[],
    studentId: string | null = null,
  ): Promise<AccountForAccess> {
    const name = `Akun Uji Perpanjang ${roles.join(" ")}`;
    const actor = await addTestActor(db, name, roles, studentId);
    return { ...actor, studyProgramId: null };
  }
  const compliance = await actorOf(["bam_compliance", "student"]);
  const leave = (more: Parameters<typeof addApprovedLeave>[4] = {}) =>
    addApprovedLeave(db, ani.studentId, manager.id, TIMES, more);
  return { ani, bea, manager, compliance, actorOf, leave };
}

function linesOf(db: Database, leaveId: string) {
  return db
    .select()
    .from(dormLeaveExtensions)
    .where(eq(dormLeaveExtensions.leaveId, leaveId))
    .orderBy(dormLeaveExtensions.newEndsAt);
}

describe("extendLeave", () => {
  it("gives the leave the new return time and keeps the one before, who and why", async () => {
    await inTestDatabase(async (db) => {
      const { compliance, leave } = await addRecords(db);
      const id = await leave();

      const extended = await extendLeave(
        db,
        compliance,
        id,
        NEW_END,
        `  ${REASON}  `,
      );

      expect(extended).toEqual({ ok: true, value: "13 Okt 3730, 21.00" });
      expect(await leaveById(db, id)).toMatchObject({
        status: "approved",
        endsAt: campusAt(NEW_END),
        returnedAt: null,
      });
      expect(await linesOf(db, id)).toMatchObject([
        {
          previousEndsAt: campusAt(TIMES.endsAt),
          newEndsAt: campusAt(NEW_END),
          reason: REASON,
          extendedBy: compliance.id,
        },
      ]);
    });
  });

  it("extends again from the new return time, as one more line", async () => {
    await inTestDatabase(async (db) => {
      const { compliance, leave } = await addRecords(db);
      const id = await leave();
      await extendLeave(db, compliance, id, NEW_END, REASON);

      const again = await extendLeave(
        db,
        compliance,
        id,
        "3730-10-14T20:00",
        "Tidak ada transportasi",
      );

      expect(again.ok).toBe(true);
      const lines = await linesOf(db, id);
      expect(lines.map((line) => line.previousEndsAt)).toEqual([
        campusAt(TIMES.endsAt),
        campusAt(NEW_END),
      ]);
    });
  });

  it("lets BAM - Kabid Sisfo extend, and BAM - Kesehatan only sick leave", async () => {
    await inTestDatabase(async (db) => {
      const { actorOf, leave } = await addRecords(db);
      const sisfo = await actorOf(["bam_kabid_sisfo"]);
      const health = await actorOf(["bam_health"]);
      const family = await leave();

      expect(await extendLeave(db, health, family, NEW_END, REASON)).toEqual(
        LEAVE_NOT_FOUND,
      );
      expect((await extendLeave(db, sisfo, family, NEW_END, REASON)).ok).toBe(
        true,
      );
    });
    await inTestDatabase(async (db) => {
      const { actorOf, leave } = await addRecords(db);
      const health = await actorOf(["bam_health"]);
      const sick = await leave({ specialReason: "sick" });

      expect((await extendLeave(db, health, sick, NEW_END, REASON)).ok).toBe(
        true,
      );
    });
  });

  it("refuses the resident, Pengelola Asrama and BAM - BPHK", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actorOf, leave } = await addRecords(db);
      const id = await leave();
      const others = [
        await actorOf(["student"], ani.studentId),
        await actorOf(["dorm_manager"]),
        await actorOf(["bam_bphk"]),
      ];

      for (const actor of others) {
        expect(await extendLeave(db, actor, id, NEW_END, REASON)).toEqual(
          EXTEND_NOT_ALLOWED,
        );
      }
      expect(await linesOf(db, id)).toEqual([]);
    });
  });

  it("refuses the account's own leave", async () => {
    await inTestDatabase(async (db) => {
      const { ani, actorOf, leave } = await addRecords(db);
      const own = await actorOf(["bam_compliance", "student"], ani.studentId);
      const id = await leave();

      expect(await extendLeave(db, own, id, NEW_END, REASON)).toEqual(
        OWN_RECORD,
      );
    });
  });

  it("refuses leave that waits, is rejected, cancelled or Selesai, and ITMK", async () => {
    await inTestDatabase(async (db) => {
      const { bea, manager, compliance, leave } = await addRecords(db);
      const undecided = { decidedBy: null, decidedAt: null };
      const at = campusAt("3730-10-13T08:00");
      const others = {
        submitted: await leave({ status: "submitted", ...undecided }),
        rejected: await leave({ status: "rejected", decisionNote: "Uji" }),
        cancelled: await leave({
          status: "cancelled",
          cancelledAt: at,
          ...undecided,
        }),
        completed: await leave({
          status: "completed",
          returnedAt: campusAt("3730-10-13T18:00"),
        }),
      } as const;

      for (const status of Object.keys(others) as (keyof typeof others)[]) {
        const id = others[status];
        expect(await extendLeave(db, compliance, id, NEW_END, REASON)).toEqual(
          notExtendable(status),
        );
      }
      const itmk = await addApprovedLeave(db, bea.studentId, manager.id, {
        ...TIMES,
        kind: "skip_activities",
      });
      expect(await extendLeave(db, compliance, itmk, NEW_END, REASON)).toEqual(
        ITMK_NOT_EXTENDED,
      );
    });
  });

  it("refuses a time that is missing, not later or too far, and a reason too short or too long", async () => {
    await inTestDatabase(async (db) => {
      const { compliance, leave } = await addRecords(db);
      const id = await leave();
      const extend = (end: string, reason: string) =>
        extendLeave(db, compliance, id, end, reason);

      expect(await extend("", REASON)).toEqual(NEW_END_NEEDED);
      expect(await extend(NEW_END, "  a  ")).toEqual(EXTENSION_REASON_NEEDED);
      expect(await extend(NEW_END, "a".repeat(301))).toEqual(
        EXTENSION_REASON_TOO_LONG,
      );
      expect(await extend("3730-10-13T16:00", REASON)).toEqual(
        notLaterThan("13 Okt 3730, 17.00"),
      );
      expect(await extend("3730-10-14T17:01", REASON)).toEqual(
        EXTENSION_TOO_FAR,
      );
      expect(await extendLeave(db, compliance, "x", NEW_END, REASON)).toEqual(
        LEAVE_NOT_FOUND,
      );
      expect((await leaveById(db, id))?.endsAt).toEqual(campusAt(TIMES.endsAt));
    });
  });

  it("refuses to run into the resident's next leave, and reaches right up to it", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager, compliance, leave } = await addRecords(db);
      const id = await leave();
      await addApprovedLeave(db, ani.studentId, manager.id, {
        startsAt: "3730-10-13T20:00",
        endsAt: "3730-10-13T22:00",
      });

      expect(await extendLeave(db, compliance, id, NEW_END, REASON)).toEqual(
        EXTENSION_OVERLAPS,
      );
      const upTo = await extendLeave(
        db,
        compliance,
        id,
        "3730-10-13T20:00",
        REASON,
      );
      expect(upTo.ok).toBe(true);
    });
  });

  it("is not held up by an earlier leave the resident came back from late", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager, compliance, leave } = await addRecords(db);
      await leave({
        status: "completed",
        returnedAt: campusAt("3730-10-13T18:00"),
      });
      const next = await addApprovedLeave(db, ani.studentId, manager.id, {
        startsAt: "3730-10-13T17:30",
        endsAt: "3730-10-13T20:00",
      });

      const extended = await extendLeave(db, compliance, next, NEW_END, REASON);

      expect(extended.ok).toBe(true);
    });
  });

  it("extends leave whose report of a return still waits", async () => {
    await inTestDatabase(async (db) => {
      const { compliance, leave } = await addRecords(db);
      const id = await leave();
      await addTestReport(db, id, "3730-10-13T20:30");

      const extended = await extendLeave(db, compliance, id, NEW_END, REASON);

      expect(extended.ok).toBe(true);
    });
  });

  it("makes a return before the new time one on time", async () => {
    await inTestDatabase(async (db) => {
      const { compliance, manager, leave } = await addRecords(db);
      const id = await leave();
      await extendLeave(db, compliance, id, NEW_END, REASON);

      const back = await recordReturn(
        db,
        null,
        { id: manager.id, roles: ["dorm_manager"], studentId: null },
        id,
        "3730-10-13T20:30",
        ON_TIME_NOTE,
        campusAt("3730-10-13T20:45"),
      );

      expect(back.ok && back.value).toContain("tepat waktu");
    });
  });
});

describe("an extended leave on the screens", () => {
  it("shows staff the new time and every extension, and counts late from the new time", async () => {
    await inTestDatabase(async (db) => {
      const { compliance, leave } = await addRecords(db);
      const id = await leave();
      await extendLeave(db, compliance, id, NEW_END, REASON);
      await extendLeave(db, compliance, id, "3730-10-13T22:00", "Macet total");
      const cardAt = (now: string) =>
        readLeaveCard(db, EVERYONE, id, campusAt(now));

      const card = await cardAt("3730-10-13T21:30");

      expect(card).toMatchObject({
        end: "13 Okt 3730, 22.00",
        endsAt: "3730-10-13T22:00",
        extendsUntil: "3730-10-14T22:00",
        isOut: true,
        isLate: false,
      });
      expect(card?.extensions).toMatchObject([
        {
          from: "13 Okt 3730, 17.00",
          to: "13 Okt 3730, 21.00",
          by: "Akun Uji Perpanjang bam_compliance student",
          reason: REASON,
        },
        { to: "13 Okt 3730, 22.00", reason: "Macet total" },
      ]);
      expect((await cardAt("3730-10-13T22:30"))?.isLate).toBe(true);
    });
  });

  it("shows the resident the new time and the one it was approved with, and no reason", async () => {
    await inTestDatabase(async (db) => {
      const { ani, compliance, leave } = await addRecords(db);
      const id = await leave();
      await extendLeave(db, compliance, id, NEW_END, REASON);
      await extendLeave(db, compliance, id, "3730-10-13T22:00", "Macet total");

      const own = await readOwnLeave(db, ani, 1, campusAt("3730-10-13T18:00"));

      if (own.kind === "refused") throw new Error("The history was refused.");
      expect(own.leave.rows).toMatchObject([
        { end: "13 Okt 3730, 22.00", extendedFrom: "13 Okt 3730, 17.00" },
      ]);
      expect(JSON.stringify(own)).not.toContain(REASON);
    });
  });
});

describe("extensionReachOf", () => {
  it("takes the wider reach of an account with both rights", () => {
    expect(extensionReachOf(["bam_health", "bam_compliance"])).toBe("all");
    expect(extensionReachOf(["bam_health"])).toBe("sick");
    expect(extensionReachOf(["dorm_manager", "student"])).toBe("none");
  });
});
