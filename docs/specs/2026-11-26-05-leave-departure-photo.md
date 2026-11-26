# Departure photo for dorm leave

Depends on: Return from leave
Group: Asrama

## What we want

When a resident leaves the dorm on approved Izin pesiar or Izin khusus,
they report out with a photo taken with the camera, the same way they
report back in. The return report needs the departure report first.
Pengelola Asrama sees the "Keluar" and "Masuk" photos side by side on the
leave card, each with the time the server received it.

## Who it is for

- Report out: Mahasiswa who live in the dorm.
- See the photos: Pengelola Asrama, BAM - BPHK, BAM - Kabid Sisfo, and
  the roles that already read leave requests.

## What should happen

- When approved Pesiar or Khusus leave is 30 minutes or less before its
  Berangkat time, and up to its Kembali time, then the resident sees
  "Lapor keluar asrama" in "Riwayat izin saya"; before that, "Lapor
  keluar dibuka (jam)". ITMK needs no report.
- When they press it, then only the camera opens, not the gallery, and
  the photo is made smaller on the phone before it is sent, as the
  return photo is.
- When they press "Kirim laporan keluar", then the card shows "Sudah
  lapor keluar" with the time set by the server, not by the phone.
- When the resident has not reported out, then "Lapor kembali ke
  asrama" is not offered; it says "Lapor keluar dulu sebelum lapor
  kembali." A return report sent by hand without a departure report is
  refused by the server. Confirmed by a check.
- When Pengelola Asrama or BAM - BPHK uses "Catat sudah kembali", then it
  still works without a departure report.
- When staff open Perizinan asrama, then each leave card shows "Keluar"
  and "Masuk" side by side: each photo with the server time and the
  resident's name over it, or "Belum lapor keluar" / "Belum lapor
  kembali".
- When someone opens a departure photo, then only the resident and the
  roles that may see that leave can open it. Confirmed by a check.
- When a resident sends a departure report for another's leave, outside
  its open time, or a second one, then the server refuses it; a double
  press saves one. Confirmed by a check.
- When the camera is not allowed, then a message says how to allow it.
  On a phone the camera and button fit the screen with no sideways
  scroll.

## Not included

- Verifying the departure photo by BAM, or a "Tolak".
- "Batalkan" and "WA pengirim".
- Changing how activities count during leave.
- Writing the time into the photo file itself.

## Decided

1. The departure report is required before the return report from the
   resident.
2. The server time and the name are shown over the photo on screen, like
   a stamp, not written into the file.
3. Reporting out opens 30 minutes before Berangkat and closes at
   Kembali.

Decided while building, because the spec did not say:

4. Reporting out uses the resident's right to report back, now named
   "Melapor keluar dan kembali ke asrama dari izin sendiri".
5. Once Kembali has passed with no departure report, the resident sees
   "Lapor keluar sudah ditutup. Hubungi Pengelola Asrama untuk mencatat
   kepulangan."
6. "Keluar" and "Masuk" show on approved and Selesai leave; "Masuk" is
   the photo of the latest return report. Where no photo is kept, it
   says "Foto tidak tersimpan di sini.", as return photos do.
7. A departure photo is kept as long as its leave; the clean-up of old
   proof photos does not take it.
8. In the sample data every return report has a departure report
   before it, the return recorded directly has none, and one leave out
   now has none, so its resident can try "Lapor keluar asrama".

## Steps

- [x] 1. The departure report is kept with its photo and server time,
  with its checks.
- [x] 2. The resident reports out with the camera in "Riwayat izin
  saya".
- [x] 3. The return report waits for the departure report, on screen and
  on the server, with its checks.
- [x] 4. Staff see "Keluar" and "Masuk" side by side on the leave card.
