import { vi } from "vitest";
import type { Database } from "@/db/connect";

/**
 * Only the dorm rule asks for the choice made by hand, under this name,
 * so a question to the database that holds it works the rule out.
 */
const DORM_RULE = "hand_choice";

/**
 * How many questions to the database work out the dorm rule while
 * `read` runs, those asked in a transaction too: each has a session of
 * its own, so all sessions are watched.
 */
export async function countDormRuleQuestions(
  db: Database,
  read: () => Promise<unknown>,
): Promise<number> {
  const sessions: typeof db._.session = Object.getPrototypeOf(db._.session);
  const asked = vi.spyOn(sessions, "prepareQuery");
  try {
    await read();
    return asked.mock.calls.filter(([query]) => query.sql.includes(DORM_RULE))
      .length;
  } finally {
    asked.mockRestore();
  }
}
