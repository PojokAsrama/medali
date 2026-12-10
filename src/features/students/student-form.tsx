"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { SEMESTERS } from "@/academic-periods/entered-semester";
import { STAGES } from "@/academic-periods/stages";
import type { StudyProgram } from "@/db/study-programs";
import shared from "@/ui/data-screen.module.css";
import { text, texts } from "@/ui/form-data";
import { FormMessage } from "@/ui/form-message";
import { sendForm } from "@/ui/send-form";
import { useSaveState } from "@/ui/use-save-state";
import { addStudentAction, changeStudentAction } from "./actions";
import { BIRTH_DATE_HINT } from "./birth-date";
import { ORIGIN_AGENCIES, PROVINCES } from "./fixed-lists";
import {
  formShows,
  formValues,
  START,
  type StudentFormState,
} from "./form-values";
import {
  type ChosenPlace,
  fittingGroups,
  fullGroupWarning,
  groupHint,
  keptGroupId,
} from "./group-choice-words";
import {
  BIRTH_PLACE_MAX_LENGTH,
  CLASS_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  NIM_LENGTH,
} from "./input-limits";
import {
  CATEGORIES,
  ENTRY_PATH_LABELS,
  RELIGION_LABELS,
  SEX_LABELS,
  STATUS_LABELS,
} from "./labels";
import type { GroupChoice } from "./mentor-group-choices";
import { MentorGroupField } from "./mentor-group-field";
import { type ListPlace, newStudentsAddress } from "./new-students-address";
import { type ResidentFields, residentNote } from "./resident-note";
import { SelectField } from "./select-field";
import { type RunningPeriod, semesterHint } from "./semester-now";
import type { StoredStudent } from "./student-input";
import { useNotify } from "./student-notice";

const BIRTH_PLACE_HINT = "Misalnya Kota Bandung";

const SEMESTER_CHOICES = SEMESTERS.map(
  (semester) => [String(semester), `Semester ${semester}`] as const,
);

const STAGE_CHOICES = STAGES.map(
  (name, place) => [String(place + 1), name] as const,
);

function sameAsShown(values: readonly (string | number)[]) {
  return values.map((value) => [String(value), String(value)] as const);
}

