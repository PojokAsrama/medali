import { type SQL, type SQLWrapper, sql } from "drizzle-orm";
import { MEDALI_VALUES } from "@/ui/medali-values";
import {
  BRONZE_FROM,
  GOLD_FROM,
  type Predicate,
  SILVER_FROM,
} from "./assessment-score";

/**
 * The lowest total of six scores whose Rerata, shown to two decimals,
 * reaches `rerata`: a total of 509.97 gives 84.995, shown as 85.00, and
 * 509.96 gives 84.99. Given as a text, so the database reads it exactly.
 */
export function lowestTotal(rerata: number): string {
  const hundredths = (rerata * 100 - 0.5) * MEDALI_VALUES.length;
  return (hundredths / 100).toFixed(2);
}

/**
 * The predikat of the total of six scores, as the database asks it, so a
 * long list is filtered and paged there. The same rule as `predicateOf`,
 * which the checks confirm.
 */
export function predicateSql(total: SQLWrapper): SQL<Predicate> {
  return sql<Predicate>`(case when ${total} >= ${lowestTotal(GOLD_FROM)}::numeric then ${"gold"} when ${total} >= ${lowestTotal(SILVER_FROM)}::numeric then ${"silver"} when ${total} >= ${lowestTotal(BRONZE_FROM)}::numeric then ${"bronze"} else ${"guidance"} end)`;
}
