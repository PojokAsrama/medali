import { DrizzleQueryError } from "drizzle-orm";
import { PgPreparedQuery } from "drizzle-orm/pg-core";

/**
 * What of a database's own fault is kept: its message and the names and
 * codes the app reads. Its "detail", "where" and the query's values may
 * hold what someone typed, so they are left behind.
 */
const KEPT = [
  "code",
  "severity",
  "constraint_name",
  "table_name",
  "column_name",
] as const;

function valuelessCause(cause: unknown): Error | undefined {
  if (!(cause instanceof Error)) return undefined;
  const inner = valuelessCause(cause.cause);
  const kept = new Error(cause.message, inner && { cause: inner });
  kept.name = cause.name;
  if (cause.stack !== undefined) kept.stack = cause.stack;
  const fields: Record<string, unknown> = { ...cause };
  for (const key of KEPT) {
    if (key in fields) Object.assign(kept, { [key]: fields[key] });
  }
  return kept;
}

/**
 * A failed query's fault, with its query but without the values given to
 * it, so that a log never shows an email, a name or a sign-in code.
 */
export function valuelessFault(error: unknown): unknown {
  if (!(error instanceof DrizzleQueryError)) return error;
  const cause = valuelessCause(error.cause);
  return new Error(`Failed query: ${error.query}`, cause && { cause });
}

type RunQuery = (
  this: unknown,
  queryString: string,
  params: unknown[],
  query: () => Promise<unknown>,
) => Promise<unknown>;

/**
 * Every query of every connection passes through this one step of the
 * database library, so a fault is made valueless there, before any page,
 * action or log can hold it.
 */
export function leaveValuesOutOfFaults(): void {
  const step = PgPreparedQuery.prototype as unknown as {
    queryWithCache: RunQuery;
  };
  const run = step.queryWithCache;
  step.queryWithCache = async function (queryString, params, query) {
    try {
      return await run.call(this, queryString, params, query);
    } catch (error) {
      throw valuelessFault(error);
    }
  };
}
