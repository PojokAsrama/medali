// Sample Tahun akademik of this file: 7821 to 7821.
// Sample NIMs of this file: 9990091700 to 9990091799.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  dormAttendanceMarks,
  dormViolations,
  dormViolationTypes,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { cancelViolation } from "./cancel-violation";
import { OWN_RECORD } from "./own-record";
import { scheduleViolationProposals } from "./schedule-violation-proposals";
import {
  addProposalSetting,
  at,
  type ProposalSetting,
  switchTypeOff,
} from "./test-proposals";
import { EVERYONE } from "./test-records";
import { addViolationActor, linesOf, violationsUnder } from "./test-violations";
import { ALREADY_RECORDED } from "./violation-file";
import { previewViolationFile } from "./violation-file-check";
import {
  LIST_ALREADY_SENT,
  NOT_ALLOWED_TO_SCHEDULE,
  PROPOSALS_CHANGED,
} from "./violation-messages";
import { proposalKey, type SentSchedule } from "./violation-proposal-input";
import { readViolationProposals } from "./violation-proposals";

const inTestDatabase = withTestDatabase();

const DAY = "7821-10-12";
// An hour after the Apel started, and before 19.45.
const NOW = at(DAY, "19:00");

function setUp(db: Database): Promise<ProposalSetting> {
  return addProposalSetting(db, 7821, "Prodi Uji Jadwalkan Usulan", [
    "9990091701",
    "9990091702",
    "9990091703",
    "9990091704",
    "9990091705",
  ]);
}

function actorAs(
  db: Database,
  role: RoleId = "bam_compliance",
  studentId: string | null = null,
) {
  return addViolationActor(db, "Akun Uji Jadwalkan", [role], studentId);
}

/** "Jadwalkan" as sent, with a tick for each of the students. */
function sentFor(
  setting: ProposalSetting,
  studentIds: string[],
  more: Partial<SentSchedule> = {},
): SentSchedule {
  const { countId } = setting;
  return {
    picks: studentIds.map((studentId) => proposalKey({ countId, studentId })),
    punishment: "warning",
    otherPunishment: "",
    ...more,
  };
}

async function proposedNow(db: Database, now = NOW): Promise<string[]> {
  const { rows } = await readViolationProposals(db, EVERYONE, now, 1);
  return rows.map((row) => row.studentId);
}

function allViolations(db: Database) {
  return db.select().from(dormViolations);
}

