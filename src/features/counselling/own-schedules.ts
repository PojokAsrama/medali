import { and, desc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { versionOf } from "@/db/row-version";
import { accounts, counsellingSchedules } from "@/db/schema";
import { ACTIVE_STATUSES } from "@/mental-health/schedule-ids";
import { withTitle } from "./duty-list";
import { topicOf } from "./schedule-rules";

import type { OwnScheduleView } from "./schedule-view";

const chosen = alias(accounts, "chosen");

/**
 * The active requests and assignments of the signed-in student, the
 * newest first: always their own, never those of a student that was
 * sent. The story, "Dasar" and "Pesan pengirim" are not read, the
 * Konselor is named once a time is agreed, and their message shows only
 * with a time Konselor proposed or agreed. Nothing for an account
 * without the right.
 */
export async function readOwnSchedules(
  db: Database,
  actor: AccountForAccess,
): Promise<OwnScheduleView[]> {
  if (!may(actor.roles, "register_own_counselling")) return [];
  if (actor.studentId === null) return [];
  const rows = await db
    .select({
      id: counsellingSchedules.id,
      kind: counsellingSchedules.kind,
      status: counsellingSchedules.status,
      topic: counsellingSchedules.topic,
      day: counsellingSchedules.day,
      hour: counsellingSchedules.hour,
      way: counsellingSchedules.way,
      counsellorName: accounts.name,
      chosenName: chosen.name,
      chosenTitle: chosen.title,
      counsellorMessage: counsellingSchedules.counsellorMessage,
      changedAt: counsellingSchedules.changedAt,
    })
    .from(counsellingSchedules)
    .leftJoin(accounts, eq(accounts.id, counsellingSchedules.counsellorId))
    .leftJoin(chosen, eq(chosen.id, counsellingSchedules.chosenCounsellorId))
    .where(
      and(
        eq(counsellingSchedules.studentId, actor.studentId),
        inArray(counsellingSchedules.status, [...ACTIVE_STATUSES]),
      ),
    )
    .orderBy(desc(counsellingSchedules.createdAt));
  return rows.map(({ changedAt, chosenName, chosenTitle, ...row }) => {
    const hasKonselorTime =
      row.status === "proposed" || row.status === "scheduled";
    return {
      ...row,
      topic: topicOf(row.kind, row.topic),
      counsellorName: row.status === "scheduled" ? row.counsellorName : null,
      counsellorMessage: hasKonselorTime ? row.counsellorMessage : null,
      chosenCounsellorName:
        chosenName === null ? null : withTitle(chosenName, chosenTitle),
      version: versionOf(changedAt),
    };
  });
}
