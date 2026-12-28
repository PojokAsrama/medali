"use client";

import { useState } from "react";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { groupName } from "@/ui/group-code";
import { mentorLabel } from "@/ui/mentor-label";
import { chooseOldGroupsAction } from "./actions";
import { changeForm } from "./change-form";
import styles from "./cohort-assignments.module.css";
import type { ShownKey } from "./draft-change-input";
import type { GroupToRegroup } from "./old-groups";
import { LAST_MEETINGS, sentChoice } from "./old-groups-input";
import { useChangeAnswer, useOneSave } from "./one-save";

/** The last meeting of each group that is ticked, by the id of the group. */
type Ticked = Record<string, number>;

function tickedOf(groups: readonly GroupToRegroup[]): Ticked {
  const ticked: Ticked = {};
  for (const { id, lastMeeting } of groups) {
    if (lastMeeting !== null) ticked[id] = lastMeeting;
  }
  return ticked;
}

function meetingWords(number: number): string {
  return number === 0 ? "Belum ada pertemuan" : `Pertemuan ${number}`;
}

function GroupRow({
  group,
  lastMeeting,
  isOff,
  onChange,
}: {
  group: GroupToRegroup;
  /** Null while the group is not ticked. */
  lastMeeting: number | null;
  isOff: boolean;
  onChange: (lastMeeting: number | null) => void;
}) {
  const name = groupName(group);
  const isTicked = lastMeeting !== null;
  return (
    <tr>
      <td data-title="Kelompok">
        <label className={shared.role}>
          <input
            type="checkbox"
            checked={isTicked}
            disabled={isOff}
            onChange={() => onChange(isTicked ? null : group.savedMeeting)}
          />
          <b>{name}</b>
        </label>
      </td>
      <td data-title="Program studi">{group.programName}</td>
      <td data-title="Pengasuh">
        {group.mentor ? mentorLabel(group.mentor) : "-"}
      </td>
      <td data-title="Anggota">{group.members}</td>
      <td data-title="Pertemuan terakhir dengan pengasuh lama">
        <select
          className={shared.input}
          aria-label={`Pertemuan terakhir ${name} dengan pengasuh lama`}
          value={lastMeeting ?? group.savedMeeting}
          disabled={isOff || !isTicked}
          onChange={(event) => onChange(Number(event.target.value))}
        >
          {LAST_MEETINGS.filter((one) => one >= group.savedMeeting).map(
            (number) => (
              <option key={number} value={number}>
                {meetingWords(number)}
              </option>
            ),
          )}
        </select>
      </td>
    </tr>
  );
}

/**
 * "1. Pilih kelompok yang dirombak": each group in force of the Tahapan
 * with a tick, and for a ticked one the last meeting that stays with its
 * mentor. Nothing changes for the groups when it is saved.
 */
export function OldGroupsForm({
  shown,
  groups,
}: {
  /** The regrouping the form is shown with, at version 0 while it is new. */
  shown: ShownKey;
  groups: GroupToRegroup[];
}) {
  const { isSaving, save } = useOneSave();
  const [state, sendChange] = useChangeAnswer(chooseOldGroupsAction);
  const saved = tickedOf(groups);
  const [ticked, setTicked] = useState(saved);
  const [held, setHeld] = useState(saved);

  // When the saved choice comes back different, another save made it: the
  // form shows that one, or the next save would undo it unseen.
  if (JSON.stringify(held) !== JSON.stringify(saved)) {
    setHeld(saved);
    setTicked(saved);
  }

  const isNoneTicked = Object.keys(ticked).length === 0;
  const hasSaved = Object.keys(saved).length > 0;

  function change(groupId: string, lastMeeting: number | null) {
    const { [groupId]: _, ...others } = ticked;
    setTicked(
      lastMeeting === null ? others : { ...others, [groupId]: lastMeeting },
    );
  }

  function send() {
    const form = changeForm(shown);
    for (const [groupId, lastMeeting] of Object.entries(ticked)) {
      form.append("choices", sentChoice({ groupId, lastMeeting }));
    }
    save(() => sendChange(form));
  }

  return (
    <>
      <div className={shared.tableWrap}>
        <table
          className={`${shared.table} ${shared.stacked} ${shared.titlesAbove}`}
        >
          <thead>
            <tr>
              <th>Kelompok</th>
              <th>Program studi</th>
              <th>Pengasuh</th>
              <th>Anggota</th>
              <th>Pertemuan terakhir dengan pengasuh lama</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <GroupRow
                key={group.id}
                group={group}
                lastMeeting={ticked[group.id] ?? null}
                isOff={isSaving}
                onChange={(lastMeeting) => change(group.id, lastMeeting)}
              />
            ))}
          </tbody>
        </table>
      </div>
      {isNoneTicked && hasSaved && (
        <p className={styles.held} role="status">
          Tidak ada kelompok yang dicentang. Jika disimpan, perombakan ini
          dikosongkan dan kelompok barunya tidak punya anggota lagi.
        </p>
      )}
      <div className={shared.actions}>
        <button
          type="button"
          className={shared.button}
          disabled={isSaving || (isNoneTicked && !hasSaved)}
          onClick={send}
        >
          {isSaving ? "Menyimpan…" : "Simpan pilihan"}
        </button>
      </div>
      <FormMessage state={state} />
    </>
  );
}
