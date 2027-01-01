/**
 * The kinds of notification a person can turn off one by one. Read in
 * the browser too, so nothing here may take from the database code.
 */
export const NOTIFICATION_KINDS = ["tomorrow_activities"] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const KIND_TITLES: Record<NotificationKind, string> = {
  tomorrow_activities: "Kegiatan besok",
};

export function isNotificationKind(sent: unknown): sent is NotificationKind {
  return NOTIFICATION_KINDS.some((kind) => kind === sent);
}
