# Remove dashboard sick residents

Undoes: Dashboard sick residents
Group: Asrama

## What we want

Undo the change "Dashboard sick residents": the table "Mahasiswa asrama
yang sedang sakit" is removed from Asrama › Dashboard asrama, which goes
back to how it was before. The owner decided the table is not wanted on
Dashboard asrama. The Hapus button on Asrama › Kesehatan, added after it,
stays.

## Who it is for

Kepala Unit, Pengelola Asrama, BAM - BPHK and BAM - Kesehatan, the roles
that saw the table.

## What should happen

- When one of these roles opens Dashboard asrama, then they see the
  counts of "Kesehatan jasmani penghuni" with no table of sick residents
  and no link "Lihat semua" under them.
- When Direktur or Ketua Program Studi opens Dashboard asrama, then they
  still see numbers only.
- When one of the roles allowed opens Asrama › Kesehatan, then the list
  "Mahasiswa asrama yang sakit" and its Hapus button work as before.
- When the app is checked, then no data and no table has changed.
  Confirmed by a check.

## Not included

- Undoing the Hapus change on Kesehatan.
- Any change to the database.
- Removing the spec "Dashboard sick residents"; it stays as history.

## Decided

1. The spec "Dashboard sick residents" stays in the repo as history.
2. The reason: the owner decided the table is not wanted on Dashboard
   asrama.

## Steps

- [ ] 1. Remove the table, its reading of the data and its checks, so
  Dashboard asrama is as before and Kesehatan is unchanged.
