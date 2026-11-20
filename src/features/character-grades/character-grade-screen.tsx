import type { ReactNode } from "react";
import type { GradeList } from "@/character-grades/grade-list";
import shared from "@/ui/data-screen.module.css";
import { ListPager } from "@/ui/list-pager";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabbedHead } from "@/ui/tabbed-head";
import {
  GRADE_LIST_PAGE_SIZE,
  type GradeParams,
  gradeAddress,
} from "./grade-address";
import { GradeFilterRow } from "./grade-filters";
import { GradeListTable } from "./grade-list-table";

/**
 * Penilaian karakter: the head of the tab, the choice "Semester" once a
 * semester is closed, the four numbers, "Skema bobot", "Unggah nilai
 * historis" for those who may close a semester, then "Daftar nilai
 * karakter", of the students the account may see.
 */
export function CharacterGradeScreen({
  tabs,
  semester,
  numbers,
  scheme,
  upload,
  params,
  list,
  nameOnly,
}: {
  tabs: TabLinksProps;
  /** The choice "Semester", or null while no semester is closed. */
  semester: ReactNode;
  /** The four numbers above "Skema bobot". */
  numbers: ReactNode;
  /** "Skema bobot", to change or only to read. */
  scheme: ReactNode;
  /** "Unggah nilai historis", or nothing for those who may not close a semester. */
  upload: ReactNode;
  params: GradeParams;
  list: GradeList;
  /** The students in the list whose name opens nothing. */
  nameOnly: readonly string[];
}) {
  return (
    <>
      <TabbedHead
        title="Penilaian"
        tabs={tabs}
        lede="Nilai karakter semester berdasarkan Keputusan Direktur Nomor KEP-220 tentang Pedoman Penilaian Karakter Mahasiswa: kehadiran kegiatan, nilai pengasuhan, nilai sikap dan perilaku (SIKU), serta nilai SKPM, masing-masing dengan bobotnya."
      />
      {semester}
      {numbers}
      {scheme}
      {upload}
      <section className={shared.panel}>
        <h2 className={shared.heading}>Daftar nilai karakter</h2>
        <GradeFilterRow params={params} />
        <GradeListTable rows={list.rows} params={params} nameOnly={nameOnly} />
        {list.matching > 0 && (
          <ListPager
            page={list.page}
            matching={list.matching}
            pageSize={GRADE_LIST_PAGE_SIZE}
            noun="mahasiswa"
            keepsPlace
            addressOf={(page) => gradeAddress({ ...params, page })}
          />
        )}
      </section>
    </>
  );
}
