import { inspect } from "node:util";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { connect, type Database } from "./connect";
import { faultCodeOf } from "./refusal";
import { accounts } from "./schema";
import { withTestDatabase } from "./test-database";
import { brokeUniqueRule } from "./unique-violation";

const inTestDatabase = withTestDatabase();

const MADE_UP_EMAIL = "contoh.uji@example.test";
const MADE_UP_NAME = "Nama Contoh Uji";

/** No database listens on this port. */
const UNREACHABLE_URL = "postgres://uji:uji@127.0.0.1:1/uji";

async function faultOf(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }
  throw new Error("The query did not fail.");
}

/** Everything a log could print of a fault, its causes included. */
function printed(fault: unknown): string {
  const parts = [inspect(fault, { depth: null, showHidden: true })];
  let current = fault;
  while (current instanceof Error) {
    parts.push(current.message, String(current.stack));
    current = current.cause;
  }
  return parts.join("\n");
}

async function faultOfSecondAccount(db: Database): Promise<unknown> {
  const account = { name: MADE_UP_NAME, email: MADE_UP_EMAIL };
  await db.insert(accounts).values(account);
  // Its own transaction, so the refused write does not end the check's.
  return faultOf(() =>
    db.transaction((tx) => tx.insert(accounts).values(account)),
  );
}

describe("a failed query", () => {
  it("is printed with its query and the database's code, without values", async () => {
    await inTestDatabase(async (db) => {
      const fault = await faultOfSecondAccount(db);
      const text = printed(fault);

      expect(text).toContain('insert into "accounts"');
      expect(text).toContain("$1");
      expect(text).toContain("duplicate key value");
      expect(faultCodeOf(fault)).toBe("23505");
      expect(brokeUniqueRule(fault, "accounts_email_in_use")).toBe(true);
      expect(text).not.toContain(MADE_UP_EMAIL);
      expect(text).not.toContain(MADE_UP_NAME);
    });
  });

  it("is printed without values when the database cannot be reached", async () => {
    const { db, close } = connect(UNREACHABLE_URL);
    try {
      const fault = await faultOf(() =>
        db.select().from(accounts).where(eq(accounts.email, MADE_UP_EMAIL)),
      );
      const text = printed(fault);

      expect(text).toContain('from "accounts"');
      expect(faultCodeOf(fault)).toBe("ECONNREFUSED");
      expect(text).not.toContain(MADE_UP_EMAIL);
    } finally {
      await close();
    }
  }, 20_000);
});
