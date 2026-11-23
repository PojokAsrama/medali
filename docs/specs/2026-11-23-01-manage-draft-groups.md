# Manage groups on Penetapan angkatan baru

Depends on: New intake assignment

## What we want

While an angkatan is still a draft, staff arrange its groups by hand on
the Pengasuh tab "Penetapan angkatan baru": add a group, rename a group,
delete an empty group, and add a member to a group, which moves that
student out of the group they were in, from any prodi or jalur.

## Who it is for

- Pegawai UPK and Kepala Unit, the roles that already prepare a draft.

## What should happen

- When Pegawai UPK or Kepala Unit press "Tambah kelompok" in step 3,
  choose a prodi and jalur of the angkatan and save, then a new empty
  group appears. Its name is filled in with the next free code, such as
  "KP 26-D3PJK-03", and can be changed before saving. "Riwayat proses"
  adds the line.
- When they press "Ubah nama" on a group and save a name, then that name
  replaces the code wherever the group shows: in the draft, and after
  "Tetapkan" on "Kelompok pengasuhan" and on the mentor's pages.
  "Riwayat proses" adds the line.
- When the name is empty, longer than 40 characters, or used by another
  group of the same angkatan, then nothing is saved and the message says
  why.
- When they press "Hapus" on a group with no members and confirm, then
  the group and its mentor choice leave the draft. "Riwayat proses" adds
  the line.
- When the group still has members, then "Hapus" is off, with the note
  "Pindahkan dulu anggotanya."
- When they press "Tambah anggota" on a group and choose a student who is
  in another group of the draft, of any prodi or jalur, then the student
  moves to this group, and both groups' member and putra / putri counts
  change.
- When a group holds members of more than one prodi or jalur, then its
  prodi shows "Campuran", it keeps the prodi it was made with for "same
  jurusan first" in the mentor choice, and "Ajukan ke Kepala UPK" and
  "Tetapkan" still work.
- When a member's own prodi or jalur changed after forming, then the
  existing note still blocks submitting and fixing.
- When the draft is Diajukan, then Kepala Unit can still make these
  changes, as with other changes now. When the angkatan is Ditetapkan,
  then the buttons are not shown.
- When any other role sends one of these changes, then the server
  refuses it. Confirmed by a check.
- When the tab opens on a phone, then the new buttons fit with no
  sideways scroll.

## Not included

- Changing groups already in force after "Tetapkan"; that goes through
  mentor replacement.

## Decided

1. The name is the group's whole name. It starts as the code and
   replaces it everywhere once changed.
2. The name carries over to the groups in force at "Tetapkan".
3. Only an empty group can be deleted.
4. A name is at most 40 characters and unique within its angkatan.
5. A student can be moved to a group of another prodi or jalur.
6. Kepala Unit keeps the right to change a submitted draft.

Decided while building, where the spec gave no answer:

7. A group that was never renamed has no stored name and shows its
   code, so existing groups need no change.
8. A name may not match another group of the draft or a group in force
   of the angkatan, ignoring letter case and spaces at either end.
9. "Tambah kelompok" offers the prodi and jalur the draft's groups hold.
   The new group's number is one after the highest of the draft and the
   groups in force there.
10. "Riwayat proses" has its own line for adding, renaming and deleting.
    "Tambah anggota" writes "Menyimpan draf", as a move does.
11. A student moved to another prodi or jalur has their own prodi and
    jalur noted at that moment. The draft is held back only when that
    changes later.
12. A group shows "Campuran" when its members hold more than one prodi
    or jalur, and also when they all hold one that is not the group's
    own, so the prodi shown is never wrong.
13. "Tambah anggota" is a choice above the member list when "Anggota" is
    open, listing students of every other group under that group's name.
14. The note for an empty group points to "Tambah anggota" or deleting
    it, not to "Bentuk ulang", which would undo the arrangement.

## Steps

- [x] 1. Groups in a draft and in force have a name, starting as the
  code, carried over at "Tetapkan" and shown in place of the code.
- [x] 2. "Tambah kelompok", with its check.
- [x] 3. "Ubah nama" with its rules, with a check.
- [x] 4. "Hapus" for an empty group, with a check.
- [x] 5. "Tambah anggota" from any group, with "Campuran" and the
  relaxed submit rule.
- [x] 6. Refusals for other roles, and the phone layout.
