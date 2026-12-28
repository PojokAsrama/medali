import Link from "next/link";
import { ROLES } from "@/auth/roles";
import type { StudyProgram } from "@/db/study-programs";
import styles from "@/ui/data-screen.module.css";
import { HandOverHeadButton } from "./hand-over-head-button";
import { type ListView, listAddress } from "./list-address";
import type { ManagedAccount } from "./manage-accounts";
import { isManagedRole } from "./managed-roles";
import { RemoveAccountButton } from "./remove-account-button";
import { RoleEditForm } from "./role-edit-form";

interface AccountTableProps {
  accounts: ManagedAccount[];
  filter: ListView;
  editing: string | null;
  /** The account of the manager who looks at the list. */
  managerId: string;
  programs: StudyProgram[];
  /** The accounts to warn of before "Hapus": see `readMentorsBehind`. */
  mentorsBehind?: readonly string[];
}

function fullName(account: ManagedAccount): string {
  return account.title ? `${account.name}, ${account.title}` : account.name;
}

function roleTitles(account: ManagedAccount): string {
  return account.roles.map((role) => ROLES[role].title).join(", ");
}

function AccountRow({
  account,
  filter,
  isEditing,
  isOwn,
  isBehind,
  programs,
}: {
  account: ManagedAccount;
  filter: ListView;
  isEditing: boolean;
  isOwn: boolean;
  isBehind: boolean;
  programs: StudyProgram[];
}) {
  return (
    <>
      <tr>
        <td data-title="Pengguna">
          <b className={styles.typed}>{fullName(account)}</b>
          <small className={styles.detail}>
            NIP {account.nip ?? "-"} · {account.email ?? "-"}
          </small>
        </td>
        <td data-title="Peran">
          {account.roles.map((role) => (
            <span key={role} className={styles.badge}>
              {ROLES[role].title}
            </span>
          ))}
        </td>
        <td data-title="Unit atau jabatan">
          <span className={styles.typed}>{account.unit ?? "-"}</span>
        </td>
        <td className={styles.detail} data-title="Keterangan">
          {account.studyProgram ? `Kaprodi ${account.studyProgram}` : ""}
        </td>
        <td className={styles.rowActions}>
          {!isEditing && (
            <>
              <Link
                href={listAddress(filter, { edit: account.id })}
                className={styles.link}
              >
                Ubah
              </Link>
              {!account.roles.includes("head_of_unit") && (
                <HandOverHeadButton
                  accountId={account.id}
                  name={account.name}
                />
              )}
              {account.roles.every(isManagedRole) && (
                <RemoveAccountButton
                  accountId={account.id}
                  name={account.name}
                  roles={roleTitles(account)}
                  isBehind={isBehind}
                />
              )}
            </>
          )}
        </td>
      </tr>
      {isEditing && (
        <tr>
          <td colSpan={5}>
            <RoleEditForm
              account={account}
              programs={programs}
              back={listAddress(filter)}
              isOwn={isOwn}
            />
          </td>
        </tr>
      )}
    </>
  );
}

export function AccountTable({
  accounts,
  filter,
  editing,
  managerId,
  programs,
  mentorsBehind = [],
}: AccountTableProps) {
  if (accounts.length === 0) {
    return <p className={styles.empty}>Tidak ada pengguna pada filter ini.</p>;
  }
  return (
    <div className={styles.tableWrap}>
      <table className={`${styles.table} ${styles.stacked}`}>
        <thead>
          <tr>
            <th>Pengguna</th>
            <th>Peran</th>
            <th>Unit atau jabatan</th>
            <th>Keterangan</th>
            <th>
              <span className={styles.hidden}>Tindakan</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              filter={filter}
              isEditing={account.id === editing}
              isOwn={account.id === managerId}
              isBehind={mentorsBehind.includes(account.id)}
              programs={programs}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
