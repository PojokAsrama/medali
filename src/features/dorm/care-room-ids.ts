/*
 * The fixed facts of "Ruang perawatan", the isolation and difabel rooms
 * a resident in Isolasi Asrama is cared for in. Read by the screen parts
 * in the browser and by the table definitions, so nothing here may take
 * from the database code.
 */

/** Isolasi and Difabel, in the order they are offered. */
export const CARE_ROOM_KINDS = ["isolation", "accessible"] as const;

export type CareRoomKind = (typeof CARE_ROOM_KINDS)[number];

export const CARE_ROOM_KIND_WORDS: Record<CareRoomKind, string> = {
  isolation: "Isolasi",
  accessible: "Difabel",
};

export const CARE_ROOM_NAME_MAX = 40;

/** A room as the screens name it. */
export interface CareRoom {
  id: string;
  name: string;
  kind: CareRoomKind;
}

export function isCareRoomKind(sent: string): sent is CareRoomKind {
  return (CARE_ROOM_KINDS as readonly string[]).includes(sent);
}

/** A room with its kind, such as "Ruang Melati (Difabel)". */
export function careRoomWords(room: Omit<CareRoom, "id">): string {
  return `${room.name} (${CARE_ROOM_KIND_WORDS[room.kind]})`;
}
