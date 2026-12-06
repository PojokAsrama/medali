# Faster Mahasiswa menu

## What we want

The Mahasiswa menu opens noticeably slower than other menus. It asks the
database about 13 questions per opening, in 4–5 rounds that wait on each
other; 7 of them only count the numbers in the filter bar. This work asks
fewer questions and waits fewer rounds, without changing anything the user
sees.

## Who it is for

Every role that can open Mahasiswa.

## What should happen

- When anyone opens Mahasiswa, with or without filters, then the list, the
  page numbers and every count in the filter bar (Prodi, Jalur, Kategori,
  Tahap, Provinsi, Instansi, Asrama) are the same as before.
- When anyone opens Mahasiswa, then the counts in the filter bar come from
  at most 2 database questions instead of 7 (confirmed by a check).
- When anyone opens Mahasiswa, then the questions that do not need each
  other's answers are asked together, so the page waits at most 3 rounds
  (confirmed by a check).
- When Mahasiswa is opened on the preview before and after this change,
  then the time it takes is written in the PR, and the "after" time is
  shorter.
- When a role with fewer rights (for example Ketua Program Studi) opens
  Mahasiswa, then it still sees and counts only its own students.

## Not included

- Dashboard asrama (its own spec).
- Storing the dorm each student lives in, instead of working it out each
  time.
- The detail window that opens when a name is chosen.

## Open questions

None.

## Steps

1. [ ] Count all filter-bar choices in at most 2 database questions, with
   the same numbers as before.
2. [ ] Ask the questions that do not depend on each other at the same time,
   so opening the page waits at most 3 rounds.
