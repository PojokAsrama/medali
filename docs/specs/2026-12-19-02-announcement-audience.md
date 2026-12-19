# Who sees a poster of Pengumuman

Depends on: 2026-12-19-01-announcement-posters, which is merged
Group: Pengumuman

## What we want

When adding or changing a poster, its manager picks who sees it: all
students, certain angkatan, or certain prodi. A student it is not meant
for does not see it.

## Who it is for

- Pegawai UPK and Kepala Unit pick who sees a poster.
- Mahasiswa see only the posters meant for them.

## What should happen

- When a manager opens the form of a new poster, then "Semua mahasiswa"
  is already picked.
- When a manager picks "Mahasiswa tertentu", then they tick one or more
  angkatan, prodi, or both. With nothing ticked the poster is refused, and
  the message says why.
- When both angkatan and prodi are ticked, then only students who match
  both see the poster. Example: angkatan 2025 and D3 Pajak means D3 Pajak
  of angkatan 2025 only.
- When a student the poster is not meant for opens Profil saya, then it is
  not there. The server also refuses them its picture. Confirmed by a
  check.
- When a manager opens the list, then it says for each poster who sees it.
- When a manager changes who sees a poster, then students see the result
  the next time they open the page.
- When a poster was added before this change, then it stays for all
  students.
- When a poster would give any student a sixth poster on one same day,
  then it is refused, and the message says why. A poster for D3 Pajak only
  takes no room from the other prodi.

## Not included

- Picking by class, Tahapan, dorm, or single students.
- The number of students who saw a poster.

## Open questions

None.

## Steps

- [x] 1. Who sees a poster is stored and decides what a student sees, with
  sample data.
- [x] 2. The choice in the form to add and to change a poster, and who sees
  each poster in the list.
- [ ] 3. The limit of five posters a day is counted per student.
