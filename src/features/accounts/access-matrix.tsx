import { actionsOf, hasPausedActions } from "@/auth/access";
import { PAGES } from "@/auth/pages";
import { ROLE_IDS, type RoleId } from "@/auth/role-ids";
import { ACTION_TITLES, type Action, ROLES } from "@/auth/roles";
import styles from "@/ui/data-screen.module.css";

function pageTitles(pages: readonly string[]): string {
  return PAGES.filter((page) => pages.includes(page.id))
    .map((page) => page.title)
    .join(", ");
}

/** Words added to a right the role has only in the dorm its student lives in. */
export const OWN_DORM_WORDS = " (asrama tempat tinggalnya)";

function rightTitle(role: RoleId, action: Action): string {
  const limited = ROLES[role].ownDormActions?.includes(action) ?? false;
  return limited
    ? `${ACTION_TITLES[action]}${OWN_DORM_WORDS}`
    : ACTION_TITLES[action];
}

function Rights({ role }: { role: RoleId }) {
  const actions = actionsOf(ROLES[role], hasPausedActions([role]));
  if (actions.length === 0) return "-";
  const last = actions.length - 1;
  return (
    <ul className={styles.lines}>
      {actions.map((action, index) => (
        <li key={action}>
          {rightTitle(role, action)}
          {index < last && <span className={styles.comma}>, </span>}
        </li>
      ))}
    </ul>
  );
}

/** What each role may open and do, read from the one permission list. */
export function AccessMatrix() {
  return (
    <table
      className={`${styles.table} ${styles.stacked} ${styles.titlesAbove} ${styles.stickyHead}`}
    >
      <thead>
        <tr>
          <th>Peran</th>
          <th>Menu</th>
          <th>Tindakan</th>
        </tr>
      </thead>
      <tbody>
        {ROLE_IDS.map((role) => (
          <tr key={role}>
            <td className={styles.rowHeading} data-title="Peran">
              <b>{ROLES[role].title}</b>
            </td>
            <td data-title="Menu">{pageTitles(ROLES[role].pages)}</td>
            <td data-title="Tindakan">
              <Rights role={role} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
