# Student status from a file, and the menu named Pengguna mahasiswa

## What we want

Pengaturan › Pengguna baru mahasiswa is renamed Pengguna mahasiswa. On its
Unggah berkas, the Status column of a row for a student who is already
registered now changes that student's status to Aktif, Non Aktif or Cuti,
just like changing it on the form.

## Who it is for

- Everyone who can use Unggah berkas today.

## What should happen

1. When staff open Pengaturan, then the menu and the page title say
   "Pengguna mahasiswa", and "Pengguna baru mahasiswa" is shown nowhere.
2. When staff pick a file with a row for a registered student whose Status
   is different from the student's status now, then the summary counts the
   row as "akan diperbarui" with the new status, and after "Simpan" the
   student has that status.
3. When the only difference in such a row is its Status, then the row is
   updated, not skipped as "datanya sudah sama".
4. When the Status cell is written as "nonaktif", "NON AKTIF" or with extra
   spaces, then it counts as Non Aktif; capitals and spaces do not matter
   for Aktif, Non Aktif and Cuti.
5. When the Status cell is empty, then the student keeps their status.
6. When the Status cell holds another value, then the row is skipped with
   the same reason as today.
7. When the status becomes Cuti or Non Aktif through the file, then the
   same follows as on the form: a kakak pendamping duty ends and the room
   is left. When it becomes Aktif again, it also works as on the form.
8. When staff press "Simpan", then the message counts the students whose
   status changed among the updated students.

## Not included

- Changing Nama, Prodi, Jalur, Jenis kelamin, Angkatan or the ya/tidak
  columns through a file.
- Any change to the form ("Satu mahasiswa").
- Changing older specs, which keep the old name.

## Open questions

None.

## Steps

1. [x] Rename the menu, the page and the lasting documents to Pengguna
   mahasiswa.
2. [ ] Count a different Status as "akan diperbarui" in the summary,
   reading Aktif, Non Aktif and Cuti without minding capitals or spaces.
3. [ ] Save the new status with the same follow-on effects as the form, and
   show it in the final message.
