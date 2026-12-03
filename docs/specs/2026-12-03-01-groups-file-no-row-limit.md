# Groups file without a row limit

## What we want

On Pengasuh › Penetapan angkatan baru, step "2. Bentuk kelompok", the
groups file (NIM, Nama Kelompok) is no longer limited to 1.000 rows, so
one file can hold a whole new angkatan. The 1 MB file size limit stays.

## Who it is for

- Pegawai UPK and Kepala Unit, who upload the groups file.

## What should happen

1. When Pegawai UPK or Kepala Unit open "2. Bentuk kelompok", then the
   note under the file picker no longer says "paling banyak 1.000 baris",
   only the 1 MB limit.
2. When they pick a groups file with more than 1.000 rows and under 1 MB,
   then they see the summary with all rows counted, and no refusal about
   the number of rows.
3. When they press "Simpan" for that file, then the draft holds every
   group and member from the file.
4. When they pick a file larger than 1 MB, then it is refused as now.
5. When files are uploaded on other pages, such as Mahasiswa, SIKU or
   SKPM, then their 1.000-row limit stays as now (confirmed by a check).

## Not included

- Changing the 1 MB limit.
- Changing the row limit of any other upload.

## Open questions

None.

## Steps

1. [ ] Let the groups file hold more than 1.000 rows, keeping the 1 MB
   limit, with a check.
2. [ ] Remove the row limit from the note under the file picker on
   "2. Bentuk kelompok".
