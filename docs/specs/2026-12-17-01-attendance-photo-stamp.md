# Name and time stamp on attendance photos

Group: Kegiatan

## What we want

On Verifikasi presensi, each attendance photo carries a stamp over it:
the student's name and the time the server received the photo, as the
"Keluar" and "Masuk" photos on Perizinan asrama do. Students can still
take a photo with the camera or pick one from the gallery.

## Who it is for

- See the stamp: Pegawai UPK and the other roles that can already open
  Verifikasi presensi.
- Send a photo, unchanged: Mahasiswa.

## What should happen

- When Pegawai UPK opens Verifikasi presensi, then each photo shows a
  stamp over its foot with the student's name and the time the server
  received the photo, in the same look as on Perizinan asrama.
- When the photo was picked from the gallery, then the stamp still shows
  the time the server received it, not the time the photo was taken.
- When no photo is kept, or it was removed, then the box still says "Foto
  tidak tersimpan di sini." or the words for a removed photo, with the
  name and time stamp under them.
- When the photo is pressed, then the whole photo opens in a new tab as
  today, without the stamp: the stamp is shown on screen only and is not
  written into the file.
- When a student uploads a photo, then "Ambil foto" and "Pilih gambar"
  are both still there and work as today.
- When the stamp shows on a 390 px phone, then the whole photo still fits
  its 3 by 4 box, the stamp text is not cut off, and the page does not
  scroll sideways.

## Not included

- Location.
- Writing the time into the photo file.
- Showing the photo on the student's own page.
- Any change to the stamps on Perizinan asrama and Pembersihan asrama.

## Decided

1. The time text beside the photo on the card ("Foto terunggah …") stays,
   as it is read by screen readers and matches how the list is sorted.
2. The stamp shows the time only, with no word such as "Diterima", as on
   Perizinan asrama.

## Steps

- [x] 1. The name and server time stamp over the photo on the cards of
  Verifikasi presensi, in the stamp look already used, with its checks.
