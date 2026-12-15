# SRQ-20 screening when registering for counselling

Depends on: nothing beyond what is merged
Group: Konseling

## What we want

When registering for counselling, a student must fill in "Skrining
Kondisimu (SRQ-20)": 20 Ya/Tidak questions and "Keterangan lebih lanjut
yang ingin disampaikan". On Konseling, "Daftar mahasiswa" gets a "Skor
SRQ-20" column right of "Jadwal", and right of that a "Skrining Awal"
column with a red label "Ada pikiran mengakhiri hidup" when the student
answered Ya to "Apakah Anda mempunyai pikiran untuk mengakhiri hidup?".
The counsellor reads all answers and the Keterangan under "Buka".

## Who it is for

- Fill in the screening: Mahasiswa.
- See the score, the label, the answers and the Keterangan: Konselor.

## What should happen

- When a student opens "Daftar konseling sukarela", then they see the
  "Skrining Kondisimu (SRQ-20)" section with its intro text, the 20
  questions below (each Ya / Tidak, none picked at first) and
  "Keterangan lebih lanjut yang ingin disampaikan", all required.
  "Ceritakan singkat" stays as it is.
- When a student sends the form with an unanswered question, an empty
  Keterangan, or a Keterangan over 500 words, then the form is not sent,
  a message in Bahasa Indonesia says what is missing, and what was filled
  in stays.
- When a counsellor opens "Daftar mahasiswa", then "Skor SRQ-20" shows
  the number of Ya answers (0–20), right of "Jadwal", as a plain number
  with no colour.
- When that student answered Ya to the question about ending their life,
  then the "Skrining Awal" column shows the red label "Ada pikiran
  mengakhiri hidup"; with Tidak it is empty.
- When the counsellor presses "Buka" for a student with a screening, then
  they see the 20 questions with that student's Ya/Tidak answers and the
  Keterangan, read-only.
- When a student has registered more than once, then the score, the
  label, the answers and the Keterangan come from their latest
  registration.
- When a student has no screening, because they registered before this
  change or were only scheduled by a counsellor, then the score shows
  "—", there is no label, and "Buka" shows no screening.
- When viewed on a phone, then the score, the label, the answers and the
  Keterangan are shown too.
- When someone without access to "Daftar mahasiswa" uses the app, then
  they never receive a student's answers, score or Keterangan. Confirmed
  by a check.
- The preview's sample data has students with a low score, a high score,
  the red label, and no screening.

## The questions

Intro text: "Untuk lebih mengerti kondisi kesehatan Anda, terdapat 20
pertanyaan yang harus diisi, yang berhubungan dengan keluhan atau masalah
tertentu yang mungkin dirasakan mengganggu Anda selama 30 hari terakhir.
Jika keluhan / masalah yang ditanyakan sesuai dengan keadaan Anda, maka
isikan YA, sedangkan jika keluhan / masalah tersebut tidak dialami atau
tidak sesuai dengan keadaan Anda maka isikan TIDAK. Skrining ini
dilakukan untuk mengetahui kondisi Anda sebelum konseling, bersifat
RAHASIA dan hanya akan digunakan untuk kepentingan Konseling dan
Coaching, PKN STAN."

1. Apakah Anda sering menderita sakit kepala?
2. Apakah Anda tidak nafsu makan?
3. Apakah Anda sulit tidur?
4. Apakah Anda mudah takut?
5. Apakah Anda merasa tegang, cemas atau khawatir?
6. Apakah tangan Anda gemetar?
7. Apakah pencernaan Anda terganggu / buruk?
8. Apakah Anda sulit untuk berpikir jernih?
9. Apakah Anda merasa tidak bahagia?
10. Apakah Anda menangis lebih sering?
11. Apakah Anda merasa sulit untuk menikmati kegiatan sehari-hari?
12. Apakah Anda sulit untuk mengambil keputusan?
13. Apakah pekerjaan Anda sehari-hari terganggu?
14. Apakah Anda tidak mampu melakukan hal-hal yang bermanfaat dalam hidup?
15. Apakah Anda kehilangan minat pada berbagai hal?
16. Apakah Anda merasa tidak berharga?
17. Apakah Anda mempunyai pikiran untuk mengakhiri hidup?
18. Apakah Anda merasa lelah sepanjang waktu?
19. Apakah Anda mengalami rasa tidak enak di perut?
20. Apakah Anda mudah lelah?

## Not included

- The screening is not shared through "Publikasi".
- The student does not see their own score.
- No colour for a high score, and no sorting or filtering by score.
- The answers cannot be changed after the form is sent.

## Open questions

None.

## Steps

- [x] 1. Store the 20 answers and the Keterangan with each registration,
  and add the required "Skrining Kondisimu (SRQ-20)" section and its
  checks to the form.
- [ ] 2. Send the latest score and the answer about ending one's life of
  each student to "Daftar mahasiswa", for counsellors only, and add them
  to the sample data.
- [ ] 3. Show the "Skor SRQ-20" column and the red "Skrining Awal" label
  right of "Jadwal", on a wide screen and on a phone.
- [ ] 4. Show the answers and the Keterangan in the "Buka" panel.
