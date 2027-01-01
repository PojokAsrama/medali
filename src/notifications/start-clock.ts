import { setTimeout as wait } from "node:timers/promises";
import { database } from "@/db/database";
import {
  currentStage,
  readNotificationKeys,
  SETTING_NAMES,
  type SettingsEnv,
  type Stage,
} from "@/settings";
import { pushSender } from "./push-sender";
import { SCHEDULED_KINDS } from "./scheduled-kinds";
import { clearOldSends, sendDue } from "./send-due";

const MINUTE_MS = 60 * 1000;

/**
 * Whether the app runs all the time here. At Vercel its copies come and
 * go, so nothing would look at the clock.
 */
export function keepsRunning(stage: Stage): boolean {
  return stage !== "pr-preview" && stage !== "main-preview";
}

/** Whether keys were filled in, usable or not. */
export function hasSomeNotificationKey(env: SettingsEnv): boolean {
  return SETTING_NAMES.some(
    (name) => name.startsWith("NOTIFICATION_") && Boolean(env[name]),
  );
}

/**
 * Looks every minute whether notifications are to be sent, for as long
 * as the app runs. A round that takes longer than a minute is waited for.
 */
export function startNotificationClock(): void {
  if (!keepsRunning(currentStage())) return;
  const keys = readNotificationKeys();
  if (keys === null && hasSomeNotificationKey(process.env)) {
    console.error(
      "Notifications are off: NOTIFICATION_PUBLIC_KEY and NOTIFICATION_PRIVATE_KEY must be the two keys that were made together.",
    );
  }
  const now = () => new Date();
  const tools = keys && { send: pushSender(keys), now, wait };
  let isSending = false;
  async function look(): Promise<void> {
    if (isSending) return;
    isSending = true;
    try {
      // Also without keys: what was noted before is kept for 30 days.
      await clearOldSends(database(), now());
      if (tools) await sendDue(database(), SCHEDULED_KINDS, tools);
    } catch (error) {
      console.error("Notifications were not sent; tried again.", error);
    } finally {
      isSending = false;
    }
  }
  setInterval(look, MINUTE_MS).unref();
}
