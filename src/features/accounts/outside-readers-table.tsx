import {
  OUTSIDE_READ_TITLES,
  OUTSIDE_READER_IDS,
  OUTSIDE_READERS,
} from "@/auth/outside-readers";
import styles from "@/ui/data-screen.module.css";

/** What each app outside MEDALI may read, from the one list of it. */
export function OutsideReadersTable() {
  return (
    <table
      className={`${styles.table} ${styles.stacked} ${styles.titlesAbove}`}
    >
      <thead>
        <tr>
          <th>Aplikasi</th>
          <th>Yang boleh dibaca</th>
        </tr>
      </thead>
      <tbody>
        {OUTSIDE_READER_IDS.map((reader) => (
          <tr key={reader}>
            <td className={styles.rowHeading} data-title="Aplikasi">
              <b>{OUTSIDE_READERS[reader].title}</b>
            </td>
            <td data-title="Yang boleh dibaca">
              <ul>
                {OUTSIDE_READERS[reader].reads.map((read) => (
                  <li key={read}>{OUTSIDE_READ_TITLES[read]}</li>
                ))}
              </ul>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
