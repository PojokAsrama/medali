import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { versionOf } from "@/db/row-version";
import { dormViolationTypeChanges, dormViolationTypes } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addViolationType,
  CODE_TAKEN,
  changeViolationType,
  NAME_TAKEN,
  NOT_ALLOWED_TO_MANAGE_TYPES,
  switchViolationType,
  TYPE_CHANGED_MEANWHILE,
  TYPE_NOT_FOUND,
} from "./save-violation-type";
import { addViolationActor } from "./test-violations";
import { NEEDS_POINTS } from "./violation-type-input";

const inTestDatabase = withTestDatabase();

const NAME = "Jenis Uji Simpan Jenis Pelanggaran";

const SENT = {
  code: "uji_simpan",
  name: NAME,
  level: "medium",
  points: "15",
  followUp: "upk",
};

function ki(db: Database) {
  return addViolationActor(db, "KI Uji Jenis", ["bam_compliance"]);
}

async function typeNamed(db: Database, name: string) {
  const [type] = await db
    .select()
    .from(dormViolationTypes)
    .where(eq(dormViolationTypes.name, name));
  if (!type) throw new Error("The type is not there.");
  return type;
}

function linesOf(db: Database, typeId: string) {
  return db
    .select()
    .from(dormViolationTypeChanges)
    .where(eq(dormViolationTypeChanges.typeId, typeId))
    .orderBy(asc(dormViolationTypeChanges.changedAt));
}

describe("addViolationType", () => {
  it.each(["bam_compliance", "bam_kabid_sisfo"] as RoleId[])(
    "lets %s add a type, on, with a line in the log",
    async (role) => {
      await inTestDatabase(async (db) => {
        const actor = await addViolationActor(db, "BAM Uji Jenis", [role]);

        const added = await addViolationType(db, actor, SENT);

        expect(added).toEqual({ ok: true, value: { name: NAME } });
        const type = await typeNamed(db, NAME);
        expect(type).toMatchObject({
          code: "uji_simpan",
          level: "medium",
          points: 15,
          followUp: "upk",
          active: true,
        });
        const lines = await linesOf(db, type.id);
        expect(lines).toHaveLength(1);
        expect(lines[0]).toMatchObject({
          changedBy: actor.id,
          action: "added",
          before: null,
          after: {
            code: "uji_simpan",
            name: NAME,
            level: "medium",
            points: 15,
            followUp: "upk",
            active: true,
          },
        });
      });
    },
  );

  it.each([
    "bam_bphk",
    "bam_spiritual",
    "dorm_manager",
    "head_of_unit",
    "student",
  ] as RoleId[])("refuses %s, and adds nothing", async (role) => {
    await inTestDatabase(async (db) => {
      const actor = await addViolationActor(db, "Bukan Pengelola Jenis", [
        role,
      ]);

      expect(await addViolationType(db, actor, SENT)).toEqual(
        NOT_ALLOWED_TO_MANAGE_TYPES,
      );
      const found = await db
        .select()
        .from(dormViolationTypes)
        .where(eq(dormViolationTypes.name, NAME));
      expect(found).toHaveLength(0);
    });
  });

  it("refuses a name another type has, so a form sent twice adds one", async () => {
    await inTestDatabase(async (db) => {
      const actor = await ki(db);

      await addViolationType(db, actor, SENT);

      expect(await addViolationType(db, actor, SENT)).toEqual(NAME_TAKEN);
      expect(
        await addViolationType(db, actor, {
          ...SENT,
          name: "Membawa hewan peliharaan",
        }),
      ).toEqual(NAME_TAKEN);
    });
  });

  it("refuses a Kode another type has", async () => {
    await inTestDatabase(async (db) => {
      const actor = await ki(db);

      expect(
        await addViolationType(db, actor, { ...SENT, code: "s_hewan" }),
      ).toEqual(CODE_TAKEN);
      const found = await db
        .select()
        .from(dormViolationTypes)
        .where(eq(dormViolationTypes.name, NAME));
      expect(found).toHaveLength(0);
    });
  });

  it("refuses what the form rules refuse", async () => {
    await inTestDatabase(async (db) => {
      const actor = await ki(db);

      expect(
        await addViolationType(db, actor, { ...SENT, points: "0" }),
      ).toEqual({ ok: false, error: NEEDS_POINTS });
    });
  });
});

