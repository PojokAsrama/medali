# Violations proposed from Presensi lantai

Depends on: Telat, Haid and Mandi wajib on Presensi lantai; Violation
types with points
Group: Asrama

## What we want

When a floor is filled, the app proposes a violation for each resident
marked Telat or Tidak hadir, with the violation type set on the
activity. BAM - KI ticks the proposals that are right, and those are
announced at 19.45, as in the BAM system.

## Who it is for

- Set the types on an activity: Pengelola Asrama and BAM - BPHK, who
  already edit activities.
- Tick and schedule proposals: BAM - KI and BAM - Kabid Sisfo.
- Residents, who see announced violations as today.

## What should happen

- When Pengelola Asrama or BAM - BPHK adds or changes an activity with
  "Presensi oleh komandan lantai", then the form has "Pelanggaran bila
  telat" and "Pelanggaran bila tidak hadir", each chosen from the
  violation types that are on, or "Tidak ada".
- When a floor has been filled and 60 minutes have passed since the
  activity started, then each resident on it marked Telat or Tidak hadir
  gets a proposal under "Usulan otomatis" on Pelanggaran, with the type
  and its points. Izin, Haid, Mandi wajib and Hadir get none. A floor
  not filled gives none.
- When a floor is changed later that day, then its proposals follow the
  change; a proposal already scheduled is not removed.
- When KI or Kabid Sisfo ticks proposals and presses "Jadwalkan", then
  those known by 19.45 are announced that day at 19.45, and later ones
  the next day at 19.45, with the usual 3-hour appeal window and their
  points.
- When the form or a BAM file already recorded the same type for the
  resident on that day, then no proposal is offered. Confirmed by a
  check.
- When a violation was scheduled from a proposal or recorded by the
  form, then a later BAM file skips its row for the same resident, type
  and day, with "Sudah tercatat di Medali dengan jenis yang sama pada
  hari itu." Confirmed by a check.
- When a proposal is not ticked, then it is never announced and gives no
  points.
- When anyone else sends a hand-made tick, or a proposal for a resident
  who was not Telat or Tidak hadir, then the server refuses it.
  Confirmed by a check.
- When this is used on a phone, then the list fits with no sideways
  scroll.

## Not included

- Violations from cleaning (a separate spec).
- Putihkan and the KI divisions.

## Decided

1. Announced at 19.45: known by 19.45 that day, otherwise the next day.
2. Proposals are announced only after KI or Kabid Sisfo ticks them.
3. The types are set on the activity form.
4. Cleaning comes in its own spec.

Decided while building, because the spec did not say:

5. The announcement counts from the moment "Jadwalkan" is pressed: up to
   and including 19.45 it is that day, after it the next day.
6. KI or Kabid Sisfo chooses one "Jenis hukuman" for all the ticked ones.
7. A proposal stays offered for 7 days after its activity.
8. A type switched off gives no proposal.
9. A proposal whose violation is cancelled before its announcement comes
   back to the list. One removed as a wrong entry does not.
10. The points are those of the type when "Jadwalkan" is pressed.
11. A resident on approved leave during the activity gets no proposal.
12. Nobody ticks their own mark.
13. In the sample data, Sholat Maghrib berjamaah and Apel lantai have
    the types.
14. One absence is counted once: the same resident, type and day. Two
    activities of one day that share a type are still proposed apart. The
    form itself is not stopped from recording it again.

## Steps

- [x] 1. "Pelanggaran bila telat" and "Pelanggaran bila tidak hadir" on
  the activity form, with its checks.
- [x] 2. Proposals made from filled floors, 60 minutes after the start,
  with its checks.
- [x] 3. "Usulan otomatis" with ticking and "Jadwalkan", announced at
  19.45, with its checks.
- [x] 4. One absence counted once across proposals, the form and BAM files,
  with its checks.
