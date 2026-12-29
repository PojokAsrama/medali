import shared from "@/ui/data-screen.module.css";
import { shownDay } from "@/ui/day";
import { groupName } from "@/ui/group-code";
import { groupProgramLabel } from "./group-program";
import { sexCounts } from "./sex-counts";
import type { DraftGroup } from "./stored-assignment";

/** The titles of the columns that `GroupFactCells` fills. */
export function GroupFactTitles() {
  return (
    <>
      <th>Kelompok</th>
      <th>Program studi</th>
      <th>Anggota</th>
    </>
  );
}

/**
 * The first cells of the row of a group: its name, its program studi, or
 * "Campuran" while it holds members of another, and how many members it
 * holds, putra and putri. No member is named here.
 */
export function GroupFactCells({ group }: { group: DraftGroup }) {
  const { male, female } = sexCounts(group.members);
  const size = group.members.length;
  return (
    <>
      <td data-title="Kelompok">
        <b>{groupName(group)}</b>
        {group.regroupedOn && (
          <small className={shared.detail}>
            <span className={shared.badge}>Kelompok lama</span> dirombak{" "}
            {shownDay(group.regroupedOn)}
          </small>
        )}
      </td>
      <td data-title="Program studi">{groupProgramLabel(group)}</td>
      <td data-title="Anggota">
        {size}
        <small className={shared.detail}>
          {male} putra, {female} putri
        </small>
      </td>
    </>
  );
}
