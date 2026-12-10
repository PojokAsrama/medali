import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { GroupChoice } from "./mentor-group-choices";
import { MentorGroupField } from "./mentor-group-field";
import { StudentForm } from "./student-form";
import type { StoredStudent } from "./student-input";

vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  unstable_rethrow: vi.fn(),
}));
vi.mock("./actions", () => ({}));

/** Angkatan 2026 is in semester 1, and angkatan 2025 in semester 3. */
const ODD_2026 = { startYear: 2026, term: "odd" } as const;

const PROGRAMS = [{ id: 3, name: "D3 Pajak", code: "D3PJK" }];

function group(id: string, parts: Partial<GroupChoice> = {}): GroupChoice {
  return {
    id,
    studyProgramId: 3,
    stage: 1,
    entryPath: "regular",
    number: 1,
    programCode: "D3PJK",
    name: null,
    mentorName: "Pengasuh Contoh",
    members: 28,
    ...parts,
  };
}

const GROUPS = [
  group("fits"),
  group("fits-too", { number: 2, mentorName: null, members: 30 }),
  group("other-year", { stage: 2 }),
];

const STUDENT: StoredStudent = {
  nim: "9900003101",
  name: "Mahasiswa Contoh",
  email: null,
  studyProgramId: 3,
  entryPath: "regular",
  sex: "female",
  religion: "protestant",
  birthDate: "2005-08-17",
  birthPlace: "Kota Contoh",
  cohortYear: 2026,
  className: null,
  province: null,
  originAgency: null,
  status: "active",
  semester: 3,
  stage: 1,
  isAffirmation: false,
  isSeedling: false,
  isInternational: false,
  isBlended: false,
  mentorGroupId: "fits-too",
  version: 4,
};

/** The form for a new student, which starts on the first angkatan given. */
function formFor(cohortYears: number[], groups: GroupChoice[] = []): string {
  return renderToStaticMarkup(
    <StudentForm
      programs={PROGRAMS}
      cohortYears={cohortYears}
      editing={null}
      groups={groups}
      place={{ query: "", page: 1 }}
      period={ODD_2026}
    />,
  );
}

function groupChoiceOf(form: string): string {
  return form.match(/<select name="mentorGroupId".*?<\/select>/)?.[0] ?? "";
}

test("the browser's own check is off, so the app's message is the one shown", () => {
  expect(/<form[^>]* novalidate=""/i.test(formFor([]))).toBe(true);
});

/** The form for a stored student, with what is changed of them. */
function editFormFor(change: Partial<StoredStudent>): string {
  return renderToStaticMarkup(
    <StudentForm
      programs={PROGRAMS}
      cohortYears={[2026]}
      editing={{ ...STUDENT, ...change }}
      groups={[]}
      place={{ query: "", page: 1 }}
      period={ODD_2026}
    />,
  );
}

test("the note names the dorm the student being filled in will live in, by their Tahapan", () => {
  expect(formFor([2026])).not.toContain("penghuni");
  expect(editFormFor({ stage: 1 })).toContain(
    "Masuk penghuni Asrama Cipta Bakti.",
  );
  expect(editFormFor({ stage: 2 })).toContain("Bukan penghuni asrama.");
});

/** The options of one list of the form. */
function choiceOf(form: string, name: string): string {
  const list = new RegExp(`<select name="${name}"[^>]*>(.*?)</select>`);
  return form.match(list)?.[1] ?? "";
}

test("a new student has Semester and Tahapan to be chosen, from Semester 1 to 12 and Penanaman to Pematangan", () => {
  const form = formFor([2026]);

  expect(choiceOf(form, "semester")).toBe(
    '<option value="" selected="">Pilih semester</option>' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
        .map((no) => `<option value="${no}">Semester ${no}</option>`)
        .join(""),
  );
  expect(choiceOf(form, "stage")).toBe(
    '<option value="" selected="">Pilih tahapan</option>' +
      '<option value="1">Penanaman</option>' +
      '<option value="2">Penumbuhan</option>' +
      '<option value="3">Pengembangan</option>' +
      '<option value="4">Pematangan</option>',
  );
});

test("the form to change a student stands on their Semester and Tahapan", () => {
  const form = renderToStaticMarkup(
    <StudentForm
      programs={PROGRAMS}
      cohortYears={[2026]}
      editing={STUDENT}
      groups={GROUPS}
      place={{ query: "", page: 1 }}
      period={ODD_2026}
    />,
  );

  expect(choiceOf(form, "semester")).toContain(
    '<option value="3" selected="">Semester 3</option>',
  );
  expect(choiceOf(form, "stage")).toContain(
    '<option value="1" selected="">Penanaman</option>',
  );
});

