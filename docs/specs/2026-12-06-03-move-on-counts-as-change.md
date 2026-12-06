# Move-on counts as a change

## What we want

When a new academic period begins, each Aktif student moves on one
semester, but their record does not count it as a change. So an edit form
in Pengguna mahasiswa opened before the move-on and saved after it puts
the old Semester and Tahapan back, unseen. The move-on counts as a change,
so that save is refused like any other change made meanwhile.

## Who it is for

- Kepala Unit, who changes students in Pengguna mahasiswa or with the
  student file.

## What should happen

- When Kepala Unit opens a student's edit form, a new period then begins
  and a page is opened, and Kepala Unit saves the form, then the save is
  refused with "Data mahasiswa ini sudah diubah orang lain. Muat ulang
  halaman, lalu ulangi perubahan Anda." The moved-on Semester and Tahapan
  stay.
- When Kepala Unit reloads the page and saves again, then the change is
  kept.
- When a student file is checked before the move-on and applied after it,
  then those rows are refused with "Data mahasiswa ini baru saja diubah
  orang lain. Unggah berkas lagi untuk baris ini."
- When a student does not move (not Aktif, or already Semester 8 and
  Pematangan), then their record does not count as changed.
- When no new period begins, then forms save as before.

These are confirmed by checks. On the Render preview, Kepala Unit tries
the first two by adding a period that starts today, with sample data.

## Not included

- Any change to the screens or messages.

## Open questions

None.

## Steps

1. [ ] Count each student's move-on as a change to their record, with
   checks for the edit form and the student file.
