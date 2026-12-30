import Link from "next/link";
import type { ReactNode } from "react";
import shared from "@/ui/data-screen.module.css";
import { toneBadge } from "@/ui/tone-badge";
import styles from "./counselling.module.css";

/** The student of a row of "Tugas Saya". */
export function TaskStudent({ name, nim }: { name: string; nim: string }) {
  return (
    <td className={shared.rowHeading} data-title="Mahasiswa">
      <b className={shared.typed}>{name}</b>
      <small className={shared.detail}>{nim}</small>
    </td>
  );
}

/** The rows of a part under their titles; on a phone each one is a card. */
export function TaskTable({
  columns,
  action,
  children,
}: {
  columns: string[];
  /** What the button of each row says. */
  action: string;
  children: ReactNode;
}) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
            <th>
              <span className={shared.hidden}>{action}</span>
            </th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/**
 * One part of "Tugas Saya": its title, how many there are in all, the
 * first rows with the way to the whole list, or one line for none.
 */
export function TaskPanel({
  title,
  matching,
  empty,
  all,
  children,
}: {
  title: string;
  matching: number;
  /** What a part with nothing in it says. */
  empty: string;
  /** The whole list elsewhere. */
  all: { href: string; words: string };
  children: ReactNode;
}) {
  return (
    <section className={`${shared.panel} ${styles.stack}`}>
      <div className={styles.panelHead}>
        <h2 className={shared.heading}>{title}</h2>
        <span className={toneBadge("plain")}>
          {matching.toLocaleString("id-ID")}
        </span>
      </div>
      {matching === 0 ? (
        <p className={shared.empty}>{empty}</p>
      ) : (
        <>
          {children}
          <div className={shared.actions}>
            <Link href={all.href} className={shared.quiet}>
              {all.words}
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
