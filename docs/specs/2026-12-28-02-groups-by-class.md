# Groups by academic class

## What we want

On Pengasuh › Penetapan angkatan baru, step "2. Bentuk kelompok" gets a
second way to form the groups: "Mengikuti kelas akademik". It makes one
group of each Kelas akademik, as kept in the student data, without a file.
The result is a draft, as with a file.

## Who it is for

- Pegawai UPK and Kepala Unit, who prepare a draft.
- Kepala UPK, who submits and fixes it, as now.

## What should happen

1. When Pegawai UPK or Kepala Unit open "2. Bentuk kelompok", then they
   choose between "Unggah berkas" and "Mengikuti kelas akademik". "Unggah
   berkas" is chosen first and works as now.
2. When they choose "Mengikuti kelas akademik" and press "Lihat
   pembagian", then before anything is saved they see each group with its
   program studi and number of members, and how many students have no
   Kelas akademik.
3. When students of one Tahapan, program studi and jalur have the same
   Kelas akademik, then they are one group, named after the class. Letter
   case and extra blanks make no difference.
4. When two program studi or jalur use the same class name, then their
   students are never mixed: each gets its own group, and the names tell
   them apart.
5. When a class name is longer than 40 characters, then the group's name
   is cut to 40.
6. When a student has no Kelas akademik, then they stay without a group
   and can be added with "Tambah anggota".
7. When they press "Simpan", then the draft shows these groups with no
   mentor. When a draft exists, the app asks first, and after a yes the
   whole draft is replaced, mentors included.
8. When a draft is saved this way, then moving members, choosing mentors,
   "Ajukan ke Kepala UPK" and "Tetapkan" work as now.
9. When a student's Kelas akademik changes later, then their group stays
   the same. Confirmed by a check.
10. When a role that may not prepare a penetapan asks for the split or
    saves it, then it is refused. Confirmed by a check.

## Not included

- Changing groups already in force in the middle of a semester.
- Splitting a large class or joining small ones automatically.
- Correcting how a class is written in the student data.

## Open questions

None.

## Steps

1. [x] Make the groups from the waiting students' classes, with checks.
2. [x] Save them as the draft, with checks of who may.
3. [ ] Show the choice, the summary and "Simpan" on "2. Bentuk kelompok".
