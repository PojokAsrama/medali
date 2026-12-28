// Sample Tahun akademik of this file: 7990 to 7990.
// Sample NIMs of this file: 9990095000 to 9990095099.
import { describe, expect, it } from "vitest";
import type { OutsideRead } from "@/auth/outside-readers";
import type { Database } from "@/db/connect";
import { dormHealthStatuses, dormLeaves } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { STARTING_LIMITS } from "@/health-notes/fitness-ids";
import { type BamState, readBamState } from "./bam-state";
import { changeDormHealthStatus } from "./change-dorm-health-status";
import { addCareRoom } from "./keep-care-rooms";
import { makeNonResident } from "./make-non-resident";
import { addHealthActor } from "./test-health";
import { addTestResidents, type TestResident } from "./test-leave";

const inTestDatabase = withTestDatabase();

// 10:00 on campus on 12 October 7990: the answer reaches 5 to 19 October.
const NOW = new Date("7990-10-12T03:00:00Z");
const EVERY_READ: OutsideRead[] = [
  "read_approved_dorm_leave",
  "read_dorm_health_status",
];
const OWN_NIMS = /^9990095/;
/** Words that must never leave the app, put in every free text of a leave. */
const SECRET = "RAHASIA-UJI";

type NewLeave = Partial<typeof dormLeaves.$inferInsert>;
type NewStatus = Partial<typeof dormHealthStatuses.$inferInsert>;

function campus(dayAndTime: string): Date {
  return new Date(`7990-${dayAndTime}:00+07:00`);
}

async function setUp(db: Database) {
  const residents = await addTestResidents(db, 7990, "Prodi Uji Baca BAM", [
    "9990095001",
    "9990095002",
    "9990095003",
  ]);
  const [ani, bea, cici] = residents;
  if (!ani || !bea || !cici) throw new Error("The residents were not added.");
  const staff = await addHealthActor(db, "Pengelola Uji Baca BAM", [
    "dorm_manager",
  ]);

  async function addLeave(who: TestResident, leave: NewLeave) {
    const id = crypto.randomUUID();
    const isDecided = !["submitted", "cancelled"].includes(
      leave.status ?? "approved",
    );
    await db.insert(dormLeaves).values({
      id,
      studentId: who.studentId,
      kind: "outing",
      startsAt: campus("10-12T09:00"),
      endsAt: campus("10-12T16:00"),
      purpose: SECRET,
      destination: SECRET,
      contact: SECRET,
      decisionNote: SECRET,
      status: "approved",
      sentAt: campus("10-11T09:00"),
      ...(isDecided && {
        decidedBy: staff.id,
        decidedAt: campus("10-11T10:00"),
      }),
      ...leave,
    });
    return id;
  }

  async function addStatus(who: TestResident, status: NewStatus) {
    await db.insert(dormHealthStatuses).values({
      studentId: who.studentId,
      status: "dorm_isolation",
      changedBy: staff.id,
      changedAt: campus("10-10T20:15"),
      ...status,
    });
  }

  return { ani, bea, cici, staff, addLeave, addStatus };
}

/** What is read, of the students of this file only. */
async function readOwn(
  db: Database,
  reads: OutsideRead[] = EVERY_READ,
): Promise<BamState> {
  const state = await readBamState(db, reads, NOW);
  return {
    ...state,
    izin: state.izin.filter((leave) => OWN_NIMS.test(leave.nim)),
    sakit: state.sakit.filter((status) => OWN_NIMS.test(status.nim)),
  };
}

async function leaveIds(db: Database): Promise<string[]> {
  const { izin } = await readOwn(db);
  return izin.map((leave) => leave.id);
}

