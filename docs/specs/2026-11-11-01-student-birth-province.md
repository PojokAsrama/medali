# Student birth province

## What we want

The province kept for each student stops meaning "Provinsi domisili" and
means the province where the student was born. Every screen that shows
it, filters by it or uses it to form groups says "tempat lahir" instead
of "domisili" or "provinsi". Provinces saved before this change were
domicile, so they are cleared.

## Who it is for

Kepala Unit, Pelaksana UPK and Pengelola Asrama, who input students and
form groups, and every role that sees Daftar mahasiswa, the student
detail or Dasbor.

## What should happen

- When staff open "Formulir" or press "Ubah", then they see "Provinsi
  tempat lahir" with the same list of provinces, in place of "Provinsi
  domisili".
- When staff save a student with a Provinsi tempat lahir, then it is
  kept, and "Ubah" shows it again.
- When anyone opens a student's detail, then it shows "Tempat lahir" in
  place of "Provinsi (domisili sesuai NIK)".
- When anyone opens Daftar mahasiswa, then the column and the filter are
  named "Tempat lahir", with "Semua tempat lahir" for no filter, and the
  filter still works.
- When anyone opens Dasbor, then the filter is named "Tempat lahir", with
  "Semua tempat lahir", and it still works.
- When staff form groups, then the choice reads "Seimbang jenis kelamin
  dan tempat lahir", the text under it says the same, and groups are
  still spread by province.
- When staff press "Unduh templat CSV", then the file has a "tempat
  lahir" column in place of "provinsi", with a made-up province in the
  example row.
- When a CSV file has no "tempat lahir" column, such as an old file with
  "provinsi", then nothing is saved and a message names the missing
  column.
- When a CSV row has a "tempat lahir" that is not in the list, then that
  row is skipped, with the reason shown under "Lihat baris yang
  dilewati".
- When a student was saved before this change, then their tempat lahir
  shows "—" until someone sets it with "Ubah".
- When the preview opens, then the made-up sample students have a
  made-up tempat lahir.

## Not included

- Typing a city or regency (kota/kabupaten) as the place of birth: only a
  province is kept.
- Keeping the domicile province anywhere.
- The "Provinsi" level in SKPM, which is something else.

## Open questions

None.

## Steps

- [ ] 1. The saved provinces are cleared, and sample students get a
  made-up tempat lahir.
- [ ] 2. "Formulir", "Ubah" and the student detail say tempat lahir.
- [ ] 3. Daftar mahasiswa and Dasbor name their column and filters
  "Tempat lahir".
- [ ] 4. The group-forming choice and its text say tempat lahir.
- [ ] 5. "Unggah berkas" and the template use the "tempat lahir" column.
