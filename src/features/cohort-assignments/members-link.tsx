import Link from "next/link";
import shared from "@/ui/data-screen.module.css";
import { stageAddress } from "./assignment-address";
import type { ShownKey } from "./draft-change-input";

/**
 * "Anggota" in the row of a group: opens the members of the group under
 * its row, and reads "Tutup" while they are open.
 */
export function MembersLink({
  shown,
  groupId,
  isOpen,
}: {
  shown: Pick<ShownKey, "stage" | "round">;
  groupId: string;
  isOpen: boolean;
}) {
  const address = stageAddress(
    shown.stage,
    isOpen ? null : groupId,
    shown.round,
  );
  return (
    <Link href={address} scroll={false} className={shared.link}>
      {isOpen ? "Tutup" : "Anggota"}
    </Link>
  );
}
