import Link from "next/link";
import { stageName } from "@/academic-periods/stages";
import shared from "@/ui/data-screen.module.css";
import { PressableRow } from "@/ui/pressable-row";
import pressable from "@/ui/pressable-row.module.css";
import { stageAddress } from "./assignment-address";
import { NOT_FORMED_TITLE, STATUS_TITLES } from "./assignment-steps";
import styles from "./cohort-assignments.module.css";
import type { ListedStage } from "./cohort-rows";

function StageRow({ row, isChosen }: { row: ListedStage; isChosen: boolean }) {
  const address = stageAddress(row.stage);
  return (
    <PressableRow address={address} opens="page">
      <td data-title="Tahapan">
        <Link
          href={address}
          className={pressable.open}
          aria-current={isChosen ? "true" : undefined}
        >
          <b>{stageName(row.stage)}</b>
        </Link>
      </td>
      <td data-title="Mahasiswa aktif">
        {row.students.toLocaleString("id-ID")}
      </td>
      <td data-title="Status penetapan">
        {row.status === null ? (
          <span className={styles.sub}>{NOT_FORMED_TITLE}</span>
        ) : (
          <span className={shared.badge}>{STATUS_TITLES[row.status]}</span>
        )}
      </td>
    </PressableRow>
  );
}

/** The "Tahapan" list. Pressing a row chooses that Tahapan. */
export function StageTable({
  rows,
  chosenStage,
}: {
  rows: ListedStage[];
  chosenStage: number | null;
}) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked} ${styles.cohorts}`}>
        <thead>
          <tr>
            <th>Tahapan</th>
            <th>Mahasiswa aktif</th>
            <th>Status penetapan</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <StageRow
              key={row.stage}
              row={row}
              isChosen={row.stage === chosenStage}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
