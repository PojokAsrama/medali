# Remove Kegiatan karakter pictures once they are decided

Depends on: Remove leave pictures once they are no longer needed
Group: Kegiatan karakter

## What we want

The file storage of medali.site fills up with attendance photos. An
attendance photo ("Foto kehadiran") is removed as soon as Pegawai UPK
validates it. A clarification attachment is removed as soon as Penilai
Mahasiswa decides the clarification. A rejected photo is removed once its
clarification time is over or its clarification is decided. The
attendance and its status stay; only the pictures go, and the screen says
so.

## Who it is for

- Pegawai UPK, whose "Validasi" or manual record removes the photo.
- Penilai Mahasiswa, whose decision on a clarification removes its
  attachment.
- Mahasiswa, who see the removal note.

## What should happen

- When Pegawai UPK presses "Validasi", or "Validasi (n) terpilih", then
  each validated photo is removed right away. The verification card says
  "Foto dihapus setelah divalidasi", and the photo's old address answers
  "Lampiran sudah dihapus.".
- When Pegawai UPK uses "Catat kehadiran manual atau dispensasi" on an
  attendance with a photo that is still waiting, then that photo is
  removed right away, with the same note.
- When a photo is rejected, then it stays while the student may still
  send a clarification for it. It is removed once the clarification time
  for that activity is over, or once its clarification is decided,
  whichever comes first. The card then says "Foto dihapus setelah
  klarifikasi ditutup".
- When Penilai Mahasiswa presses "Terima sebagai hadir", "Terima sebagai
  dispensasi" or "Tolak", then the clarification attachment is removed
  right away. The clarification card and the student's history say
  "Lampiran dihapus setelah klarifikasi diputuskan".
- When a schedule is removed with "Hapus jadwal", then its photos that
  still wait for verification are removed.
- When the file storage does not answer during a removal, then the
  decision is still saved, and the picture is removed at the next start
  of the app. Confirmed by a check.
- When medali.site or the preview starts, then it removes the pictures of
  every attendance and clarification that qualifies and still has them,
  old ones included. Confirmed on the preview with sample data.
- When someone opens the address of a removed picture, then they see
  "Lampiran sudah dihapus.", not an error. Confirmed by a check.

## Not included

- Pictures of Asrama, Penilaian SIKU and Pembersihan asrama; each gets its
  own spec.
- The "Berkas bukti" page in Pengaturan, which stays as it is.
- Bringing a removed picture back.

## Open questions

None. Decided with the owner: rejected photos wait until their
clarification time is over or their clarification is decided; waiting
photos of a removed schedule go; a manual record over a waiting photo
removes it; old pictures are cleaned up as well. The owner agreed that
removed pictures cannot be brought back.

## Steps

1. [x] Record when an attendance photo or a clarification attachment was
   removed, and show the notes on the verification card, the
   clarification card and the student's history.
2. [x] Remove the photo on "Validasi" and on a manual record.
3. [x] Remove the clarification attachment when the clarification is decided.
4. [x] Remove rejected photos once their clarification time is over or their
   clarification is decided, and waiting photos of a removed schedule.
5. [x] Clean up on start, old pictures included, and have the old address of
   a removed picture say "Lampiran sudah dihapus.".