describe("changeViolationType", () => {
  it("changes a type and keeps it before and after in the log", async () => {
    await inTestDatabase(async (db) => {
      const actor = await addViolationActor(db, "Sisfo Uji Jenis", [
        "bam_kabid_sisfo",
      ]);
      const before = await typeNamed(db, "Membawa hewan peliharaan");

      const changed = await changeViolationType(
        db,
        actor,
        before.id,
        versionOf(before.changedAt),
        {
          code: "s_hewan_baru",
          name: NAME,
          level: "heavy",
          points: "20",
          followUp: "upk",
        },
      );

      expect(changed).toEqual({ ok: true, value: { name: NAME } });
      const after = await typeNamed(db, NAME);
      expect(after).toMatchObject({
        id: before.id,
        code: "s_hewan_baru",
        level: "heavy",
        points: 20,
        followUp: "upk",
        position: before.position,
      });
      const lines = await linesOf(db, before.id);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({
        changedBy: actor.id,
        action: "changed",
        before: {
          code: "s_hewan",
          name: "Membawa hewan peliharaan",
          level: "medium",
          points: 15,
          followUp: "tks",
          active: true,
        },
        after: {
          code: "s_hewan_baru",
          name: NAME,
          level: "heavy",
          points: 20,
          followUp: "upk",
          active: true,
        },
      });
    });
  });

  it("refuses a form opened before another change, and changes nothing", async () => {
    await inTestDatabase(async (db) => {
      const actor = await ki(db);
      const type = await typeNamed(db, "Membawa hewan peliharaan");
      const opened = versionOf(type.changedAt);

      await changeViolationType(db, actor, type.id, opened, {
        ...SENT,
        code: type.code,
        name: "Membawa hewan peliharaan",
        points: "16",
      });
      const late = await changeViolationType(db, actor, type.id, opened, SENT);

      expect(late).toEqual(TYPE_CHANGED_MEANWHILE);
      expect((await typeNamed(db, "Membawa hewan peliharaan")).points).toBe(16);
    });
  });

  it("logs nothing when nothing changed", async () => {
    await inTestDatabase(async (db) => {
      const actor = await ki(db);
      const type = await typeNamed(db, "Membawa hewan peliharaan");

      const same = await changeViolationType(
        db,
        actor,
        type.id,
        versionOf(type.changedAt),
        {
          code: type.code,
          name: type.name,
          level: type.level,
          points: String(type.points),
          followUp: type.followUp,
        },
      );

      expect(same.ok).toBe(true);
      expect(await linesOf(db, type.id)).toHaveLength(0);
    });
  });

  it("refuses the name of another type, an unknown type, and a role without the right", async () => {
    await inTestDatabase(async (db) => {
      const actor = await ki(db);
      const type = await typeNamed(db, "Membawa hewan peliharaan");
      const version = versionOf(type.changedAt);
      const bphk = await addViolationActor(db, "BPHK Uji Jenis", ["bam_bphk"]);

      expect(
        await changeViolationType(db, actor, type.id, version, {
          ...SENT,
          name: "Membawa kendaraan tanpa izin",
        }),
      ).toEqual(NAME_TAKEN);
      expect(
        await changeViolationType(db, actor, type.id, version, {
          ...SENT,
          code: "s_kendaraan",
        }),
      ).toEqual(CODE_TAKEN);
      expect(
        await changeViolationType(
          db,
          actor,
          crypto.randomUUID(),
          version,
          SENT,
        ),
      ).toEqual(TYPE_NOT_FOUND);
      expect(
        await changeViolationType(db, bphk, type.id, version, SENT),
      ).toEqual(NOT_ALLOWED_TO_MANAGE_TYPES);
      expect((await typeNamed(db, "Membawa hewan peliharaan")).points).toBe(15);
    });
  });
});

describe("switchViolationType", () => {
  it("switches a type off and on again, with a line in the log for each", async () => {
    await inTestDatabase(async (db) => {
      const actor = await ki(db);
      const type = await typeNamed(db, "Membawa hewan peliharaan");

      expect((await switchViolationType(db, actor, type.id, false)).ok).toBe(
        true,
      );
      expect((await typeNamed(db, type.name)).active).toBe(false);
      expect((await switchViolationType(db, actor, type.id, true)).ok).toBe(
        true,
      );
      expect((await typeNamed(db, type.name)).active).toBe(true);
      const lines = await linesOf(db, type.id);
      expect(
        lines.map((line) => [
          line.action,
          line.before?.active,
          line.after.active,
        ]),
      ).toEqual([
        ["switched_off", true, false],
        ["switched_on", false, true],
      ]);
    });
  });

  it("logs a second press once", async () => {
    await inTestDatabase(async (db) => {
      const actor = await ki(db);
      const type = await typeNamed(db, "Membawa hewan peliharaan");

      await switchViolationType(db, actor, type.id, false);
      await switchViolationType(db, actor, type.id, false);

      expect(await linesOf(db, type.id)).toHaveLength(1);
    });
  });

  it.each(["bam_bphk", "dorm_manager", "student"] as RoleId[])(
    "refuses %s",
    async (role) => {
      await inTestDatabase(async (db) => {
        const actor = await addViolationActor(db, "Bukan Pengelola", [role]);
        const type = await typeNamed(db, "Membawa hewan peliharaan");

        expect(await switchViolationType(db, actor, type.id, false)).toEqual(
          NOT_ALLOWED_TO_MANAGE_TYPES,
        );
        expect((await typeNamed(db, type.name)).active).toBe(true);
      });
    },
  );
});
