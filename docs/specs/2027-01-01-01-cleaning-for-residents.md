# Cleaning for residents, and violations proposed from it

## What we want

Residents of a floor switched on in MEDALI see the cleaning of their room
and send its photos here, not in the BAM's own web. Who sent late or took
no part is proposed as a violation, which BAM - KI confirms, as for the
floor attendance.

## Who it is for

- Residents of a floor that is switched on.
- BAM - Kabid Sisfo and Pengelola Asrama, who turn floors on and off.
- BAM - KI and BAM - Kabid Sisfo, who tick and schedule proposals.

## What should happen

- When the change is merged, then nothing changes on a floor that is off.
- When a floor is on, then each student living on it today has the tab
  Pembersihan asrama, with the place of their room, and sends the photo
  before and after within the hours of their dorm.
- When a floor is off, then the tab is closed to its students, and a photo
  sent or opened by hand is refused.
- When "Komandan lantai" shows the switch of a floor, then it says that it
  is for presensi and pembersihan.
- When sending has closed for a day, then "Usulan pembersihan" on
  Pelanggaran proposes: "Terlambat kegiatan pembersihan" for a resident
  ticked on a photo after that came after batas tepat waktu, and "Tidak
  mengikuti kegiatan pembersihan" for one not ticked, and for every
  resident of a room that sent no photo after.
- When a room has more than one duty on a day, then a resident gets one
  proposal at most: a duty without a photo counts first, then not being
  ticked on any, then a late photo.
- When a resident had an approved leave during the hours of sending, then
  they get no proposal.
- When a resident was in isolation or an inpatient during the hours of
  sending, by "Status" on Kesehatan, then they get no proposal, and the
  screen does not say so or why.
- When one of the two types is already recorded for the resident on that
  day, by the form, a file or a proposal, then no proposal is offered.
- When a floor was not on for the whole time of sending, when the day is
  off or a "Libur" was ended after sending opened, when staff gave the duty
  by hand after it opened, or when the app made it after batas tepat waktu,
  then that duty proposes nothing.
- When BAM judged a duty before sending closed, then only a late photo is
  proposed: nobody could send or tick any more.
- When a resident was ticked that day in another room, which they left
  since, then they get no proposal.
- When KI or Kabid Sisfo ticks proposals and presses "Jadwalkan", then they
  are announced at the next 19.45, as those of the floor attendance are.
- When anyone else sends a tick by hand, or one that is no proposal now,
  then the server refuses it.
- When this is used on a phone, then nothing scrolls sideways.

## Not included

- Violations from a duty judged Tidak memenuhi.
- Checks by the Kaping who watch the cleaning.
- Floor 1 and the Wismantara dorms, which have no switch.

## Open questions

None. The switch, proposals in place of violations, and the two types were
decided by the owner.

Decided while building: a proposal stays for 7 days. It is a type by its
code, `t_bersih` and `r_bersih`, and a type switched off proposes nothing.
The residents of a room are those of today: who moved rooms within the 7
days is proposed by the room they live in now. A day is proposed from 5
minutes after sending closed, so a photo still uploading is kept first.

## Steps

1. [x] The tab, the photos and the switch for the residents of a floor
   that is on.
2. [x] Proposals from the duties of a day once sending has closed.
3. [x] "Usulan pembersihan" with ticks and "Jadwalkan".
