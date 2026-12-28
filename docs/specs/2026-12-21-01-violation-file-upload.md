# Dorm violation file upload

Depends on: Dorm violations, Violation types with points, Remove a
wrongly entered violation
Group: Asrama

## What we want

Pelanggaran gets "Unggah berkas" next to the form. BAM - KI or Kabid
Sisfo uploads the CSV file that BAM vercel makes each day or week, sees
which rows are ready and which are skipped, and saves the ready ones in
one go, as SIKU does. Each type of "Jenis pelanggaran" gets a Kode, the
same as in BAM vercel, so a file names its types by Kode. The form stays
as it is.

## Who it is for

- Upload and cancel an upload: BAM - KI and BAM - Kabid Sisfo.
- Everyone who sees violations today sees uploaded ones the same way.

## The file

One row per violation, comma separated, UTF-8, titles in the first row:

| column     | example            | rule                                           |
|------------|--------------------|------------------------------------------------|
| id_bam     | L-20261228-0001    | BAM's own id of the violation, unique, ≤ 64    |
| nim        | 1234567890         | NIM of a resident                              |
| kode_jenis | r_apel             | Kode of an active type of Jenis pelanggaran    |
| tanggal    | 2026-12-28         | Tanggal pelanggaran, not in the future         |
| diumumkan  | 2026-12-28 19:30   | Announcement, campus time, from tanggal on, at most 7 days ahead |

Hukuman follows the type: Binsik → Penindakan langsung, TKS → TKS,
UPK → Hukuman lainnya "Ditindaklanjuti UPK". Points are those of the
type in Medali at the moment of saving.

## What should happen

- When BAM - KI or Kabid Sisfo opens Pelanggaran, then "Jenis
  pelanggaran" shows a Kode per type, the 38 types of BAM vercel with
  their BAM codes, and a new or changed type asks for a Kode (lowercase
  letters, digits and _, unique).
- When they choose "Unggah berkas", then they see the columns, a note on
  them, "Unduh templat CSV" and a place to pick or drop a file.
- When they pick a file, then nothing is saved yet: they see how many
  rows are ready, the first six, and under "Lihat baris yang dilewati"
  each skipped row with its number and reason, such as "NIM tidak ada
  dalam data mahasiswa", "Bukan penghuni asrama", "Kode jenis tidak
  dikenali", "Tanggal tidak valid", "Waktu diumumkan tidak valid" or
  "Sudah pernah diunggah (id_bam)".
- When they press "Simpan (n) baris", then all ready rows are saved as
  one upload "Unggah berkas (file name)", and each shows in "Jadwal
  publikasi", "Pengumuman pelanggaran" and the recap like a form entry:
  in Masa advokasi for 3 hours from "diumumkan", then Naik ke Pengelola.
- When a file is uploaded again, or a weekly file holds rows of a daily
  file already saved, then those rows are skipped by their id_bam and
  the rest are saved.
- When they open "Riwayat unggahan" and press "Batalkan" on an upload
  within 7 days, fill "Alasan" and confirm, then every row of it is
  removed as with "Hapus (salah input)", and those id_bam may be
  uploaded again.
- When the file is not CSV, is empty, lacks a column, has more than
  1,000 rows or is larger than 1 MB, then nothing is saved and the
  message says what is wrong.
- When anyone else sends a file or a cancel by hand, then the server
  refuses. "Simpan" pressed twice saves once; the whole file is saved or
  none of it; every row goes into the change log. Confirmed by a check.
- When used on a phone, then the preview scrolls inside its own box.

## Not included

- Making the file in BAM vercel: done there, to the format above.
- Leave requests, health and the daily schedule from BAM vercel.
- Excel files, and keeping the uploaded file itself.

## Decided

1. BAM vercel puts the real NIM in the file when it is made; Medali
   takes the NIM, never BAM's hidden form of it.
2. A row keeps BAM's "diumumkan" as its announcement hour. Masa advokasi
   runs 3 hours from it, so an older row is Naik ke Pengelola at once.
   BAM vercel leaves out rows it removed and rows whose appeal it
   accepted.
3. There is no hukuman column: Hukuman follows the type's follow-up, as
   set out under "The file".
4. Only BAM - KI and BAM - Kabid Sisfo upload and cancel an upload.
5. "Batalkan" on an upload is allowed within 7 days of saving it, asks
   for an Alasan of 5 letters or more, and removes every row as with
   "Hapus (salah input)". Their id_bam may then be uploaded again.
6. The four Sedang types (tamu, orang ke kamar, kendaraan, hewan) stay
   at 15 points; BAM vercel sets the same.
7. A NIM of a student who does not live in a dorm on the day of saving
   is skipped with "Bukan penghuni asrama"; the dorm is the one Medali
   holds for them then.

## Steps

- [x] 1. Each type gets a Kode, filled with BAM's codes, the two IK
  types added, and Kode shown and asked for in "Jenis pelanggaran".
- [x] 2. The rules that read the violation file row by row, ready or
  skipped and why, with checks.
- [x] 3. The right to upload, and "Unggah berkas" with the template and
  the preview.
- [x] 4. "Simpan (n) baris" saves the rows as one upload, skipping an
  id_bam saved before.
- [x] 5. "Riwayat unggahan" with "Batalkan" for a whole upload.

## Decisions made while building

- The list is shown by level, then in the order the types were added,
  so the IK type of Terlambat shows right after "Terlambat kembali dari
  izin (ITMK)" and the IK type of Sedang right after "Tidak
  mengumpulkan timestamp izin (ITMK)".
- A type whose name does not match the BAM list, renamed or added by
  hand, gets a Kode made of "x" and 12 characters of its key; BAM - KI
  can change it. A Kode with capital letters is refused, not lowered.
- Log lines of a type written before Kode existed have no Kode.
- A file whose first row names no column is read in the template's
  order, as in SIKU.
- A row is checked in this order and skipped with the first reason
  that fits: id_bam empty or longer than 64, id_bam saved before, id_bam
  in an earlier row of the file, NIM, own NIM, not a resident, Kode,
  tanggal, diumumkan. A type that is switched off counts as an unknown
  Kode.
- A row naming the uploader's own NIM is skipped with the form's words
  "Anda tidak dapat mencatat pelanggaran untuk diri sendiri."
- The skipped list shows the NIM, as in SIKU, and "Sudah pernah
  diunggah" names the id_bam.
- There is no "Tetap simpan berkas ini lagi" as in SIKU: a file saved
  again has every row skipped by id_bam, so there is nothing to save.
- The preview shows id_bam, nim, nama, kode_jenis, alasan, poin,
  hukuman, tanggal and diumumkan.
- The choice on the panel is "Formulir" or "Unggah berkas".
- An id_bam is free again once its violation is removed or cancelled.
- "Batalkan" removes an announced row as "Hapus (salah input)" does,
  with the Alasan, and cancels a row not announced yet as "Batalkan" on
  "Jadwal publikasi" does: the database keeps removal for announced
  rows. Rows removed one by one before stay as they are.
- "Batalkan" is refused, and changes nothing, when a row of the upload
  is about the one cancelling, was reduced by Pengelola Asrama or counted in an SP issued already, as
  "Hapus (salah input)" refuses such a row.
- The 7 days of "Batalkan" count from the moment the upload was saved.
- "Riwayat unggahan" comes right after "Jadwal publikasi", lists every
  upload, 20 a page, and shows how many rows are still in force.
- No sample data is added: uploads are made by hand on the preview.
