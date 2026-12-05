# Student semester and tahapan

## What we want

Kepala Unit Pembangunan Karakter sets each student's Semester (Semester 1
to Semester 8) and Tahapan (Penanaman, Penumbuhan, Pengembangan,
Pematangan) in Pengaturan > Pengguna mahasiswa, by hand or from the
student file. From then on a student's current semester and tahap come
from what was entered, and move on by themselves with each new academic
period, not from their angkatan.

## Who it is for

- Kepala Unit Pembangunan Karakter, who enters them.
- Every role that sees a student's semester or tahap.

## What should happen

- When Kepala Unit adds or edits a student, then the form has a required
  Semester list (Semester 1 to Semester 8) and a required Tahapan list,
  and both are saved. They may be any pair: Semester 3 with Penanaman is
  allowed.
- When Kepala Unit uploads the student file with the columns `semester`
  and `tahapan`, then new students get those values and existing students
  get theirs changed, the same way status is changed now.
- When a file row has an empty or unknown semester or tahapan, then the
  preview marks that row and it is not saved.
- When this change goes live, then every existing student has a Semester
  and Tahapan, filled once from the angkatan calculation of the running
  period, or of the last period when none runs, or Semester 1 and
  Penanaman when there has never been a period.
- When a new academic period begins, then each active student's Semester
  goes up by one, and stays at Semester 8 once there. Inactive students
  do not move.
- When an active student has spent two semesters in a Tahapan and a new
  academic period begins, then their Tahapan moves to the next one.
  Pematangan is the last and does not move.
- When Kepala Unit sets or changes a Tahapan, then that semester counts as
  the student's first in it, except Semester 2 with Penanaman, 4 with
  Penumbuhan, 6 with Pengembangan and 8 with Pematangan, which count as
  the second. Example: Semester 3 Penanaman becomes Semester 4 Penanaman,
  then Semester 5 Penumbuhan; Semester 2 Penanaman becomes Semester 3
  Penumbuhan.
- When anyone opens the student list, the student detail or Profil saya,
  then the semester and tahap shown are the student's own, and the Tahap
  filter of the student list goes by Tahapan.
- When a student's Tahapan is Penanaman, then the dorm rule counts them as
  living in the dorm, as semester 1 and 2 do today; other tahapan do not.
- When a PPKS activity of a semester is scheduled in the running period,
  then it is meant for the students whose Tahapan is the tahap of that
  semester. Example: an activity of Semester 1 or Semester 2 is meant for
  every Penanaman student.
- When Kurikulum or the Dashboard counts students per tahap, then it
  counts by Tahapan; a count per semester counts by Semester.

## Not included

- Past periods: closed semesters, the semester on the day of an old
  penalty, and who past schedules were meant for still go by angkatan.
  A next spec keeps each student's semester and tahapan per period.
- Angkatan stays, and still drives Penetapan angkatan baru, mentor groups
  and surveys.

## Open questions

None.

## Steps

1. [x] Keep a Semester and a Tahapan for each student, and fill in every
   existing student.
2. [x] Add Semester and Tahapan to the add and edit forms of Pengguna
   mahasiswa.
3. [x] Add the `semester` and `tahapan` columns to the student file, for new
   and existing students.
4. [x] Move active students on by one semester, and to the next Tahapan after
   two semesters in it, when a new academic period begins.
5. [x] Show the student's own semester and tahap in the student list and its
   Tahap filter, the student detail and Profil saya.
6. [x] Make the dorm rule go by Tahapan Penanaman.
7. [x] Make Kurikulum, the Dashboard and who PPKS activities of the running
   period are meant for go by Tahapan and Semester.
8. [x] Write in the lasting docs that a student's semester and tahap come from
   what was entered, not from their angkatan.
