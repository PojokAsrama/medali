// Sample NIMs of this file: 9990090200 to 9990090299.

import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { dormViolations } from "@/db/schema";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import { ALREADY_REMOVED } from "./removal-messages";
import { removeViolation } from "./remove-violation";
import {
  addViolationActor,
  addViolationSetting,
  linesOf,
} from "./test-violations";
import { addTestViolations } from "./test-warnings";

/*
 * Two presses at the same moment need two connections that both see the
 * saved rows. So these checks have a database of their own, dropped at
 * the end.
 */
const own = withOwnTestDatabase("penghapusan");

// 10:00 on campus on 5 October 2026.
const NOW = new Date("2026-10-05T03:00:00Z");

describe("Hapus (salah input) pressed twice at the same moment", () => {
  it("removes the violation once with one line in the log: the second waits, then is told it is removed", async () => {
    const setting = await addViolationSetting(
      own.db,
      2026,
      "Prodi Uji Hapus Sekaligus",
      ["9990090201", "9990090202", "9990090203", "9990090204", "9990090205"],
    );
    const ani = setting.residents[0] ?? "";
    const bam = await addViolationActor(own.db, "BAM Uji Hapus", ["bam_bphk"]);
    const ki = await addViolationActor(own.db, "BAM KI Uji Hapus", [
      "bam_compliance",
    ]);
    const [first = ""] = await addTestViolations(
      own.db,
      ani,
      bam.id,
      1,
      "2026-10-01",
    );
    const sent = { violationId: first, reason: "Salah memilih mahasiswa." };

    const both = await own.atOnce(
      (db) => removeViolation(db, ki, sent, NOW),
      (db) => removeViolation(db, ki, sent, NOW),
    );

    expect(both.sooner).toEqual({ ok: true, value: "2026-10-01" });
    expect(both.later).toEqual(ALREADY_REMOVED);
    const kept = await own.db
      .select({ removedAt: dormViolations.removedAt })
      .from(dormViolations)
      .where(eq(dormViolations.id, first));
    expect(kept).toEqual([{ removedAt: NOW }]);
    const lines = await linesOf(own.db, first);
    expect(lines.map((line) => line.action)).toEqual(["removed"]);
  });
});