function Categories({ chosen }: { chosen: string[] }) {
  return (
    <fieldset className={shared.roles}>
      <legend className={shared.label}>Kategori</legend>
      {CATEGORIES.map(({ field, label }) => (
        <label key={field} className={shared.role}>
          <input
            type="checkbox"
            name="categories"
            value={field}
            defaultChecked={chosen.includes(field)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function NimField({ nim, locked }: { nim: string; locked: boolean }) {
  if (locked) {
    return (
      <label className={shared.field}>
        NIM
        <input type="hidden" name="nim" value={nim} />
        <input className={shared.input} value={nim} disabled />
      </label>
    );
  }
  return (
    <label className={shared.field}>
      NIM
      <input
        name="nim"
        className={shared.input}
        inputMode="numeric"
        pattern={`\\d{${NIM_LENGTH}}`}
        maxLength={NIM_LENGTH}
        placeholder={`${NIM_LENGTH} digit`}
        title={`${NIM_LENGTH} digit angka`}
        defaultValue={nim}
        required
      />
    </label>
  );
}

export interface StudentFormProps {
  programs: StudyProgram[];
  /** The Angkatan choices, the newest first. */
  cohortYears: number[];
  /** The student being changed, or null to add a new one. */
  editing: StoredStudent | null;
  /** Every kelompok pengasuhan in force. The form offers the ones that fit. */
  groups: GroupChoice[];
  /** The search and the page of the list, kept when the form is left. */
  place: ListPlace;
  /** The academic period that runs now: while none does, no Reguler student lives in the dorm. */
  period: RunningPeriod;
}

function residentFields(form: FormData): ResidentFields {
  return {
    entryPath: text(form, "entryPath"),
    sex: text(form, "sex"),
    stage: text(form, "stage"),
    status: text(form, "status"),
    categories: texts(form, "categories"),
  };
}

function chosenPlace(form: FormData): ChosenPlace {
  return {
    stage: text(form, "stage"),
    studyProgramId: text(form, "studyProgramId"),
    entryPath: text(form, "entryPath"),
  };
}

export function StudentForm({
  programs,
  cohortYears,
  editing,
  groups,
  place,
  period,
}: StudentFormProps) {
  const router = useRouter();
  const notify = useNotify();
  const start = formValues(editing, {
    studyProgramId: String(programs[0]?.id ?? ""),
    cohortYear: String(cohortYears[0] ?? ""),
  });
  const [entryPath, setEntryPath] = useState(start.entryPath);
  const [resident, setResident] = useState<ResidentFields>(start);
  const [groupPlace, setGroupPlace] = useState<ChosenPlace>(start);
  const [groupId, setGroupId] = useState(start.mentorGroupId);
  // Kept from the first draw: the page is read again while the form stays
  // open, such as after another row is removed, and the newer record must
  // not pass for the one whose fields the form still shows.
  const [opened] = useState({
    version: editing?.version,
    groupId: start.mentorGroupId,
  });
  const fitting = fittingGroups(groups, groupPlace);

  /** A group that no longer fits what was just chosen is cleared for good. */
  function followForm(form: FormData) {
    const chosen = chosenPlace(form);
    const stillFitting = fittingGroups(groups, chosen);
    setResident(residentFields(form));
    setGroupPlace(chosen);
    setGroupId(keptGroupId(text(form, "mentorGroupId"), stillFitting));
  }

  async function send(
    before: StudentFormState,
    form: FormData,
  ): Promise<StudentFormState> {
    notify(null);
    const save = editing ? changeStudentAction : addStudentAction;
    const after = await save(before, form);
    // The fields are drawn anew after each answer; this keeps Instansi
    // asal, the note on the dorm and the groups offered in step with what
    // the form then shows.
    const shownAfter = formShows(after, start);
    setEntryPath(shownAfter.entryPath);
    setResident(shownAfter);
    setGroupPlace(shownAfter);
    setGroupId(shownAfter.mentorGroupId);
    if (after.done && editing) {
      const list = newStudentsAddress(place);
      notify(after.done, list);
      router.replace(list);
    } else if (after.done) {
      notify(after.done);
    }
    return after;
  }

  const [state, action, pending] = useSaveState(send, START);
  const shown = formShows(state, start);
  const note = residentNote(resident, period);
  const program = programs.find(
    ({ id }) => String(id) === groupPlace.studyProgramId,
  );
  const chosenGroupId = keptGroupId(groupId, fitting);
  const chosenGroup = fitting.find((group) => group.id === chosenGroupId);
  return (
    // noValidate: a wrong NIM or a short name gets the app's own message.
    <form
      onSubmit={(event) => sendForm(event, action)}
      className={shared.form}
      noValidate
      onChange={(event) => followForm(new FormData(event.currentTarget))}
    >
      {/* Drawn anew after each answer of the server, with what `shown`
          holds: what was sent after a refusal, empty after a save. A
          save that does not arrive draws nothing anew, so what was typed
          stays. */}
      <Fragment key={state.attempt}>
        <NimField nim={shown.nim} locked={editing !== null} />
        {editing && (
          <>
            <input type="hidden" name="version" value={opened.version} />
            <input type="hidden" name="openedGroupId" value={opened.groupId} />
          </>
        )}
        <label className={shared.field}>
          Nama lengkap
          <input
            name="name"
            className={shared.input}
            minLength={NAME_MIN_LENGTH}
            maxLength={NAME_MAX_LENGTH}
            defaultValue={shown.name}
            required
          />
        </label>
        <label className={shared.field}>
          Email kampus (opsional)
          {/* A plain text field: the server words what is wrong with an
              address, where the browser would word it its own way. */}
          <input
            name="email"
            className={shared.input}
            inputMode="email"
            autoComplete="off"
            maxLength={EMAIL_MAX_LENGTH}
            defaultValue={shown.email}
          />
        </label>
        <SelectField
          label="Program studi"
          name="studyProgramId"
          choices={programs.map(({ id, name }) => [String(id), name] as const)}
          chosen={shown.studyProgramId}
        />
        <SelectField
          label="Jalur"
          name="entryPath"
          choices={Object.entries(ENTRY_PATH_LABELS)}
          chosen={entryPath}
          onChoose={setEntryPath}
        />
        <SelectField
          label="Jenis kelamin"
          name="sex"
          choices={Object.entries(SEX_LABELS)}
          chosen={shown.sex}
        />
        <SelectField
          label="Agama"
          name="religion"
          choices={[["", "Pilih agama"], ...Object.entries(RELIGION_LABELS)]}
          chosen={shown.religion}
        />
        <label className={shared.field}>
          Tanggal lahir
          {/* A plain text field, not a calendar: the browser's calendar
              writes the day in the order the computer is set to. */}
          <input
            name="birthDate"
            type="text"
            className={shared.input}
            inputMode="numeric"
            autoComplete="off"
            maxLength={BIRTH_DATE_HINT.length}
            placeholder={BIRTH_DATE_HINT}
            defaultValue={shown.birthDate}
            required
          />
        </label>
        <label className={shared.field}>
          Tempat lahir
          <input
            name="birthPlace"
            className={shared.input}
            maxLength={BIRTH_PLACE_MAX_LENGTH}
            placeholder={BIRTH_PLACE_HINT}
            defaultValue={shown.birthPlace}
            required
          />
        </label>
        <SelectField
          label="Angkatan"
          name="cohortYear"
          choices={sameAsShown(cohortYears)}
          chosen={shown.cohortYear}
        />
        <label className={shared.field}>
          Kelas akademik (opsional)
          <input
            name="className"
            className={shared.input}
            maxLength={CLASS_MAX_LENGTH}
            defaultValue={shown.className}
            placeholder="Misalnya 1-01"
          />
        </label>
        <SelectField
          label="Provinsi domisili"
          name="province"
          choices={[["", "Tidak diketahui"], ...sameAsShown(PROVINCES)]}
          chosen={shown.province}
        />
        {entryPath === "transfer" && (
          <SelectField
            label="Instansi asal (alih program)"
            name="originAgency"
            choices={[["", "-"], ...sameAsShown(ORIGIN_AGENCIES)]}
            chosen={shown.originAgency}
          />
        )}
        <SelectField
          label="Status"
          name="status"
          choices={Object.entries(STATUS_LABELS)}
          chosen={shown.status}
        />
        <SelectField
          label="Semester"
          name="semester"
          choices={[["", "Pilih semester"], ...SEMESTER_CHOICES]}
          chosen={shown.semester}
          hint={semesterHint(period)}
        />
        <SelectField
          label="Tahapan"
          name="stage"
          choices={[["", "Pilih tahapan"], ...STAGE_CHOICES]}
          chosen={shown.stage}
        />
        <Categories chosen={shown.categories} />
        <MentorGroupField
          groups={fitting}
          chosen={chosenGroupId}
          hint={groupHint(fitting, groupPlace, program?.name ?? "")}
          warning={fullGroupWarning(chosenGroup, start.mentorGroupId)}
          onChoose={setGroupId}
        />
      </Fragment>
      {note && (
        <p className={shared.detail} aria-live="polite">
          {note}
        </p>
      )}
      {state.error && <FormMessage state={state} />}
      <div className={shared.actions}>
        <button type="submit" className={shared.button} disabled={pending}>
          {editing ? "Simpan perubahan" : "Tambah mahasiswa"}
        </button>
        {editing && (
          <Link href={newStudentsAddress(place)} className={shared.quiet}>
            Batal
          </Link>
        )}
      </div>
    </form>
  );
}
