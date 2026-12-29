import type { AssignmentStatus } from "./assignment-steps";
import { askBeforeReplacing, type FileGroup } from "./group-file";
import { GROUP_NAME_MAX, nameKey } from "./group-name";

/** What a Tahapan is told when no waiting student has a Kelas akademik. */
export const NO_CLASS_TO_GROUP =
  "Kelompok belum bisa dibentuk, karena mahasiswa tahapan ini yang belum punya kelompok tidak punya kelas akademik. Isi kelasnya di Pengaturan, atau unggah berkas kelompok.";

/** What a Tahapan is told when no student of it waits for a group. */
export const NOBODY_WAITS =
  "Kelompok belum bisa dibentuk, karena semua mahasiswa aktif tahapan ini sudah punya kelompok atau tahapan ini belum punya mahasiswa.";

/** What a regrouping is told when none of its students has a class. */
export const NO_CLASS_TO_REGROUP =
  "Kelompok belum bisa dibentuk, karena anggota kelompok yang dirombak tidak punya kelas akademik. Isi kelasnya di Pengaturan, atau unggah berkas kelompok.";

/** What a regrouping is told when the groups it forms anew hold nobody. */
export const NOBODY_TO_REGROUP =
  "Kelompok belum bisa dibentuk, karena kelompok yang dirombak tidak punya anggota aktif. Periksa pilihan kelompok di langkah 1.";

/** What "Simpan" is told when the classes are not those shown any more. */
export const CLASSES_CHANGED =
  'Data kelas akademik berubah sejak pembagian ini ditampilkan, jadi belum disimpan. Tekan "Lihat pembagian" lagi, lalu periksa sebelum menyimpan.';

/** What "Simpan" asks before the classes replace the draft, or null. */
export function askBeforeClasses(
  status: AssignmentStatus | null,
): string | null {
  return askBeforeReplacing(status, "pembagian menurut kelas akademik");
}

/** What the split reads of a student of the Tahapan who waits for a group. */
export interface ClassStudent
  extends Pick<FileGroup, "studyProgramId" | "entryPath"> {
  id: string;
  className: string | null;
  programName: string;
  programCode: string;
}

/** A group made of one Kelas akademik, with no mentor. */
export interface ClassGroup extends FileGroup {
  programName: string;
}

export interface ClassSplit {
  /** By program studi, jalur and class. */
  groups: ClassGroup[];
  /** Waiting students without a Kelas akademik, who get no group. */
  withoutClass: number;
}

/** The students of one class of a program studi and jalur. */
interface StudyClass
  extends Pick<
    ClassStudent,
    "studyProgramId" | "entryPath" | "programName" | "programCode"
  > {
  /** As the data spells it for the first student, extra blanks aside. */
  label: string;
  studentIds: string[];
}

function classLabel(className: string | null): string {
  return (className ?? "").trim().replace(/\s+/g, " ");
}

function byPlaceAndLabel(one: StudyClass, other: StudyClass): number {
  return (
    one.programName.localeCompare(other.programName, "id-ID") ||
    one.studyProgramId - other.studyProgramId ||
    one.entryPath.localeCompare(other.entryPath) ||
    one.label.localeCompare(other.label, "id-ID", { numeric: true })
  );
}

/** The classes of the students, never across a program studi or jalur. */
function studyClasses(students: readonly ClassStudent[]): StudyClass[] {
  const classes = new Map<string, StudyClass>();
  for (const student of students) {
    const label = classLabel(student.className);
    if (label === "") continue;
    const { id, studyProgramId, entryPath, programName, programCode } = student;
    const key = `${studyProgramId} ${entryPath} ${nameKey(label)}`;
    const found = classes.get(key);
    if (found) {
      found.studentIds.push(id);
      continue;
    }
    classes.set(key, {
      studyProgramId,
      entryPath,
      programName,
      programCode,
      label,
      studentIds: [id],
    });
  }
  return [...classes.values()].sort(byPlaceAndLabel);
}

/** The label with this after it, the label cut so that both fit a name. */
function fittedName(label: string, after = ""): string {
  return `${label.slice(0, GROUP_NAME_MAX - after.length).trimEnd()}${after}`;
}

function placeCode({ programCode, entryPath }: StudyClass): string {
  return entryPath === "transfer" ? ` ${programCode}-AJ` : ` ${programCode}`;
}

/** The names that more than one class would be given. */
function sharedNames(classes: readonly StudyClass[]): Set<string> {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const { label } of classes) {
    const key = nameKey(fittedName(label));
    if (seen.has(key)) shared.add(key);
    seen.add(key);
  }
  return shared;
}

/** The first of "name", "name (2)", "name (3)" that is not used yet. */
function freeName(
  label: string,
  after: string,
  used: ReadonlySet<string>,
): string {
  let name = fittedName(label, after);
  for (let count = 2; used.has(nameKey(name)); count += 1) {
    name = fittedName(label, `${after} (${count})`);
  }
  return name;
}

/**
 * Makes one group of each Kelas akademik of a program studi and jalur,
 * the case of its letters and extra blanks aside, named after the class.
 * A name that two classes would share, or that a group in force has, gets
 * the code of the program studi, and one that is still taken a number.
 */
export function splitByClass(
  students: readonly ClassStudent[],
  takenNames: readonly string[],
): ClassSplit {
  const classes = studyClasses(students);
  const shared = sharedNames(classes);
  const used = new Set(takenNames.map(nameKey));
  const groups: ClassGroup[] = [];
  let placed = 0;
  for (const one of classes) {
    const key = nameKey(fittedName(one.label));
    const needsPlace = shared.has(key) || used.has(key);
    const name = freeName(one.label, needsPlace ? placeCode(one) : "", used);
    used.add(nameKey(name));
    placed += one.studentIds.length;
    const { studyProgramId, entryPath, programName, studentIds } = one;
    groups.push({ name, studyProgramId, entryPath, programName, studentIds });
  }
  return { groups, withoutClass: students.length - placed };
}

/** A group as the screen shows it before it is saved. */
export interface ClassGroupPreview
  extends Pick<ClassGroup, "name" | "programName" | "entryPath"> {
  members: number;
}

export interface ClassPreview {
  groups: ClassGroupPreview[];
  members: number;
  withoutClass: number;
}

/** A preview with the mark of the split it is of, for "Simpan" to send. */
export interface MarkedPreview extends ClassPreview {
  mark: string;
}

/** What the screen shows of a split before it is saved: no student. */
export function classPreviewOf({ groups, withoutClass }: ClassSplit) {
  const shown: ClassGroupPreview[] = groups.map((group) => ({
    name: group.name,
    programName: group.programName,
    entryPath: group.entryPath,
    members: group.studentIds.length,
  }));
  const members = shown.reduce((sum, group) => sum + group.members, 0);
  return { groups: shown, members, withoutClass } satisfies ClassPreview;
}
