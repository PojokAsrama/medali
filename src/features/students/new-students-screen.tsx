import Form from "next/form";
import { campusDay } from "@/academic-periods/campus-day";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import { database } from "@/db/database";
import { listStudyPrograms } from "@/db/study-programs";
import shared from "@/ui/data-screen.module.css";
import { ListPager } from "@/ui/list-pager";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabbedHead } from "@/ui/tabbed-head";
import {
  countStudents,
  findAddedStudent,
  listAddedStudents,
} from "./added-students";
import { listGroupChoices } from "./mentor-group-choices";
import {
  NEW_STUDENTS_ADDRESS,
  type NewStudentsParams,
  newStudentsAddress,
} from "./new-students-address";
import { cohortChoices } from "./student-input";
import { StudentInputPanel } from "./student-input-panel";
import { StudentNotice } from "./student-notice";
import { StudentNumbers } from "./student-numbers";
import { StudentTable } from "./student-table";

function Search({ query }: { query: string }) {
  return (
    <Form action={NEW_STUDENTS_ADDRESS} className={shared.filters}>
      <input
        name="q"
        className={shared.input}
        placeholder="Cari nama atau NIM"
        defaultValue={query}
        aria-label="Cari"
      />
      <button type="submit" className={shared.quiet}>
        Cari
      </button>
    </Form>
  );
}

function NothingListed({ anyAdded }: { anyAdded: boolean }) {
  return (
    <p className={shared.empty}>
      {anyAdded
        ? "Tidak ada mahasiswa pada filter ini."
        : "Belum ada mahasiswa yang ditambahkan."}
    </p>
  );
}

export async function NewStudentsScreen({
  params,
  tabs,
  mayBeShownRoom,
}: {
  params: NewStudentsParams;
  tabs: TabLinksProps;
  /** Whether the account may see the floor and the room of a student. */
  mayBeShownRoom: boolean;
}) {
  const db = database();
  const [period, programs, editing, groups] = await Promise.all([
    readRunningPeriod(db),
    listStudyPrograms(db),
    params.editing ? findAddedStudent(db, params.editing) : null,
    listGroupChoices(db),
  ]);
  const dormDay = period === null ? null : campusDay();
  const [counts, list] = await Promise.all([
    countStudents(db, dormDay),
    listAddedStudents(db, params.query, dormDay, params.page, mayBeShownRoom),
  ]);
  const place = { query: params.query, page: list.page };
  const thisYear = new Date().getFullYear();
  return (
    <>
      <TabbedHead
        title="Pengaturan"
        tabs={tabs}
        lede="Tambahkan mahasiswa yang belum ada di data induk, misalnya mahasiswa baru, pindahan, atau penghuni asrama baru. Mahasiswa yang ditambahkan langsung bisa dipilih sebagai pengguna (masuk dengan NIM), muncul di semua menu, dan masuk ke penetapan pengasuh angkatannya."
      />
      <StudentNumbers counts={counts} />
      <StudentNotice>
        <StudentInputPanel
          key={editing?.nim ?? "new"}
          programs={programs}
          cohortYears={cohortChoices(thisYear, editing?.cohortYear)}
          editing={editing}
          groups={groups}
          place={place}
          period={period}
        />
        <section className={shared.panel}>
          <h2 className={shared.heading}>Mahasiswa yang ditambahkan</h2>
          <p className={shared.detail}>
            Data induk awal tidak diubah dari menu ini.
          </p>
          <Search query={params.query} />
          {list.matching === 0 ? (
            <NothingListed anyAdded={counts.added > 0} />
          ) : (
            <>
              <StudentTable students={list.students} place={place} />
              <ListPager
                page={list.page}
                matching={list.matching}
                noun="mahasiswa"
                keepsPlace
                stepsOnOnePage={false}
                addressOf={(page) => newStudentsAddress({ ...place, page })}
              />
            </>
          )}
        </section>
      </StudentNotice>
    </>
  );
}
