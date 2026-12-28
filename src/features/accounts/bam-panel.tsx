import styles from "@/ui/data-screen.module.css";
import { AddBamForm } from "./add-bam-form";
import { BamStudentList } from "./bam-student-list";
import type { BamAddress } from "./list-address";
import {
  BAM_PAGE_SIZE,
  type BamStudentList as Listed,
} from "./list-bam-students";
import { ListPager } from "./list-pager";

interface BamPanelProps {
  list: Listed;
  /** The student's account whose BAM roles are being changed. */
  editing: string | null;
  addressOf: BamAddress;
}

/** The students who hold a role of Badan Asrama Mahasiswa. */
export function BamPanel({ list, editing, addressOf }: BamPanelProps) {
  return (
    <section className={styles.panel}>
      <h2 className={styles.heading}>Badan Asrama Mahasiswa</h2>
      <p className={styles.detail}>
        Mahasiswa yang memegang peran BAM. Perannya berlaku di samping peran
        Mahasiswa, selama mahasiswa berstatus aktif.
      </p>
      <AddBamForm />
      <BamStudentList
        students={list.students}
        editing={editing}
        addressOf={(bamEdit) => addressOf(list.page, bamEdit)}
      />
      {list.total > 0 && (
        <ListPager
          page={list.page}
          pageSize={BAM_PAGE_SIZE}
          total={list.total}
          unit="mahasiswa"
          addressOf={(page) => addressOf(page)}
        />
      )}
    </section>
  );
}
