# Groups from a file

## What we want

On Pengasuh › Penetapan angkatan baru, step "2. Bentuk kelompok" forms the
groups from an uploaded file with two columns, NIM and Nama Kelompok,
instead of "Ukuran target" and "Metode pembagian". The file becomes the
draft. Choosing mentors, "Ajukan ke Kepala UPK" and "Tetapkan" then work
as now.

## Who it is for

- Pegawai UPK and Kepala Unit, who prepare a draft.
- Kepala UPK, who submits and fixes it, as now.

## What should happen

1. When Pegawai UPK or Kepala Unit open "2. Bentuk kelompok", then they
   see a file picker and a link to download a sample file, and no longer
   "Ukuran target" or "Metode pembagian".
2. When they pick a CSV file, then before anything is saved they see a
   summary: how many groups, how many members, how many new students of
   the angkatan are not in the file, and each skipped row with its reason.
3. When a row's NIM is unknown, is not a new student of this angkatan,
   appears twice, or its Nama Kelompok is empty or longer than 40
   characters, then that row is skipped with that reason, and the other
   rows are kept.
4. When one Nama Kelompok holds students of different program studi or
   jalur, then every row of that group is skipped with "kelompok berisi
   prodi/jalur berbeda".
5. When they press "Simpan", then the draft shows one group per Nama
   Kelompok, with the name from the file, its members and no mentor.
6. When a new student of the angkatan is not in the file, then they stay
   without a group and can be added with "Tambah anggota".
7. When the angkatan already has a draft and a file is saved, then the
   app asks first, and after a yes the whole draft is replaced, mentors
   included.
8. When a file is saved, then choosing mentors, "Isi otomatis yang
   kosong", "Ajukan ke Kepala UPK" and "Tetapkan" work as now.

## Not included

- Choosing mentors from the file.
- Changing groups already in force.
- The old automatic split by size and method.

## Open questions

None.

## Steps

1. [ ] Read and check the file rows against the angkatan's new students,
   with a check.
2. [ ] Show the summary and the sample file on "2. Bentuk kelompok", in
   place of "Ukuran target" and "Metode pembagian".
3. [ ] Save the file as the draft, asking first when a draft exists, with
   a check.
4. [ ] Remove the old automatic split.
