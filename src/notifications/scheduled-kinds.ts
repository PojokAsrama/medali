import { TOMORROW_NOTICE } from "@/features/dorm/tomorrow-notice";
import type { ScheduledKind } from "./send-due";

/** Every kind that is sent at an hour of the day. */
export const SCHEDULED_KINDS: readonly ScheduledKind[] = [TOMORROW_NOTICE];
