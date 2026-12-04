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

## Steps

- [ ] 1. "Pelanggaran bila telat" and "Pelanggaran bila tidak hadir" on
  the activity form, with its checks.
- [ ] 2. Proposals made from filled floors, 60 minutes after the start,
  with its checks.
- [ ] 3. "Usulan otomatis" with ticking and "Jadwalkan", announced at
  19.45, with its checks.
