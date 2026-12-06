# Cleaning photos sent by the room

Group: Asrama

## What we want

A resident of a room with a cleaning duty that day sends proof from the
camera inside the page: a photo of the area before, then a photo of the
same area once it is clean, with no person needed in either, and a tick
for each roommate who took part. The time comes from
the server, not the phone. BAM sees the photos when judging Memenuhi or
Tidak memenuhi.

## Who it is for

- Send: Mahasiswa who live in the room that has the duty, any of them.
- See the photos: Pengelola Asrama, BAM - BPHK, BAM - Kerumahtanggaan,
  BAM - Kabid Sisfo and the roles that already read the cleaning duties.

## What should happen

- When a resident's room has a duty today, then Pembersihan asrama shows
  the card "Kirim bukti pembersihan", open from 05.00 to 09.00 WIB.
- When they press "Foto sebelum", then the camera opens inside the page
  itself, with no camera app and no gallery, using the back camera. They
  press "Ambil", see the photo, and choose "Ulangi" or "Kirim".
- When the before photo is sent, then "Foto sesudah" opens the same
  camera, also with the back camera, for a photo of the cleaned area with
  no person needed, with the room's residents to tick; the sender is
  ticked at the start.
- When they press "Balik" in the camera, then it switches between the
  back and the front camera; only the front one shows and takes the photo
  as in a mirror. When the phone has no camera on that side, then it says
  "Kamera depan tidak tersedia." or "Kamera belakang tidak tersedia." and
  the camera before opens again.
- When a photo is taken, then the phone makes it smaller before sending:
  longest side at most 1280 px, a compressed JPEG, as the leave photos
  are. The server refuses a file over the existing limit. Confirmed by a
  check.
- When the after photo arrives by 06.00, then the duty shows "Terkirim ·
  tepat waktu"; from 06.01 to 09.00 "Terkirim · terlambat". After 09.00
  nothing can be sent.
- When a roommate sends again before the duty is judged, then the new
  proof replaces the earlier one.
- When staff open Jadwal pembersihan, then each duty shows Sebelum and
  Sesudah side by side, each with the server time and the sender's name
  over it, who was ticked, or "Belum kirim".
- When a duty has no after photo, then BAM can judge it only "Tidak
  memenuhi".
- When someone outside that room, or after 09.00, sends a hand-made
  proof, or an after photo comes without a before photo, then the server
  refuses it. A photo opens only for the room's residents and the roles
  that may see that duty. Confirmed by a check.
- When the camera is not allowed in the browser, then a message says how
  to allow it. On a phone the camera and buttons fit with no sideways
  scroll.

## Not included

- Weekly rotating sectors.
- Turning "not ticked" or "no proof" into a violation.
- Changing the hours on screen.

## Decided

1. Open 05.00 to 09.00 WIB, on time up to 06.00, fixed in the app.
2. Any resident of the room may send; nobody is appointed.
3. The before photo is required before the after photo.
4. The photos follow the existing rule for proof files kept and removed
   by Kepala Unit.
5. No proof does not judge itself; BAM still judges, with only "Tidak
   memenuhi" offered.
6. The camera is the one inside the page already used for the leave
   photos. The leave photos keep the front camera, with no "Balik".
7. The after photo shows the cleaned area, not a selfie, as the BAM
   system changed; the owner approved this change.

## Steps

- [x] 1. The before photo and after photo with server time and ticks,
  for the resident, with its checks.
- [x] 2. The hours 05.00 to 09.00, with tepat waktu and terlambat, with
  its checks.
- [x] 3. The photos on the staff duty cards, and only "Tidak memenuhi"
  when no after photo was sent.
