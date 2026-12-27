# Extending the return time of dorm leave

Depends on: Return from leave, BAM reads approved leave
Group: Asrama

## What we want

A resident can be held up, such as in a queue at the hospital or without
transport. Staff can then give their approved leave a later return time,
with a reason. Without that, the hours after the return time count again,
in MEDALI and on the BAM web. The BAM web follows by itself.

## Who it is for

- BAM - KI and BAM - Kabid Sisfo: Izin pesiar and Izin khusus of every
  resident.
- BAM - Kesehatan: only Izin khusus for "Sakit atau berobat", the leave
  they see today.
- The resident, who sees the new return time.

## What should happen

- When one of the three opens approved leave whose resident is not
  recorded as back, also past its return time, then the card offers
  "Perpanjang jam kembali". A new time and a reason are both needed.
- When leave waits, is rejected, cancelled or Selesai, is ITMK, belongs to
  the account's own student, or is out of the role's reach, then the
  server refuses it.
- When the new time is not later than the return time now, is more than 24
  hours after it, makes the leave longer than 30 days, or runs into the
  resident's next leave, then it is refused with the reason why.
- When leave is extended again, then it is kept as one more line.
- When staff who see the leave open its card, then they see each
  extension: the time before, the new time, who, when and the reason.
- When the resident opens "Riwayat izin saya", then they see the new
  return time and that it was extended, without the reason.
- When leave was extended, then Terlambat, the report of a return and the
  numbers on the screens count from the new time.
- When a resident came back late, then their attendance is excused only
  up to the return time; back early, up to their return. This holds for
  past days too. Confirmed by a check.
- When the BAM web reads, then `selesai` is the new time and the
  fingerprint changes. No field is added and no reason is given.
  Confirmed by a check.

## Not included

- ITMK, which needs no return.
- Making leave shorter, or taking an extension back.
- The right for Pengelola Asrama, Kepala Unit or BAM - BPHK.
- Any change on the BAM web.

## Decided

1. A report of a return that still waits does not stop an extension: the
   resident is not recorded as back until it is validated.
2. An extended Izin pesiar may pass 12 hours or midnight.
3. Leave kept before this change is not altered; its extensions are none.

## Steps

- [x] 1. The right of the three roles, the rules of an extension, and its
  record in a new table, with checks.
- [ ] 2. "Perpanjang jam kembali" and the extensions on the staff card, and
  the new time in the resident's history.
- [ ] 3. Attendance excused up to the return time, never past it.
- [ ] 4. The agreement with the BAM web says so, with checks.
