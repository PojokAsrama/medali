/**
 * The groups "Pindahkan ke…" offers for a member of a group: every other
 * group of the draft, of any program studi or jalur.
 */
export function moveTargets<G extends { id: string }>(
  groups: G[],
  fromGroupId: string,
): G[] {
  if (!groups.some((group) => group.id === fromGroupId)) return [];
  return groups.filter((group) => group.id !== fromGroupId);
}
