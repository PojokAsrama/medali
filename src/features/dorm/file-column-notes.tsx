import { Fragment } from "react";
import { MAX_FILE_ROWS } from "@/files/csv-file";
import styles from "@/ui/file-upload.module.css";

/** What one row of a file of BAM vercel is, its columns, and the limits. */
export function FileColumnNotes({
  row,
  columns,
  note,
}: {
  row: string;
  columns: readonly { title: string }[];
  note: string;
}) {
  return (
    <p className={styles.uploadNote}>
      {row} Kolom:{" "}
      {columns.map(({ title }, place) => (
        <Fragment key={title}>
          {place > 0 && ", "}
          <b>{title}</b>
        </Fragment>
      ))}
      . {note} Satu berkas paling banyak {MAX_FILE_ROWS.toLocaleString("id-ID")}{" "}
      baris dan 1 MB.
    </p>
  );
}
