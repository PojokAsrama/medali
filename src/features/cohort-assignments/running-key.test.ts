// Sample Tahun akademik of this file: 6038 to 6038.
import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import { parseDraftKey } from "./draft-change-input";
import { NO_RUNNING_PERIOD } from "./refusals";
import { readSentDraftKey } from "./running-key";
import { addTestPeriod } from "./test-records";

const inTestDatabase = withTestDatabase();

function formOf(stage: string): FormData {
  const form = new FormData();
  form.set("stage", stage);
  form.set("version", "2");
  form.set("round", "1");
  return form;
}

describe("readSentDraftKey", () => {
  it("takes the Tahapan and version sent, in the period that runs on the day", async () => {
    await inTestDatabase(async (db) => {
      const periodId = await addTestPeriod(db, 6038);

      const sent = await readSentDraftKey(db, formOf("3"), "6038-10-01");

      expect(sent).toEqual({ stage: "3", version: "2", round: "1", periodId });
      expect(parseDraftKey(sent)).toEqual({
        ok: true,
        value: { stage: 3, version: 2, round: 1, periodId },
      });
    });
  });

  it("is refused before the first period starts: no penetapan can be started", async () => {
    await inTestDatabase(async (db) => {
      await addTestPeriod(db, 6038);

      const sent = await readSentDraftKey(db, formOf("1"), "6038-07-01");

      expect(sent.periodId).toBe("");
      expect(parseDraftKey(sent)).toEqual(NO_RUNNING_PERIOD);
    });
  });
});
