# Kegiatan karakter: Remove validated photos and accepted attachments

Depends on: Attendance verification, Attendance clarification, Proof file clean-up
Group: Kegiatan

## What we want

Once a student's attendance photo is validated, the photo is no longer
needed. Pegawai UPK can remove validated photos from Verifikasi presensi
in Kegiatan karakter, one at a time or all at once, to free file storage.
The attendance stays "Hadir", with who decided it. Penilai Mahasiswa can
likewise remove the attachments of accepted clarifications in
Klarifikasi kehadiran.

## Who it is for

- Remove validated attendance photos: Pegawai UPK, in Verifikasi
  presensi.
- Remove attachments of accepted clarifications: Penilai Mahasiswa, in
  Klarifikasi kehadiran.
- Everyone who could see such a file before: they see "Berkas sudah
  dihapus pada (date)" in its place.

## What should happen

- When Pegawai UPK sees a card marked "Hadir" that still has a photo,
  then it shows "Hapus foto".
- When they press "Hapus foto" and confirm "Foto yang dihapus tidak
  dapat dikembalikan.", then the photo leaves the file storage, and the
  card shows "Berkas sudah dihapus pada (date)" and keeps "Hadir" with
  the name of who validated it.
- When they press "Hapus semua foto tervalidasi ((n))" and confirm, then
  every validated photo still kept is removed, and the message says
  "(n) foto dihapus."
- When a card is "Menunggu verifikasi", "Ditolak" or "Dispensasi", then
  it has no "Hapus foto", and a removal sent by hand is refused.
  Confirmed by a check.
- When Penilai Mahasiswa sees a clarification card marked Diterima that
  still has its attachment, then it shows "Hapus lampiran". After
  confirming, the attachment leaves the file storage and the card shows
  "Berkas sudah dihapus pada (date)", with the decision kept.
- When they press "Hapus semua lampiran diterima ((n))" and confirm,
  then all of those attachments go, and the message says "(n) lampiran
  dihapus."
- When a clarification is Diajukan or Ditolak, then it has no "Hapus
  lampiran", and a removal sent by hand is refused. Confirmed by a
  check.
- When a role tries to remove the other role's kind of file, or any
  other role tries either, then it is refused. Confirmed by a check.
- When a photo or attachment is removed, then Nilai kehadiran and the
  numbers on Kegiatan PPKS do not change.
- When files are removed, then one line goes to the change log with
  who, when, which kind and how many, and no student's name. Confirmed
  by a check.
- When a removal stops half way, then pressing again finishes the rest,
  and no record points to a missing file without the mark. Confirmed by
  a check.
- When a removed file is asked for by its old link, then it is not
  found, for every role. Confirmed by a check.
- When the cases are tried, then pictures with no person in them and
  made-up papers are used. A preview whose file storage settings are
  empty keeps no file, so the cases that remove a file are confirmed on
  a local computer or by a check.

## Not included

- Rejected photos and rejected clarifications: the student may still
  ask again.
- Removing files by themselves at validation time; a person presses the
  button.
- Penilai Mahasiswa does not get the Verifikasi presensi tab.
- Other kinds of files (SIKU, asrama).

## Decided

1. Each role removes only the files it already checks, on the tab it
   already has. No role gets a new tab.
2. Only files whose record is validated or accepted can be removed
   here. Pengaturan > Berkas bukti stays as it is.

## Steps

- [x] 1. The rule for which photos and attachments may be removed, and
  the rights for both roles, with checks.
- [x] 2. "Hapus foto" on a validated card.
- [x] 3. "Hapus semua foto tervalidasi (n)".
- [x] 4. "Hapus lampiran" on an accepted clarification.
- [x] 5. "Hapus semua lampiran diterima (n)".
- [x] 6. The log lines and the refusals.

## Decisions made while building

1. The log line goes to the log of removed proof files that "Hapus
   berkas lama" already writes to, with the number of days left empty,
   as these files are removed by a press and not by their age.
2. Each confirm names the student: "Hapus foto presensi (name)?" and
   "Hapus lampiran klarifikasi (name)?", then "Foto yang dihapus tidak
   dapat dikembalikan." or "Lampiran yang dihapus tidak dapat
   dikembalikan."
3. "Hapus semua foto tervalidasi (n)" and "Hapus semua lampiran
   diterima (n)" stay on screen, switched off at 0, so their message
   stays after a press. Where no file storage is set, n is 0.
4. A file whose removal stopped half way already shows "Berkas sudah
   dihapus pada (date)" and is never served. It still counts in (n),
   and "Hapus semua ..." finishes it.
