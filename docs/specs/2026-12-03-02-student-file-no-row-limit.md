# Student file without a row limit

## What we want

On Pengaturan › Mahasiswa, the file uploaded under "Unggah berkas" is no
longer limited to 1.000 rows, so one file can hold a whole new angkatan.
The 1 MB file size limit stays.

## Who it is for

- Kepala Unit, Pegawai UPK and Pengelola Asrama, who upload the student
  file.

## What should happen

1. When they open "Unggah berkas", then the note under the file picker no
   longer says "paling banyak 1.000 baris", only the 1 MB limit.
2. When they pick a student file with more than 1.000 rows and under 1 MB,
   then they see the summary with all rows counted, and no refusal about
   the number of rows.
3. When they save that file, then every valid student in it is added or
   updated.
4. When they pick a file larger than 1 MB, then it is refused as now.
5. When files are uploaded on other pages, such as SIKU, SKPM, Penilaian
   jasmani or Penilaian karakter, then their 1.000-row limit stays as now
   (confirmed by a check).

## Not included

- Changing the 1 MB limit.
- Changing the row limit of any other upload.

## Open questions

None.

## Steps

1. [x] Let the student file hold more than 1.000 rows, keeping the 1 MB
   limit, with a check; a file of nearly 1 MB is still checked and saved
   quickly.
2. [ ] Remove the row limit from the note under the file picker on
   "Unggah berkas".
