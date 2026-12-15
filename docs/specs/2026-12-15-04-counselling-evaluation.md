# Counselling evaluation by the student

Depends on: nothing beyond what is merged
Group: Konseling

## What we want

Each time Konselor records and saves a counselling session, the student of
that session is asked to fill in "Evaluasi Penyelenggaraan Konseling" on
Profil saya: 9 statements on a scale of 1 to 5 and a required
"Saran/Masukan". Kepala Unit Pembangunan Karakter and Konselor read the
total results on Konseling, never per name.

## Who it is for

- Mahasiswa: fills in the evaluation of their own sessions, on Profil saya.
- Konselor: records sessions, and reads "Rekap Evaluasi Konseling".
- Kepala Unit Pembangunan Karakter: reads "Rekap Evaluasi Konseling".

## What should happen

- When Konselor records and saves a session of a student, then that
  student sees the panel "Evaluasi Penyelenggaraan Konseling" on Profil
  saya, with the day of the session. This holds whatever "Tindak lanjut"
  was chosen.
- The panel shows the scale (1 = Sangat tidak setuju, 2 = Tidak setuju,
  3 = Netral, 4 = Setuju, 5 = Sangat setuju), the line asking for an
  explanation in Saran/Masukan for any answer below 3, the 9 statements
  each with 1 to 5 between "Sangat Tidak Setuju" and "Sangat Setuju", and
  "Saran/Masukan".
- When the student sends it with a statement unanswered or Saran/Masukan
  empty, then nothing is saved and a message names what is missing.
- When Saran/Masukan is longer than 500 words, then nothing is saved and
  a message names the 500-word limit.
- When everything is filled in and sent, then a thank-you message shows
  and the panel for that session goes away. A sent evaluation cannot be
  changed.
- When the student has more than one session not yet evaluated, then the
  oldest shows first. Each session has one evaluation at most. The panel
  does not block anything else; it stays until filled in.
- When Konselor changes a session already recorded, then no new
  evaluation is asked. Sessions recorded before this change ask none.
- When Kepala Unit Pembangunan Karakter or Konselor opens Konseling, then
  "Rekap Evaluasi Konseling" shows, for a semester picked from a list
  (the running semester at first): the number of evaluations, for each
  statement the average and how many answered 1, 2, 3, 4 and 5, and the
  list of Saran/Masukan.
- The recap never shows a name, NIM, session day or Konselor name. While
  a semester has fewer than 3 evaluations, it shows only "Rekap tampil
  setelah ada 3 evaluasi."
- No other role, Mahasiswa included, sees the recap, and no student sees
  another student's panel.

## Not included

- A recap per student or per Konselor.
- Reminders by WhatsApp or email.

## Open questions

None.

## Steps

- [x] 1. Store one evaluation per session, with the 9 answers and
  Saran/Masukan, and add a sample student with a session waiting for it.
- [x] 2. Show the panel "Evaluasi Penyelenggaraan Konseling" on Profil
  saya for a student with a session not yet evaluated.
- [x] 3. Send the evaluation: check every answer, Saran/Masukan and the
  500-word limit, save it, thank the student and hide the panel.
- [ ] 4. Show "Rekap Evaluasi Konseling" on Konseling, per semester, for
  Kepala Unit Pembangunan Karakter and Konselor, from 3 evaluations on.
