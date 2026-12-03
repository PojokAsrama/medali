# Student class up to 50 characters

## What we want

On Pengaturan › Mahasiswa, Kelas akademik of a student can hold up to 50
characters, instead of 20. The limit is the same when adding a student,
changing one, and in the student file.

## Who it is for

- Kepala Unit, Pegawai UPK and Pengelola Asrama, who manage students in
  Pengaturan › Mahasiswa.

## What should happen

1. When they type in Kelas akademik on "Input data mahasiswa", then the
   field takes up to 50 characters and no more.
2. When they save a new student with a 50-character Kelas, then the student
   is saved and the list shows that Kelas in full.
3. When they change a student on "Ubah data mahasiswa" to a Kelas of 21 to
   50 characters, then it is saved.
4. When a student file has a row whose Kelas has 50 characters, then the
   check accepts the row and saving keeps the Kelas in full.
5. When a student file has a row whose Kelas has 51 characters, then the
   check refuses that row with "Kelas akademik paling banyak 50 karakter."

## Not included

- Other limits on the student form.
- How long Kelas texts look on other screens.

## Open questions

None.

## Steps

1. [ ] Raise the Kelas akademik limit to 50 characters for the student form
   and the student file, and update the checks that expect 20.
