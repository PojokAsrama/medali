# BAM - KI sees leave departure times

Group: Asrama

## What we want

On Perizinan asrama, BAM - KI sees when a resident on Izin khusus
reported leaving the dorm: the "Keluar" photo with its server time and
name, as soon as it is sent, and not only once a return report exists.

## Who it is for

- See departure photos: BAM - KI.

## What should happen

- When a resident on Izin khusus has sent "Lapor keluar asrama" and
  BAM - KI opens the card, then they see the "Keluar" photo with the server time and the
  name, as Pengelola Asrama does.
- When the leave is past its return time and has no return report yet,
  then BAM - KI still sees the "Keluar" photo.
- When a resident has not reported leaving yet, then BAM - KI sees
  "Belum lapor keluar".
- When BAM - KI opens the "Keluar" photo of another kind of leave with
  no return report, then the server refuses it, as today. Confirmed by a
  check.
- When the sample data is loaded, then at least one Izin khusus has a
  departure report and no return report.
- On a phone, the photo fits the screen with no sideways scroll.

## Not included

- The departure time as text without the photo.
- Any change to "Tolak", "Rekomendasikan" or "Setujui".
- Departure photos of other kinds of leave before their return report.
- Any change to what other roles see.

## Open questions

None.

## Steps

- [ ] 1. BAM - KI may open the "Keluar" photo of every Izin khusus they
  read, with checks.
- [ ] 2. The card shows that photo to BAM - KI, and the sample data has
  such a leave.
