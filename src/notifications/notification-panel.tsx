import { cookies } from "next/headers";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { database } from "@/db/database";
import { currentDorm } from "@/features/dorm/current-dorm";
import { currentStage, readNotificationKeys } from "@/settings";
import { NotificationCard } from "./notification-card";
import { phoneCookieName } from "./phone-cookie";
import { findOwnPhone, readKindsOff } from "./phones";

/**
 * "Notifikasi di HP ini" of a student who lives in a dorm. Anyone else
 * gets nothing at all, and so does everyone while the keys are not set.
 */
export async function NotificationPanel({ account }: { account: Account }) {
  const keys = readNotificationKeys();
  if (keys === null) return null;
  if (!may(account.roles, "receive_own_notifications")) return null;
  if ((await currentDorm(account.studentId)) === null) return null;
  const token = (await cookies()).get(phoneCookieName(currentStage()))?.value;
  const [phone, kindsOff] = await Promise.all([
    findOwnPhone(database(), account.id, token),
    readKindsOff(database(), account.id),
  ]);
  return (
    <NotificationCard
      publicKey={keys.publicKey}
      isTurnedOn={phone !== null}
      kindsOff={kindsOff}
    />
  );
}
