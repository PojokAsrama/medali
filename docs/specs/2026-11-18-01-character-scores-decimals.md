# Character scores 0–100 with two decimals

Depends on: nothing beyond what is merged
Group: Penilaian

## What we want

On "Asesmen karakter", each of the six MEDALI scores may be from 0 to
100, with up to two decimals, such as 72,5 or 85,25. Today a score below
40 or with decimals is refused. After this change the score is saved
exactly as typed and shown with its decimals, and Rerata is shown with
two decimals too.

## Who it is for

- Enter: Kepala Unit and Penilai Mahasiswa.
- Read: Direktur / Wakil Direktur, Ketua Program Studi, Pengasuh, and the
  student on Profil saya.

## What should happen

- When Kepala Unit or Penilai Mahasiswa picks a student under "Input
  capaian MEDALI", then each slider runs from 0 to 100 in whole steps and
  starts at the latest score, or at 75. A number box beside each slider
  takes a score with up to two decimals, and the slider follows it.
- When they type "85,25" or "85.25", then both are read as 85,25.
- When they type "85,255", or a score outside 0–100, then nothing is
  saved and the message says "Skor harus angka 0–100, paling banyak 2
  angka di belakang koma."
- When they set Mandiri to 0, then it shows Level 1, "Pratinjau medali"
  draws that corner at the middle, and "Simpan asesmen" saves it.
- When a score has decimals, then its level follows the limits exactly:
  64,99 is Level 1 and 65,00 is Level 2. Confirmed by a check.
- When anyone looks at a score (the list, the history, the student
  detail, Profil saya), then it is written with two decimals: "85,25",
  "72,50", "80,00".
- When anyone looks at an assessment, then Rerata is written with two
  decimals, such as "84,96", in the list, the history, "Pratinjau
  medali", "Rerata capaian", the student detail, Profil saya and the
  Dashboard. The predikat follows Rerata as shown: 84,96 is Perak, 85,00
  is Emas; six scores of 30 give 30,00 and Perlu pembinaan. Confirmed by
  a check.
- When anyone looks at the medal or the history chart, then 0 is at the
  middle and 100 at the outer ring.
- When a student is under a discipline penalty, then the cap stays 70:
  70,00 is allowed and 70,01 is refused.
- When they upload a file with "Unggah berkas", then a score 0–100 with
  up to two decimals, with a comma or a dot, is ready; any other is
  skipped with "Skor harus angka 0–100, paling banyak 2 angka di
  belakang koma". The note above the upload says the same range.
- When a score outside 0–100 or with more than two decimals is sent by
  hand, then the server and the database refuse it. Confirmed by a check.
- Assessments already saved keep their scores and show as "80,00".

## Not included

- The level and predikat limits (65, 75, 85) stay as they are.
- Other score screens: Penilaian jasmani, SIKU, SKPM, Nilai pengasuhan.

## Decided

1. 0 sits at the middle of the medal, so the drawing matches the range.
2. Rerata is shown with two decimals, and the predikat follows it as
   shown.
3. Every score is written with two decimals, as on Penilaian jasmani.
4. A number box beside each slider takes decimals; the slider moves in
   whole steps.
5. A dot is read the same as a comma.

## Steps

- [x] 1. A score is stored from 0 to 100 with up to two decimals, and
  the level, Rerata and predikat rules handle decimals, with checks.
- [x] 2. The sliders with the number box, the medal and the history
  chart use the new range.
- [x] 3. Scores and Rerata show with two decimals in the list, the
  history, the student detail, Profil saya and the Dashboard.
- [x] 4. "Unggah berkas" accepts the new range and decimals.

## Decisions made while building

The spec did not say, so these were decided:

6. The database keeps each score as typed and refuses a third decimal,
   rather than rounding it away.
7. A slider moved writes its whole score in the number box with two
   decimals, such as 81,00. A typed score above 70 for a student under
   a discipline penalty is refused when saved, with the message that
   already says so.
8. In "Unggah berkas", a row with more cells than its columns, as an
   unquoted decimal comma makes, is skipped with the same message as
   on Penilaian jasmani, rather than saved with shifted scores.
9. The averages of each value on the Dashboard stay at one decimal,
   as other averages there; only Rerata gets two.
10. The scores beside the corners of the medal stay whole numbers.
