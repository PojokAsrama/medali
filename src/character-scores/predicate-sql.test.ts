import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import {
  predicateOf,
  rerataFromTotal,
  SCORE_MAX,
  SCORE_MIN,
} from "./assessment-score";
import { predicateSql } from "./predicate-sql";

const inTestDatabase = withTestDatabase();

describe("predicateSql", () => {
  it("gives every total of six scores with two decimals the predikat the server gives its Rerata", async () => {
    await inTestDatabase(async (db) => {
      const lowest = SCORE_MIN * 6 * 100;
      const highest = SCORE_MAX * 6 * 100;
      const total = sql`(given.hundredths::numeric / 100)`;
      const rows = await db.execute<{ hundredths: number; predicate: string }>(
        sql`select given.hundredths, ${predicateSql(total)} as predicate from generate_series(${lowest}::integer, ${highest}::integer) as given(hundredths) order by given.hundredths`,
      );

      expect(rows.length).toBe(highest - lowest + 1);
      for (const row of rows) {
        const expected = predicateOf(rerataFromTotal(row.hundredths / 100));
        expect(row.predicate, `total ${row.hundredths / 100}`).toBe(expected);
      }
      const kinds = new Set(rows.map((row) => row.predicate));
      expect(kinds.size).toBe(4);
    });
  });

  it("gives Emas to a total of 509,97, a Rerata of 85,00, and Perak to 509,96", async () => {
    await inTestDatabase(async (db) => {
      const rows = await db.execute<{ predicate: string }>(
        sql`select ${predicateSql(sql`given.total`)} as predicate from (values (509.97::numeric), (509.96::numeric)) as given(total)`,
      );

      expect(rows.map((row) => row.predicate)).toEqual(["gold", "silver"]);
    });
  });
});