describe("scheduleViolationProposals", () => {
  it("has a later violation file skip the absence it scheduled", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db);
      await scheduleViolationProposals(
        db,
        actor,
        crypto.randomUUID(),
        sentFor(setting, [setting.ani]),
        NOW,
      );
      const [type] = await db
        .select({ code: dormViolationTypes.code })
        .from(dormViolationTypes)
        .where(eq(dormViolationTypes.id, setting.lateTypeId));
      const file = {
        name: "pelanggaran-harian.csv",
        bytes: new TextEncoder().encode(
          [
            "id_bam,nim,kode_jenis,tanggal,diumumkan,poin,tindak_lanjut",
            `L-usulan-1,9990091701,${type?.code},${DAY},${DAY} 19:30,1,TKS`,
          ].join("\n"),
        ),
      };

      const preview = await previewViolationFile(db, actor, file, NOW);

      expect(preview.ok && preview.value.firstSkipped).toMatchObject([
        { reason: ALREADY_RECORDED },
      ]);
    });
  });

  it.each(["bam_compliance", "bam_kabid_sisfo"] as const)(
    "lets %s make a violation of each ticked mark, with the type of the activity, its points and a line in the log, announced at 19.45",
    async (role) => {
      await inTestDatabase(async (db) => {
        const setting = await setUp(db);
        const actor = await actorAs(db, role);
        const key = crypto.randomUUID();
        const announcedAt = at(DAY, "19:45");

        const answer = await scheduleViolationProposals(
          db,
          actor,
          key,
          sentFor(setting, [setting.ani, setting.bea], {
            punishment: "other",
            otherPunishment: "Menyapu aula",
          }),
          NOW,
        );

        expect(answer).toEqual({ ok: true, value: { count: 2, announcedAt } });
        const kept = await violationsUnder(db, key);
        const ofBoth = {
          attendanceCountId: setting.countId,
          dorm: "cipta_bakti",
          day: DAY,
          punishment: "other",
          otherPunishment: "Menyapu aula",
          announcedAt,
          enteredBy: actor.id,
          enteredAt: NOW,
          cancelledAt: null,
        };
        expect(kept).toHaveLength(2);
        expect(kept).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              ...ofBoth,
              studentId: setting.ani,
              typeId: setting.lateTypeId,
              reason: "Terlambat Prodi Uji Jadwalkan Usulan",
              points: 1,
            }),
            expect.objectContaining({
              ...ofBoth,
              studentId: setting.bea,
              typeId: setting.absentTypeId,
              reason: "Tidak hadir Prodi Uji Jadwalkan Usulan",
              points: 5,
            }),
          ]),
        );
        for (const row of kept) {
          const lines = await linesOf(db, row.id);
          expect(lines.map((line) => [line.action, line.changedBy])).toEqual([
            ["entered", actor.id],
          ]);
        }
        expect(await proposedNow(db)).toEqual([]);
      });
    },
  );

  it("leaves a proposal that is not ticked: no violation, no points, and still offered", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db);

      const sent = sentFor(setting, [setting.ani]);
      const key = crypto.randomUUID();
      await scheduleViolationProposals(db, actor, key, sent, NOW);

      const kept = await allViolations(db);
      expect(kept.map((row) => row.studentId)).toEqual([setting.ani]);
      expect(await proposedNow(db)).toEqual([setting.bea]);
    });
  });

  it.each([
    ["19:45", DAY],
    ["19:46", daysAfter(DAY, 1)],
  ])("announces a press at %s at 19.45 of %s", async (time, announcedOn) => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db);

      const answer = await scheduleViolationProposals(
        db,
        actor,
        crypto.randomUUID(),
        sentFor(setting, [setting.ani]),
        at(DAY, time),
      );

      const announcedAt = at(announcedOn, "19:45");
      expect(answer).toEqual({ ok: true, value: { count: 1, announcedAt } });
    });
  });

  it.each([
    "bam_bphk",
    "bam_spiritual",
    "dorm_manager",
    "head_of_unit",
    "student",
  ] as const)("refuses %s", async (role) => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db, role);

      const answer = await scheduleViolationProposals(
        db,
        actor,
        crypto.randomUUID(),
        sentFor(setting, [setting.ani]),
        NOW,
      );

      expect(answer).toEqual(NOT_ALLOWED_TO_SCHEDULE);
      expect(await allViolations(db)).toEqual([]);
    });
  });

  it("refuses every tick when one is hand-made: Hadir, Mandi wajib, in no dorm, or of a count that is not there", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db);
      const { ani, cici, dodi, outsider } = setting;
      const good = proposalKey({ countId: setting.countId, studentId: ani });
      const elsewhere = proposalKey({
        countId: crypto.randomUUID(),
        studentId: ani,
      });
      const made = [
        ...[cici, dodi, outsider].map((id) => sentFor(setting, [ani, id])),
        sentFor(setting, [], { picks: [good, elsewhere] }),
      ];

      for (const sent of made) {
        const key = crypto.randomUUID();
        expect(
          await scheduleViolationProposals(db, actor, key, sent, NOW),
        ).toEqual(PROPOSALS_CHANGED);
      }
      expect(await allViolations(db)).toEqual([]);
    });
  });

  it("refuses a tick sent before the 60 minutes are over, or with its type switched off since", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db);
      const press = (now: Date) =>
        scheduleViolationProposals(
          db,
          actor,
          crypto.randomUUID(),
          sentFor(setting, [setting.ani]),
          now,
        );

      expect(await press(at(DAY, "18:59"))).toEqual(PROPOSALS_CHANGED);
      await switchTypeOff(db, setting.lateTypeId);
      expect(await press(NOW)).toEqual(PROPOSALS_CHANGED);
      expect(await allViolations(db)).toEqual([]);
    });
  });

  it("refuses a resident who also holds the role on their own mark", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db, "bam_compliance", setting.ani);
      const press = (studentIds: string[]) =>
        scheduleViolationProposals(
          db,
          actor,
          crypto.randomUUID(),
          sentFor(setting, studentIds),
          NOW,
        );

      expect(await press([setting.ani, setting.bea])).toEqual(OWN_RECORD);
      expect(await allViolations(db)).toEqual([]);
      expect((await press([setting.bea])).ok).toBe(true);
    });
  });

  it("answers a second press as the first, and refuses its key with other ticks, another Jenis hukuman or by another account", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db);
      const other = await actorAs(db, "bam_kabid_sisfo");
      const key = crypto.randomUUID();
      const sent = sentFor(setting, [setting.ani]);

      const first = await scheduleViolationProposals(db, actor, key, sent, NOW);
      // The second press lands after 19.45, and is still the first one.
      const late = at(DAY, "19:50");
      expect(
        await scheduleViolationProposals(db, actor, key, sent, late),
      ).toEqual(first);

      const both = sentFor(setting, [setting.ani, setting.bea]);
      const harsher = { ...sent, punishment: "tks" };
      for (const [by, changed] of [
        [actor, both],
        [actor, harsher],
        [other, sent],
      ] as const) {
        expect(
          await scheduleViolationProposals(db, by, key, changed, NOW),
        ).toEqual(LIST_ALREADY_SENT);
      }
      expect(await allViolations(db)).toHaveLength(1);
    });
  });

  it("refuses a mark another account has scheduled, and takes it again once that is cancelled", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db);
      const key = crypto.randomUUID();
      const sent = sentFor(setting, [setting.ani]);
      const press = (id: string) =>
        scheduleViolationProposals(db, actor, id, sent, NOW);

      expect((await press(key)).ok).toBe(true);
      expect(await press(crypto.randomUUID())).toEqual(PROPOSALS_CHANGED);

      const [kept] = await violationsUnder(db, key);
      const cancelled = await cancelViolation(
        db,
        actor,
        kept?.id ?? "",
        at(DAY, "19:30"),
      );
      expect(cancelled.ok).toBe(true);
      expect((await press(crypto.randomUUID())).ok).toBe(true);
      expect(await allViolations(db)).toHaveLength(2);
    });
  });

  it("keeps a scheduled violation, with its points, when its floor or its type changes after it", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const actor = await actorAs(db);
      const key = crypto.randomUUID();
      const sent = sentFor(setting, [setting.ani]);
      await scheduleViolationProposals(db, actor, key, sent, NOW);

      await db
        .update(dormAttendanceMarks)
        .set({ reason: null, isAbsent: false })
        .where(eq(dormAttendanceMarks.studentId, setting.ani));
      await db
        .update(dormViolationTypes)
        .set({ points: 9 })
        .where(eq(dormViolationTypes.id, setting.lateTypeId));

      expect(await violationsUnder(db, key)).toMatchObject([
        { studentId: setting.ani, points: 1, cancelledAt: null },
      ]);
      expect(await proposedNow(db)).toEqual([setting.bea]);
    });
  });
});
