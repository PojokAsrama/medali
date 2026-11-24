# Move a student to any group on Penetapan angkatan baru

Depends on: Manage groups on Penetapan angkatan baru

## What we want

On the Pengasuh tab "Penetapan angkatan baru", step 3, "Pindahkan ke…"
lists every other group of the draft, of any prodi or jalur, each with
its mentor, so staff move a student by choosing a mentor. The mentor
choice already offers mentors of every prodi and stays as it is.

## Who it is for

- Pegawai UPK and Kepala Unit, the roles that already prepare a draft.

## What should happen

- When Pegawai UPK or Kepala Unit open "Anggota" of a group and open
  "Pindahkan ke…", then it lists every other group of the draft, each as
  "group name · mentor name", or "group name · belum ada pengasuh" when
  no mentor is chosen yet.
- When they choose a group of another prodi or jalur, then the student
  moves there at once, both groups' member and putra / putri counts
  change, and "Riwayat proses" adds the line.
- When a group then holds more than one prodi or jalur, then it shows
  "Campuran", and "Ajukan ke Kepala UPK" and "Tetapkan" still work, as
  with "Tambah anggota".
- When the moved student's own prodi or jalur changes later, then the
  existing note still blocks submitting and fixing.
- When the mentor choice of a group is opened, then it still lists
  mentors of every prodi, those of the same jurusan first and marked ✓.
- When any other role sends a move, then the server refuses it.
  Confirmed by a check.
- When the tab opens on a phone, then the longer names in "Pindahkan
  ke…" fit with no sideways scroll.

## Not included

- Changing groups already in force after "Tetapkan"; that goes through
  mentor replacement.

## Decided

1. "Pindahkan ke…" shows every other group of the draft, each with the
   name of its mentor.
2. The mentor choice keeps the same jurusan first and the ✓ mark, since
   mentors of every prodi can already be chosen.
3. A group with no mentor yet is still listed, with "belum ada
   pengasuh".

Decided while building, where the spec gave no answer:

4. "Pindahkan ke…" and "Tambah anggota" save a move the same way, so a
   refused move shows the same message as "Tambah anggota".

## Steps

- [x] 1. Moving is allowed to any group of the draft, with the
  student's own prodi and jalur noted, with a check.
- [x] 2. "Pindahkan ke…" lists every other group with its mentor, and
  the phone layout.