describe("what the BAM web reads", () => {
  it("is exactly the agreed fields, and never a purpose, a place, a contact, a note or a name", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, addLeave, addStatus } = await setUp(db);
      const id = await addLeave(ani, {
        kind: "special",
        specialReason: "sick",
        fileName: `${SECRET}.jpg`,
        fileContentType: "image/jpeg",
        fileSize: 7,
        fileKey: `${SECRET}-uji-baca-bam`,
      });
      await addStatus(bea, {});

      const state = await readOwn(db);

      expect(state).toEqual({
        versi: 1,
        rentang: { dari: "7990-10-05", sampai: "7990-10-19" },
        izin: [
          {
            id,
            nim: "9990095001",
            jenis: "khusus",
            mulai: "7990-10-12T09:00:00+07:00",
            selesai: "7990-10-12T16:00:00+07:00",
            status: "disetujui",
            kembali: null,
          },
        ],
        sakit: [
          {
            nim: "9990095002",
            status: "isolasi_asrama",
            sejak: "7990-10-10T20:15:00+07:00",
          },
        ],
      });
      const written = JSON.stringify(state);
      expect(written).not.toContain(SECRET);
      expect(written).not.toContain("Penghuni Uji");
      expect(written).not.toContain("sick");
    });
  });

  it("leaves out leave that waits, was rejected or was cancelled", async () => {
    await inTestDatabase(async (db) => {
      const { ani, addLeave } = await setUp(db);
      await addLeave(ani, { status: "submitted" });
      await addLeave(ani, { status: "rejected" });
      await addLeave(ani, {
        status: "cancelled",
        cancelledAt: campus("10-11T11:00"),
      });

      expect(await leaveIds(db)).toEqual([]);
    });
  });

  it("holds leave that is Selesai, with the actual return", async () => {
    await inTestDatabase(async (db) => {
      const { ani, addLeave } = await setUp(db);
      await addLeave(ani, {
        status: "completed",
        startsAt: campus("10-11T09:00"),
        endsAt: campus("10-11T16:00"),
        returnedAt: campus("10-11T16:25"),
      });

      const { izin } = await readOwn(db);

      expect(izin).toMatchObject([
        {
          jenis: "pesiar",
          status: "selesai",
          kembali: "7990-10-11T16:25:00+07:00",
        },
      ]);
    });
  });

  it("holds leave that touches the 7 days before today up to the 7 days after", async () => {
    await inTestDatabase(async (db) => {
      const { ani, addLeave } = await setUp(db);
      const times = (startsAt: string, endsAt: string): NewLeave => ({
        kind: "skip_activities",
        destination: "",
        contact: "",
        startsAt: campus(startsAt),
        endsAt: campus(endsAt),
      });
      await addLeave(ani, times("10-04T08:00", "10-04T23:59"));
      const first = await addLeave(ani, times("10-04T09:00", "10-05T00:00"));
      const last = await addLeave(ani, times("10-19T23:59", "10-20T05:00"));
      await addLeave(ani, times("10-20T00:00", "10-20T05:00"));

      expect(await leaveIds(db)).toEqual([first, last]);
    });
  });

  it("leaves out leave that started more than 60 days before those days", async () => {
    await inTestDatabase(async (db) => {
      const { ani, addLeave } = await setUp(db);
      const returnedAt = campus("10-06T08:00");
      const longOut = { status: "completed", returnedAt } as const;
      await addLeave(ani, {
        ...longOut,
        startsAt: campus("08-05T23:59"),
        endsAt: campus("08-06T10:00"),
      });
      const within = await addLeave(ani, {
        ...longOut,
        startsAt: campus("08-06T00:00"),
        endsAt: campus("08-06T10:00"),
      });

      expect(await leaveIds(db)).toEqual([within]);
    });
  });

  it.each([
    ["outing", "pesiar"],
    ["skip_activities", "itmk"],
    ["special", "khusus"],
  ] as const)("names leave of the kind %s %s", async (kind, name) => {
    await inTestDatabase(async (db) => {
      const { ani, addLeave } = await setUp(db);
      await addLeave(ani, {
        kind,
        ...(kind === "special" && { specialReason: "family" }),
        ...(kind === "skip_activities" && { destination: "", contact: "" }),
      });

      const { izin } = await readOwn(db);

      expect(izin.map((leave) => leave.jenis)).toEqual([name]);
    });
  });

  it.each([
    ["recovered", "sembuh"],
    ["self_care", "rawat_mandiri"],
    ["dorm_isolation", "isolasi_asrama"],
    ["clinic_isolation", "isolasi_poliklinik"],
    ["health_centre_inpatient", "rawat_inap_puskesmas"],
    ["hospital_inpatient", "rawat_inap_rumah_sakit"],
  ] as const)("names the status %s %s", async (status, name) => {
    await inTestDatabase(async (db) => {
      const { ani, addStatus } = await setUp(db);
      await addStatus(ani, { status });

      const { sakit } = await readOwn(db);

      expect(sakit.map((each) => each.status)).toEqual([name]);
    });
  });

  it("still holds leave that ended earlier when the resident came back within those days", async () => {
    await inTestDatabase(async (db) => {
      const { ani, addLeave } = await setUp(db);
      const late = await addLeave(ani, {
        status: "completed",
        startsAt: campus("10-03T09:00"),
        endsAt: campus("10-03T16:00"),
        returnedAt: campus("10-06T08:00"),
      });

      expect(await leaveIds(db)).toEqual([late]);
    });
  });

  it("holds Sembuh for 7 days, and nothing of a removed status", async () => {
    await inTestDatabase(async (db) => {
      const { ani, bea, cici, staff, addStatus } = await setUp(db);
      await addStatus(ani, {
        status: "recovered",
        changedAt: campus("10-05T00:00"),
      });
      await addStatus(bea, {
        status: "recovered",
        changedAt: campus("10-04T23:59"),
      });
      await addStatus(cici, {
        removedBy: staff.id,
        removedAt: campus("10-11T08:00"),
      });

      const { sakit } = await readOwn(db);

      expect(sakit).toEqual([
        {
          nim: "9990095001",
          status: "sembuh",
          sejak: "7990-10-05T00:00:00+07:00",
        },
      ]);
    });
  });

  it("gives nothing of a care room, and the same answer after a move between rooms", async () => {
    await inTestDatabase(async (db) => {
      const { ani, staff, addStatus } = await setUp(db);
      const actor = { ...staff, roles: ["head_of_unit" as const] };
      const addRoom = async (name: string, kind: string) => {
        const added = await addCareRoom(db, actor, { name, kind });
        if (!added.ok) throw new Error(added.error);
        return added.value.id;
      };
      const isolate = (roomId: string) =>
        changeDormHealthStatus(
          db,
          actor,
          ani.studentId,
          "dorm_isolation",
          STARTING_LIMITS,
          "7990-10-12",
          roomId,
        );
      await addStatus(ani, {});
      const before = await readOwn(db);
      const isolation = await addRoom(`${SECRET} 1`, "isolation");
      const accessible = await addRoom(`${SECRET} 2`, "accessible");

      expect(await isolate(isolation)).toMatchObject({ ok: true });
      expect(await readOwn(db)).toEqual(before);
      expect(await isolate(accessible)).toMatchObject({ ok: true });
      expect(await readOwn(db)).toEqual(before);

      expect(before.sakit).toEqual([
        {
          nim: "9990095001",
          status: "isolasi_asrama",
          sejak: "7990-10-10T20:15:00+07:00",
        },
      ]);
    });
  });

  it("still holds a resident who has been sick for longer than 7 days", async () => {
    await inTestDatabase(async (db) => {
      const { ani, addStatus } = await setUp(db);
      await addStatus(ani, {
        status: "hospital_inpatient",
        changedAt: campus("09-01T08:00"),
      });

      const { sakit } = await readOwn(db);

      expect(sakit).toMatchObject([{ status: "rawat_inap_rumah_sakit" }]);
    });
  });

  it("holds nothing of a student who no longer lives in a dorm", async () => {
    await inTestDatabase(async (db) => {
      const { ani, staff, addLeave, addStatus } = await setUp(db);
      await addLeave(ani, {});
      await addStatus(ani, {});
      const moved = await makeNonResident(
        db,
        staff,
        ani.studentId,
        "7990-10-12",
      );
      expect(moved.ok).toBe(true);

      expect(await readOwn(db)).toMatchObject({ izin: [], sakit: [] });
    });
  });

  it("leaves empty what the reader may not read", async () => {
    await inTestDatabase(async (db) => {
      const { ani, addLeave, addStatus } = await setUp(db);
      await addLeave(ani, {});
      await addStatus(ani, {});

      const onlyLeave = await readOwn(db, ["read_approved_dorm_leave"]);
      const onlyHealth = await readOwn(db, ["read_dorm_health_status"]);

      expect(onlyLeave.izin).toHaveLength(1);
      expect(onlyLeave.sakit).toEqual([]);
      expect(onlyHealth.izin).toEqual([]);
      expect(onlyHealth.sakit).toHaveLength(1);
    });
  });
});
