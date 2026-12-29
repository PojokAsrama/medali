import Form from "next/form";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import { ROLES } from "@/auth/roles";
import { database } from "@/db/database";
import { listStudyPrograms } from "@/db/study-programs";
import { readMentorsBehind } from "@/mentoring/mentors-behind";
import styles from "@/ui/data-screen.module.css";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabbedHead } from "@/ui/tabbed-head";
import { AccessMatrix } from "./access-matrix";
import { AccountTable } from "./account-table";
import { AddAccountForm } from "./add-account-form";
import { BamPanel } from "./bam-panel";
import {
  BAM_PAGE_PARAM,
  type ListParams,
  listAddress,
  USERS_ADDRESS,
} from "./list-address";
import { listBamStudents } from "./list-bam-students";
import { ListPager } from "./list-pager";
import { listManagedAccounts, PAGE_SIZE } from "./manage-accounts";
import { LISTED_ROLES } from "./managed-roles";
import { OutsideReadersTable } from "./outside-readers-table";

function Filters({ params }: { params: ListParams }) {
  return (
    <Form action={USERS_ADDRESS} className={styles.filters}>
      <input
        name="q"
        className={styles.input}
        placeholder="Cari nama, NIP, atau email"
        defaultValue={params.query}
        aria-label="Cari"
      />
      <select
        name="peran"
        className={styles.input}
        defaultValue={params.role ?? ""}
        aria-label="Peran"
      >
        <option value="">Semua peran</option>
        {LISTED_ROLES.map((role) => (
          <option key={role} value={role}>
            {ROLES[role].title}
          </option>
        ))}
      </select>
      {params.bamPage > 0 && (
        <input type="hidden" name={BAM_PAGE_PARAM} value={params.bamPage + 1} />
      )}
      <button type="submit" className={styles.quiet}>
        Cari
      </button>
    </Form>
  );
}

export async function UsersScreen({
  params,
  tabs,
  managerId,
}: {
  params: ListParams;
  tabs: TabLinksProps;
  /** The account of the manager who opened the screen. */
  managerId: string;
}) {
  const db = database();
  const [list, programs, bamList, period] = await Promise.all([
    listManagedAccounts(db, params),
    listStudyPrograms(db),
    listBamStudents(db, params.bamPage),
    readRunningPeriod(db),
  ]);
  const behind = period
    ? await readMentorsBehind(
        db,
        list.accounts.map((account) => account.id),
        period.id,
      )
    : [];
  const shown = { ...params, page: list.page };
  return (
    <>
      <TabbedHead
        title="Pengaturan"
        tabs={tabs}
        lede="Tambah, hapus, atau edit peran akun (satu orang boleh punya lebih dari satu peran) pengasuh, pembina disiplin mahasiswa, konselor, penilai mahasiswa, pegawai UPK, pengelola asrama, Badan Asrama Mahasiswa, ketua program studi, serta direktur dan wakil direktur."
      />
      <AddAccountForm programs={programs} />
      <section className={styles.panel}>
        <Filters params={params} />
        <AccountTable
          accounts={list.accounts}
          filter={shown}
          editing={params.editing}
          managerId={managerId}
          programs={programs}
          mentorsBehind={behind}
        />
        {list.total > 0 && (
          <ListPager
            page={shown.page}
            pageSize={PAGE_SIZE}
            total={list.total}
            unit="pengguna"
            addressOf={(page) => listAddress({ ...shown, page })}
          />
        )}
        <p className={styles.detail}>
          Peran Kepala Unit Pembangunan Karakter tidak diberikan atau dilepas di
          sini, dan akunnya tidak bisa dihapus. Akun mahasiswa mengikuti data
          akademik dan tidak ditampilkan; peran BAM mahasiswa diatur pada panel
          Badan Asrama Mahasiswa di bawah.
        </p>
      </section>
      <BamPanel
        list={bamList}
        editing={params.bamEditing}
        addressOf={(bamPage, bamEdit) =>
          listAddress({ ...shown, bamPage }, bamEdit ? { bamEdit } : {})
        }
      />
      <section className={styles.panel}>
        <h2 className={styles.heading}>Hak akses tiap peran</h2>
        <p className={styles.detail}>
          Menu dan tindakan yang dapat dilakukan setiap peran.
        </p>
        <AccessMatrix />
      </section>
      <section className={styles.panel}>
        <h2 className={styles.heading}>Hak akses aplikasi lain</h2>
        <p className={styles.detail}>
          Aplikasi di luar MEDALI yang boleh membaca data dengan kunci. Tidak
          ada yang dapat mengubah data.
        </p>
        <OutsideReadersTable />
      </section>
    </>
  );
}
