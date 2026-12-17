// Sample NIMs of this file: 9900004000 to 9900004099.
import { describe, expect, it } from "vitest";
import type { StudentInput } from "./student-input";
import { type RegisteredStudent, updateOf } from "./student-update";

/** A row of a file as it is read, for a made-up student. */
function input(changed: Partial<StudentInput> = {}): StudentInput {
  return {
    nim: "9900004001",
    name: "Nama Di Berkas",
    email: null,
    studyProgramId: 3,
    entryPath: "regular",
    sex: "male",
    religion: "islam",
    birthDate: "2005-08-17",
    birthPlace: "Kota Contoh",
    cohortYear: 2026,
    className: null,
    province: null,
    originAgency: null,
    status: "active",
    semester: 1,
    stage: 1,
    isAffirmation: false,
    isSeedling: false,
    isInternational: false,
    isBlended: false,
    ...changed,
  };
}

/** A registered student with the same data as `input()`. */
function stored(changed: Partial<RegisteredStudent> = {}): RegisteredStudent {
  return {
    id: "a5f0c8e2-0000-4000-8000-000000000001",
    nim: "9900004001",
    name: "Nama Tersimpan",
    entryPath: "regular",
    version: 3,
    removed: false,
    accountId: "a5f0c8e2-0000-4000-8000-000000000002",
    email: null,
    religion: "islam",
    birthDate: "2005-08-17",
    birthPlace: "Kota Contoh",
    className: null,
    province: null,
    originAgency: null,
    status: "active",
    semester: 1,
    stage: 1,
    semesterInStage: 1,
    ...changed,
  };
}

const DAY = "2026-11-10";

describe("updateOf", () => {
  it("sets a Semester and Tahapan the file has otherwise on the day given, counted by the rule", () => {
    expect(updateOf(stored(), input({ semester: 4, stage: 2 }), DAY)).toEqual({
      fields: {
        semester: 4,
        stage: 2,
        semesterInStage: 2,
        semesterSetOn: DAY,
      },
      email: null,
    });
    expect(updateOf(stored(), input({ semester: 3 }), DAY)?.fields).toEqual({
      semester: 3,
      stage: 1,
      semesterInStage: 1,
      semesterSetOn: DAY,
    });
  });

  it("leaves the Semester and Tahapan when the file has the student's", () => {
    const second = stored({ semester: 4, stage: 1, semesterInStage: 2 });

    expect(updateOf(second, input({ semester: 4, stage: 1 }), DAY)).toBeNull();
  });

  it("fills in the fields the student has empty", () => {
    const empty = stored({
      religion: null,
      birthDate: null,
      birthPlace: null,
    });
    const row = input({
      className: "1-01",
      province: "Jawa Barat",
    });

    expect(updateOf(empty, row, DAY)).toEqual({
      fields: {
        religion: "islam",
        birthDate: "2005-08-17",
        birthPlace: "Kota Contoh",
        className: "1-01",
        province: "Jawa Barat",
      },
      email: null,
    });
  });

  it("replaces a filled field the file has otherwise", () => {
    const filled = stored({ className: "1-01", province: "Jawa Barat" });
    const row = input({
      religion: "hindu",
      className: "2-03",
      province: "Bali",
    });

    expect(updateOf(filled, row, DAY)?.fields).toEqual({
      religion: "hindu",
      className: "2-03",
      province: "Bali",
    });
  });

  it("keeps what the student has where the file's cell is empty", () => {
    const filled = stored({ className: "1-01", province: "Jawa Barat" });

    expect(updateOf(filled, input({ birthPlace: "Kota Lain" }), DAY)).toEqual({
      fields: { birthPlace: "Kota Lain" },
      email: null,
    });
  });

  it("fills in the Instansi asal of a student on the Alih program jalur only", () => {
    const row = input({
      entryPath: "transfer",
      originAgency: "Direktorat Jenderal Pajak",
    });

    expect(
      updateOf(stored({ entryPath: "transfer" }), row, DAY)?.fields,
    ).toEqual({
      originAgency: "Direktorat Jenderal Pajak",
    });
    expect(updateOf(stored({ entryPath: "regular" }), row, DAY)).toBeNull();
  });

  it("puts the file's address on an account with none or another one, and on a student with no account", () => {
    const row = input({ email: "baru.uji@kampus.example" });
    const update = { fields: {}, email: "baru.uji@kampus.example" };

    expect(updateOf(stored(), row, DAY)).toEqual(update);
    expect(
      updateOf(stored({ email: "lama.uji@kampus.example" }), row, DAY),
    ).toEqual(update);
    expect(updateOf(stored({ accountId: null }), row, DAY)).toEqual(update);
  });

  it("keeps the address where the file has none", () => {
    const withEmail = stored({ email: "lama.uji@kampus.example" });

    expect(updateOf(withEmail, input(), DAY)).toBeNull();
  });

  it("finds nothing to change when the file has what the student has", () => {
    const filled = stored({
      email: "sama.uji@kampus.example",
      className: "1-01",
    });
    const row = input({ email: "sama.uji@kampus.example", className: "1-01" });

    expect(updateOf(filled, row, DAY)).toBeNull();
  });

  it("never changes Nama, Prodi, Jalur, Jenis kelamin, Angkatan or a category", () => {
    const row = input({
      name: "Nama Lain",
      studyProgramId: 9,
      entryPath: "transfer",
      sex: "female",
      cohortYear: 2025,
      isAffirmation: true,
      isSeedling: true,
      isInternational: true,
    });

    expect(updateOf(stored(), row, DAY)).toBeNull();
  });

  it("changes the status, even when nothing else is new, and sets the Semester and Tahapan the student is in on the day given", () => {
    const row = input({ status: "on_leave", semester: 4 });
    const fourth = stored({ semester: 4, semesterInStage: 2 });
    const kept = { semester: 4, stage: 1, semesterInStage: 2 };

    expect(updateOf(fourth, row, DAY)).toEqual({
      fields: { status: "on_leave", ...kept, semesterSetOn: DAY },
      email: null,
    });
    expect(
      updateOf({ ...fourth, status: "inactive" }, input({ semester: 4 }), DAY),
    ).toEqual({
      fields: { status: "active", ...kept, semesterSetOn: DAY },
      email: null,
    });
  });

  it("keeps the status where the row has none", () => {
    const onLeave = stored({ status: "on_leave" });

    expect(updateOf(onLeave, { ...input(), status: null }, DAY)).toBeNull();
  });

  it("keeps Agama, Tanggal lahir and Tempat lahir where the row has none", () => {
    const filled = stored({ religion: "hindu", birthPlace: "Kota Lama" });
    const row = { ...input({ className: "1-01" }), religion: null };

    expect(
      updateOf(filled, { ...row, birthDate: null, birthPlace: null }, DAY),
    ).toEqual({ fields: { className: "1-01" }, email: null });
  });
});