test("under Semester, the add and edit forms say the semester is for the academic period that runs", () => {
  const line =
    /<p id="semester-hint" class="[^"]*">Semester untuk periode akademik yang berjalan: Ganjil 2026\/2027<\/p>/;

  for (const form of [formFor([2026]), editFormFor({})]) {
    expect(form).toContain('<select name="semester"');
    expect(form).toContain('aria-describedby="semester-hint"');
    expect(form).toMatch(line);
  }
});

test("under Semester, the form says when no academic period runs", () => {
  const form = renderToStaticMarkup(
    <StudentForm
      programs={PROGRAMS}
      cohortYears={[2026]}
      editing={null}
      groups={[]}
      place={{ query: "", page: 1 }}
      period={null}
    />,
  );

  expect(form).toMatch(
    /<p id="semester-hint" class="[^"]*">Belum ada periode akademik yang berjalan\.<\/p>/,
  );
});

test("the note says nothing while no angkatan is chosen", () => {
  expect(formFor([])).not.toContain("penghuni asrama");
});

/** The form for a stored student in no group, with the groups to choose. */
function placingFormFor(change: Partial<StoredStudent>): string {
  return renderToStaticMarkup(
    <StudentForm
      programs={PROGRAMS}
      cohortYears={[2026]}
      editing={{ ...STUDENT, mentorGroupId: null, ...change }}
      groups={GROUPS}
      place={{ query: "", page: 1 }}
      period={ODD_2026}
    />,
  );
}

test("Kelompok pengasuhan offers Belum ditetapkan and the groups of the Tahapan, program studi and jalur chosen, of any angkatan", () => {
  const form = placingFormFor({ cohortYear: 2024 });

  expect(groupChoiceOf(form)).toContain(
    '<option value="" selected="">Belum ditetapkan</option>' +
      '<option value="fits">KP T1-D3PJK-01 · Pengasuh Contoh · 28 anggota</option>' +
      '<option value="fits-too">KP T1-D3PJK-02 · - · 30 anggota</option>' +
      "</select>",
  );
  expect(form).toContain(
    "Pilih kelompok yang sudah ada untuk tahapan, prodi, dan jalur ini",
  );
});

test("Kelompok pengasuhan holds only Belum ditetapkan when no group fits, and says where groups are formed", () => {
  const form = placingFormFor({ stage: 3, semester: 5 });

  expect(groupChoiceOf(form)).toContain(
    '<option value="" selected="">Belum ditetapkan</option></select>',
  );
  expect(form).toContain(
    "Belum ada kelompok untuk tahap Pengembangan D3 Pajak reguler. Kelompok dibentuk lewat Pengasuh &gt; Penetapan angkatan baru.",
  );
});

test("Kelompok pengasuhan asks for the Tahapan first on a new student", () => {
  expect(formFor([2026], GROUPS)).toContain(
    "Pilih tahapan dulu untuk melihat kelompok yang bisa dipilih.",
  );
});

test("Kelompok pengasuhan stands on the group the student being changed is in", () => {
  const form = renderToStaticMarkup(
    <StudentForm
      programs={PROGRAMS}
      cohortYears={[2026]}
      editing={STUDENT}
      groups={GROUPS}
      place={{ query: "", page: 1 }}
      period={ODD_2026}
    />,
  );

  expect(groupChoiceOf(form)).toContain(
    '<option value="fits-too" selected="">',
  );
  expect(form).not.toContain('role="status"');
});

test("the form to change a student sends the version and the group it opened with, and the form to add sends neither", () => {
  const changing = renderToStaticMarkup(
    <StudentForm
      programs={PROGRAMS}
      cohortYears={[2026]}
      editing={STUDENT}
      groups={GROUPS}
      place={{ query: "", page: 1 }}
      period={ODD_2026}
    />,
  );

  expect(changing).toContain('<input type="hidden" name="version" value="4"/>');
  expect(changing).toContain(
    '<input type="hidden" name="openedGroupId" value="fits-too"/>',
  );
  expect(formFor([2026], GROUPS)).not.toContain('name="version"');
  expect(formFor([2026], GROUPS)).not.toContain('name="openedGroupId"');
});

function religionChoiceOf(form: string): string {
  return form.match(/<select name="religion".*?<\/select>/)?.[0] ?? "";
}

