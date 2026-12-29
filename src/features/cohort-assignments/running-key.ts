import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { Database } from "@/db/connect";
import { text } from "@/ui/form-data";
import type { SentDraftKey } from "./draft-change-input";

/**
 * Which draft a change is for: the Tahapan, the round and the version the
 * form sends, in the academic period that runs today, read here and never
 * taken from the browser. The period is empty while none runs. The day
 * is today on campus unless a check names one.
 */
export async function readSentDraftKey(
  db: Database,
  form: FormData,
  day?: string,
): Promise<SentDraftKey> {
  const period = await readRunningPeriod(db, day);
  return {
    stage: text(form, "stage"),
    version: text(form, "version"),
    round: text(form, "round"),
    periodId: period?.id ?? "",
  };
}
