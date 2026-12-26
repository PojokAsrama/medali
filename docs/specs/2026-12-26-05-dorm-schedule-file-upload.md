# Dorm schedule file upload


## What we want

Kegiatan rutin gets "Unggah jadwal". Staff upload the CSV file of the
daily schedule that BAM vercel makes, see what is new, changed, the same
or skipped, and save it in one go. An activity keeps BAM's own code, so
the next file updates it instead of adding it twice. The form stays.

## Who it is for

- Upload: those who may change and remove dorm activities today:
  Pengelola Asrama, BAM - BPHK and BAM - Kabid Sisfo.
- Everyone who sees the schedule sees uploaded activities the same way.

## The file

UTF-8, comma separated, titles in the first row, one row per activity:

| column         | example          | rule                                  |
|----------------|------------------|---------------------------------------|
| kode_kegiatan  | apel_pagi        | BAM's code of the activity            |
| nama           | Apel Pagi        | 3 to 100 characters                   |
| kategori       | Apel             | a Kategori of the form                |
| hari           | 2;3;4;5          | 0 Minggu to 6 Sabtu; empty: every day |
| mulai, selesai | 06:30, 07:15     | HH:MM, selesai after mulai            |
| lokasi         | Lapangan Apel    | may be empty                          |
| agama          | Islam            | empty: Semua agama; several with ;    |
| berlaku_mulai  | 2026-12-28       | YYYY-MM-DD                            |
| berlaku_sampai |                  | may be empty                          |
| tanpa_kegiatan | 2027-01-01       | dates without it; several with ;      |

An activity with other hours on some days has one more row with the same
kode_kegiatan, its own hari, mulai and selesai, and the rest the same.

## What should happen

- When they choose "Unggah jadwal", then they see the columns, "Unduh
  templat CSV" and a place to pick or drop a file.
- When they pick a file, then nothing is saved yet: each activity shows
  as Baru, Diubah (with what changes), Tidak berubah, or Dilewati with
  its row number and reason.
- When an activity is new, then its Peserta is "Asrama Dana Rakca dan
  Cipta Bakti", its Penanggung jawab is BAM, it is wajib hadir, and
  "Presensi oleh komandan lantai" is off. A changed activity keeps what
  it has for what the file does not hold.
- When one activity made by form has the same name, then it takes the
  code and shows as Diubah, so nothing appears twice. When two have that
  name, then the activity is skipped.
- When an activity was removed in Medali, then it is skipped with "Sudah
  dihapus di Medali".
- When one row of an activity is wrong, then that whole activity is
  skipped.
- When they press "Simpan (n) kegiatan", then the new and changed ones
  show in Jadwal harian from today on, and dates before today stay as
  they were.
- When the same file is uploaded again, then everything is Tidak berubah
  and there is nothing to save.
- When an activity is not in the file, then it stays as it is.
- When a date leaves tanpa_kegiatan, then the activity takes place again
  on it, if the date is today or later.
- When a change breaks a rule of "Ubah", then the activity is skipped
  with the same message as the form gives.
- When a file was saved, then "Riwayat unggahan jadwal" shows its name,
  who, when, and how many were new and changed.
- When the file is not CSV, is empty, lacks a column, has more than 1,000
  rows or is larger than 1 MB, then nothing is saved and the message says
  why.
- When any other role sends a file by hand, then the server refuses.
  "Simpan" pressed twice saves once; all is saved or nothing. Confirmed
  by a check.
- When used on a phone, then the preview scrolls inside its own box.

## Not included

- Making the file in BAM vercel, and adding selesai, lokasi and
  kategori there: done there, to the format above.
- Attendance from BAM vercel, and one-off activities.
- A different place per day.
- "Batalkan" for a whole upload. A wrong upload is corrected with a
  corrected file, "Ubah" or "Hapus kegiatan".
- A file per date: the file holds the repeating schedule and is uploaded
  only when something changes.

## Open questions

None.

## Steps

1. [ ] The rules that read the schedule file, activity by activity,
  with checks.
2. [ ] An activity keeps its BAM code, and the comparison says Baru,
  Diubah, Tidak berubah or Dilewati, with checks.
3. [ ] "Unggah jadwal" with the template and the preview.
4. [ ] "Simpan (n) kegiatan" saves all or nothing.
5. [ ] "Riwayat unggahan jadwal".