test("Agama offers the six choices, and asks for one on a new student", () => {
  expect(formFor([2026])).toContain('Agama<select name="religion"');
  expect(religionChoiceOf(formFor([2026]))).toContain(
    '<option value="" selected="">Pilih agama</option>' +
      '<option value="islam">Islam</option>' +
      '<option value="protestant">Kristen Protestan</option>' +
      '<option value="catholic">Kristen Katolik</option>' +
      '<option value="hindu">Hindu</option>' +
      '<option value="buddhist">Buddha</option>' +
      '<option value="confucian">Konghucu</option>' +
      "</select>",
  );
});

test("Agama stands on what was saved for the student being changed, or asks for one", () => {
  function changing(student: StoredStudent): string {
    return renderToStaticMarkup(
      <StudentForm
        programs={PROGRAMS}
        cohortYears={[2026]}
        editing={student}
        groups={GROUPS}
        place={{ query: "", page: 1 }}
        period={ODD_2026}
      />,
    );
  }

  expect(religionChoiceOf(changing(STUDENT))).toContain(
    '<option value="protestant" selected="">Kristen Protestan</option>',
  );
  expect(religionChoiceOf(changing({ ...STUDENT, religion: null }))).toContain(
    '<option value="" selected="">Pilih agama</option>',
  );
});

function birthDateFieldOf(form: string): string {
  return form.match(/<input[^>]* name="birthDate"[^>]*>/)?.[0] ?? "";
}

test("Tanggal lahir is a text field after Agama, with the hint MM/DD/YYYY", () => {
  const form = formFor([2026]);

  expect(form).toMatch(/Tanggal lahir<input[^>]* name="birthDate"/);
  const place = form.indexOf("Tanggal lahir<input");
  expect(place).toBeGreaterThan(form.indexOf('Agama<select name="religion"'));
  expect(place).toBeLessThan(form.indexOf('Angkatan<select name="cohortYear"'));
  const field = birthDateFieldOf(form);
  expect(field).toContain('type="text"');
  expect(field).toContain('placeholder="MM/DD/YYYY"');
  expect(field).toContain('value=""');
});

test("Tanggal lahir shows what was saved for the student being changed as MM/DD/YYYY, or nothing", () => {
  function changing(student: StoredStudent): string {
    return renderToStaticMarkup(
      <StudentForm
        programs={PROGRAMS}
        cohortYears={[2026]}
        editing={student}
        groups={GROUPS}
        place={{ query: "", page: 1 }}
        period={ODD_2026}
      />,
    );
  }

  expect(birthDateFieldOf(changing(STUDENT))).toContain('value="08/17/2005"');
  expect(birthDateFieldOf(changing({ ...STUDENT, birthDate: null }))).toContain(
    'value=""',
  );
});

function birthPlaceFieldOf(form: string): string {
  return form.match(/<input[^>]* name="birthPlace"[^>]*>/)?.[0] ?? "";
}

test("Tempat lahir is a text field after Tanggal lahir, with the hint Misalnya Kota Bandung", () => {
  const form = formFor([2026]);

  expect(form).toMatch(/Tempat lahir<input[^>]* name="birthPlace"/);
  const place = form.indexOf("Tempat lahir<input");
  expect(place).toBeGreaterThan(form.indexOf("Tanggal lahir<input"));
  expect(place).toBeLessThan(form.indexOf('Angkatan<select name="cohortYear"'));
  const field = birthPlaceFieldOf(form);
  expect(field).toContain('placeholder="Misalnya Kota Bandung"');
  expect(field).toContain('maxLength="60"');
  expect(field).toContain('required=""');
  expect(field).toContain('value=""');
});

test("Tempat lahir shows what was saved for the student being changed, or nothing", () => {
  function changing(student: StoredStudent): string {
    return renderToStaticMarkup(
      <StudentForm
        programs={PROGRAMS}
        cohortYears={[2026]}
        editing={student}
        groups={GROUPS}
        place={{ query: "", page: 1 }}
        period={ODD_2026}
      />,
    );
  }

  expect(birthPlaceFieldOf(changing(STUDENT))).toContain('value="Kota Contoh"');
  expect(
    birthPlaceFieldOf(changing({ ...STUDENT, birthPlace: null })),
  ).toContain('value=""');
});

test("the warning of a full group shows under the line of the choice", () => {
  const field = renderToStaticMarkup(
    <MentorGroupField
      groups={GROUPS}
      chosen="fits"
      hint="Pilih kelompok."
      warning="Kelompok ini sudah berisi 35 anggota aktif."
      onChoose={() => {}}
    />,
  );

  expect(field).toMatch(
    /Pilih kelompok\.<\/p><p[^>]* role="status">Kelompok ini sudah berisi 35 anggota aktif\.<\/p>/,
  );
});
