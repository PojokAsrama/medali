import type { ReactNode } from "react";
import shared from "@/ui/data-screen.module.css";
import styles from "@/ui/file-upload.module.css";
import { toneBadge } from "@/ui/tone-badge";
import type { SchedulePreview, ScheduleResult } from "./schedule-file-preview";

const RESULTS = {
  new: ["Baru", "good"],
  changed: ["Diubah", "warning"],
  same: ["Tidak berubah", "plain"],
  skipped: ["Dilewati", "bad"],
} as const satisfies Record<ScheduleResult, readonly [string, string]>;

function shown(amount: number): string {
  return amount.toLocaleString("id-ID");
}

/**
 * What a picked schedule file would do with each of its activities,
 * before anything is saved. `children` are the buttons, shown only when
 * there is something to save.
 */
export function SchedulePreviewView({
  name,
  preview,
  children,
}: {
  name: string;
  preview: SchedulePreview;
  children: ReactNode;
}) {
  const { counts, ready, rows } = preview;
  return (
    <>
      <p
        className={
          counts.skipped > 0
            ? `${styles.fileResult} ${styles.fileWarn}`
            : styles.fileResult
        }
        role="status"
      >
        <b>{name}</b>: {shown(counts.new)} baru, {shown(counts.changed)} diubah,{" "}
        {shown(counts.same)} tidak berubah, {shown(counts.skipped)} dilewati.
        {ready === 0 && " Tidak ada yang perlu disimpan."}
      </p>
      <div className={shared.tableWrap}>
        <table className={shared.table}>
          <thead>
            <tr>
              <th>Baris</th>
              <th>Kegiatan</th>
              <th>Hasil</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ row, code, name: activity, result, lines }) => {
              const [words, tone] = RESULTS[result];
              return (
                <tr key={row}>
                  <td>{shown(row)}</td>
                  <td>
                    <b className={shared.typed}>{activity || "-"}</b>
                    <span className={`${shared.detail} ${shared.typed}`}>
                      {code || "-"}
                    </span>
                  </td>
                  <td>
                    <span className={toneBadge(tone)}>{words}</span>
                  </td>
                  <td>
                    {lines.length === 0
                      ? "-"
                      : lines.map((line) => (
                          <span
                            key={line}
                            className={`${shared.detail} ${shared.typed}`}
                          >
                            {line}
                          </span>
                        ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {ready > 0 && <div className={shared.actions}>{children}</div>}
    </>
  );
}
