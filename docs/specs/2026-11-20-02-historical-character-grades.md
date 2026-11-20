# Historical character grades by file upload

Depends on: Closing a semester, Grades of a closed semester
Group: Penilaian

## What we want

Grades of semesters from before the app can be brought in. On Penilaian
> Penilaian karakter, Kepala Unit picks one academic period that has
ended and is not closed, and uploads one CSV file with each student's
four parts. The app works out Nilai akhir and Huruf with "Skema bobot",
and keeps them as the fixed grades of that period, as "Tutup semester"
does. Uploading is the only way in; there is no form for one student.

## Who it is for

- Upload: Kepala Unit only.
- Read: the roles that already read the grades of a closed semester.

## What should happen

- When Kepala Unit opens Penilaian karakter, then they see "Unggah nilai
  historis" with "Periode akademik", the columns (nim, kehadiran,
  pengasuhan, siku, skpm), the note "Nilai 0–100, paling banyak 1 angka
  di belakang koma. SIKU bilangan bulat.", "Unduh templat CSV" and a
  place to pick or drop a file. Other roles do not see it.
- When they open "Periode akademik", then it lists only periods that have
  ended and are not closed, newest first. With none it says "Tidak ada
  periode yang sudah berakhir dan belum ditutup." and no file can be
  picked.
- When they pick a period and a file, then nothing is saved yet: they
  see how many rows are ready, the first six with Nilai akhir and Huruf,
  and under "Lihat baris yang dilewati" each skipped row with its number
  and reason.
- When a row breaks a rule, then it is skipped: "NIM tidak ada dalam data
  mahasiswa" or "Nilai harus angka 0–100, paling banyak 1 angka di
  belakang koma". A comma and a dot both count as the decimal mark. A
  student of any status counts; a removed one does not.
- When kehadiran, pengasuhan or skpm is empty, then the row is ready as
  "Belum lengkap", with no Nilai akhir. SIKU may not be empty.
- When a student is in the file twice, then the last row is used and the
  preview says "(n) NIM ganda (dipakai baris terakhir)".
- When they press "Simpan (n) baris", then the period becomes "Ditutup"
  with the weights and letter limits of "Skema bobot", the message says
  "Nilai historis (period) tersimpan: (n) mahasiswa.", and the period
  shows in the choice "Semester" with its rows. "Batal" saves nothing.
- When the period is chosen in "Semester", then the list shows the
  uploaded parts, Nilai akhir, Huruf and Keterangan, with the line
  "Nilai semester (period), diunggah (date). Tidak berubah lagi."
- When the period is already closed, the file is not CSV, empty, lacks a
  column, has more than 2,000 rows or is larger than 1 MB, then nothing
  is saved and the message says what is wrong.
- When anyone but Kepala Unit sends an upload by hand, or a period that
  has not ended or is closed, then it is refused. Confirmed by a check.
- When "Simpan" is pressed twice, or two people save the same period at
  once, then it is saved once; the whole file or nothing. A line goes to
  the change log: who, when, the period, the file name and the counts.
  Confirmed by a check.
- When used on a phone, then the preview scrolls inside its box with no
  sideways page scroll.

## Not included

- Uploading the six MEDALI scores of past semesters on Asesmen karakter.
- Changing or taking back an uploaded period; like a closed semester, it
  stays as it is.
- Excel files, and keeping the uploaded file.
- The limit of 70 under a discipline penalty: the file's values are kept
  as given.
- Making academic periods: old periods are added first on Pengaturan >
  Periode akademik.

## Open questions

None.

## Steps

- [x] 1. The rules that read the file and decide, row by row, ready or
  skipped and why, with Nilai akhir and Huruf, with checks.
- [x] 2. "Unggah nilai historis" shows for Kepala Unit with "Periode
  akademik", the note and "Unduh templat CSV".
- [x] 3. Picking a period and a file shows the preview.
- [x] 4. "Simpan (n) baris" keeps the rows as the fixed grades of that
  period, closes it and logs it, with the refusals and their checks.
- [x] 5. The uploaded period shows in "Semester" with its line.

## Decisions made while building

The spec did not say, so these were decided:

1. The right to upload is the right to close a semester, which only
   Kepala Unit has: an upload closes the period as "Tutup semester"
   does. The list of rights is not changed.
2. An empty or not whole SIKU skips the row with its own reason, "SIKU
   harus bilangan bulat 0–100.", so the reason says what to fix. A row
   with more cells than its columns, as an unquoted decimal comma makes,
   is skipped with the message the other uploads use.
3. "Periode akademik" starts with "Pilih periode", and no file can be
   picked until a period is. Picking another period clears the preview.
4. A file over 2,000 rows is told to drop the rows it does not need,
   not to be split: a period takes one file only.
5. Periods may be uploaded in any order: the rule that an earlier
   period is closed first is only for "Tutup semester".
6. The file holds no count of activities, no SIKU Keterangan and no
   discipline limit. So an uploaded Kehadiran shows its score without
   "(n)/(n)", Keterangan is empty, "Mendapat penyesuaian SIKU" is 0 and
   "SIKU dasar" shows "-".
7. The closing keeps the file's name, which tells an upload from a
   "Tutup semester". On Pengaturan > Periode akademik an uploaded
   period shows "Ditutup (date) · (n) nilai ditetapkan" like any other.
8. "Simpan" pressed twice on the same preview is answered as the first
   save. Any other save for a period already closed is refused with
   "Periode ini sudah ditutup, jadi nilainya tidak bisa diunggah lagi."
9. The sample data already has three periods that have ended and are
   not closed, so the upload can be tried on the preview without new
   sample data.
