# Follow-ups that were not carried out

Depends on: Violation file kept as BAM gives it
Group: Asrama

## What we want

Each week BAM vercel makes a file of the violations whose Binsik or TKS
was not carried out. BAM uploads it to Medali, and those violations then
say "Belum dilaksanakan", so that Pengelola Asrama sees who still owes
one. When it is carried out later, the mark is closed by hand. This
follows the BAM handbook of 2026/2027: Binsik is held on Sunday and TKS
on Saturday, and only someone with an accepted leave may miss it.

## Who it is for

- Upload and close: BAM - KI and BAM - Kabid Sisfo.
- Close and follow up: Pengelola Asrama.
- See it: everyone who sees Daftar pelanggaran, and the student it is
  about.

## The file

| column          | example    | rule                                     |
|-----------------|------------|------------------------------------------|
| id_bam          | L-1024     | a violation already uploaded to Medali   |
| nim             | 9900261004 | the student of that violation            |
| tindak_lanjut   | TKS        | Binsik or TKS, the same as the violation |
| tanggal_laksana | 2026-12-27 | from the violation's date to today       |
| status          | belum      | always belum                             |

At most 1,000 rows and 1 MB, as the daily file.

## What should happen

- When BAM - KI or Kabid Sisfo opens "Unggah berkas" on Pelanggaran, then
  below the daily file there is "Unggah tindak lanjut mingguan", with its
  columns and its own template.
- When they pick a file, then a preview shows the name, the violation and
  the date of each row, and how many rows are ready and skipped.
- When a row does not fit, then it is skipped with the reason: the
  violation is not in Medali yet, the NIM or the tindak lanjut is not the
  one of the violation, or the date or the status is not valid.
- When they save, then each violation says which follow-up is open and
  its day, such as "Binsik belum dilaksanakan · Minggu, 27 Des 2026", in
  Daftar pelanggaran, and a filter shows only those.
- When a file is uploaded again, then marked and closed violations are
  skipped and stay as they are.
- When BAM - KI, Kabid Sisfo or Pengelola Asrama presses "Sudah
  dilaksanakan" and confirms, then the mark changes to "Sudah
  dilaksanakan" with the day, and who did it is kept.
- When the student opens their own violations, then they see the same
  mark. The announcement to the whole dorm does not show it.
- When a violation is marked or closed, then its points, its status and
  the SP proposals do not change.
- When a student had an accepted leave from Binsik or TKS, then BAM does
  not send them in the file, and Medali shows no mark.
- When someone else sends an upload or a closing by hand, then the server
  refuses it. Confirmed by a check.

## Not included

- Extra points or a new violation for a follow-up not carried out.
- Follow-ups of violations entered by the form, and UPK follow-ups.
- Undoing a closing.
- Any change in BAM vercel, or an automatic link to it.

## Decided

1. A mark is closed by hand, with "Sudah dilaksanakan".
2. BAM - KI, Kabid Sisfo and Pengelola Asrama may close it.
3. The student sees the mark, only on their own violations.
4. It changes no points and no SP: the handbook sets no extra points for
   a follow-up that was missed.

## Steps

1. [x] Read and check the weekly file, with its template and preview.
2. [x] Save the marks, with who uploaded them and when.
3. [ ] Show the mark in Daftar pelanggaran, with its filter.
4. [ ] "Sudah dilaksanakan", on the screen and on the server.
5. [ ] Show the mark to the student on their own violations.
