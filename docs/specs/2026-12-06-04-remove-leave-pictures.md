# Remove leave pictures once they are no longer needed

Depends on: Dorm leave attachment, Departure photo for dorm leave
Group: Asrama

## What we want

The file storage of medali.site is almost full. A leave request's
picture ("Lampiran data dukung") is removed from the file storage as soon
as the leave is decided: approved, rejected or cancelled. The "Keluar"
and "Masuk" photos are removed once the return is recorded and was on
time. The leave, its times and its decisions stay; only the pictures go,
and the screen says so.

## Who it is for

- Pengelola Asrama, whose decision removes the attachment.
- Pengelola Asrama and BAM - BPHK, whose return record removes the
  photos.
- Residents, whose cancellation removes the attachment.
- Residents and every role that reads leave cards, who see the removal
  note.

## What should happen

- When Pengelola Asrama approves a leave with a picture, then the picture
  is removed right away. Where the leave showed its link (the staff card
  and "Riwayat izin saya"), it now says "Lampiran dihapus setelah izin
  disetujui".
- When a leave with a picture is rejected or cancelled, then the picture
  is removed right away, and the leave says "Lampiran dihapus setelah
  izin ditolak" or "Lampiran dihapus setelah izin dibatalkan".
- When Pengelola presses "Validasi kembali", or staff press "Catat sudah
  kembali", and the return was "Tepat waktu", then the "Keluar" and
  "Masuk" photos of that leave are removed, along with earlier rejected
  return photos. The card keeps the server times and shows "Foto dihapus
  setelah kembali tepat waktu".
- When the return was late, then the photos stay.
- When the file storage does not answer during a removal, then the
  decision or the return is still saved, and the picture is removed at
  the next start of the app. Confirmed by a check.
- When medali.site or the preview starts, then it removes the pictures of
  every leave that qualifies and still has them, including leaves
  decided or finished before this change. Confirmed on the preview with
  sample leaves.
- When someone opens the address of a removed picture, then they see
  "Lampiran sudah dihapus.", not an error. Confirmed by a check.

## Not included

- Other pictures: presensi kegiatan, klarifikasi, banding, SIKU,
  kebersihan.
- Making the disk larger at Render.
- Bringing a removed picture back.

## Open questions

None. Decided with the owner: pictures are removed right away, with no
waiting time; rejected and cancelled leave lose their picture too; photos
of a late return are kept; old leaves are cleaned up as well. The owner
agreed that removed pictures cannot be brought back.

## Steps

1. [x] Record when a leave's pictures were removed, and show the removal
   notes on the leave card and in "Riwayat izin saya".
2. [x] Remove the attachment when a leave is approved, rejected or cancelled.
3. [x] Remove the "Keluar" and "Masuk" photos when an on-time return is
   recorded.
4. [x] Clean up on start: remove the pictures of leaves that qualify and
   still have them.
5. [x] Opening a removed picture says "Lampiran sudah dihapus."
