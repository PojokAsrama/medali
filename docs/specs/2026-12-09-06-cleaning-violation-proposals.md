# Violations proposed from cleaning duties

Depends on: Violation types with points; Violations proposed from
Presensi lantai
Group: Asrama

## What we want

When the time to send cleaning proof has closed, the app proposes a
violation for each resident of a room with a duty that day who was
ticked late, or who was not ticked at all. The proposals join "Usulan
otomatis" on Pelanggaran, where BAM - KI ticks the right ones to be
announced at 19.45, as in the BAM system.

## Who it is for

- Set the types: BAM - BPHK and BAM - Kabid Sisfo, who set "Jam kirim
  bukti".
- Tick and schedule proposals: BAM - KI and BAM - Kabid Sisfo.
- Residents, who see announced violations as today.

## What should happen

- When BAM - BPHK or Kabid Sisfo opens "Jam kirim bukti" of a dorm, then
  it also has "Pelanggaran bila terlambat" and "Pelanggaran bila tidak
  ikut", each chosen from the violation types that are on, or "Tidak
  ada". A change applies from the next day, like the hours.
- When tutup of a dorm has passed, then for each duty of that day:
  - each resident ticked on a proof marked "terlambat" gets a proposal
    of the late type,
  - each resident of the room not ticked, or every resident when no
    after photo was sent, gets a proposal of the not-taking-part type,
  - residents ticked on a proof "tepat waktu" get none.
- When a resident has approved leave (Izin) covering that day, then
  they get no proposal.
- When a type is "Tidak ada", then that case gives no proposal.
- When KI or Kabid Sisfo opens "Usulan otomatis", then cleaning
  proposals show with "Pembersihan", the place and the room, beside
  those from Presensi lantai, and are ticked and scheduled the same way.
- When a duty is cancelled after tutup, then its proposals not yet
  scheduled are removed; scheduled ones stay.
- When anyone else sends hand-made types, or a hand-made tick for a
  resident who was on time, then the server refuses it. Confirmed by a
  check.
- When this is used on a phone, then the form and the list fit with no
  sideways scroll.

## Not included

- Violations from a "Tidak memenuhi" judgement.
- Putihkan, collective reports and the KI divisions.
- Points counted for life instead of per semester.

## Decided

1. Cleaning violations are proposed first and announced only after KI
   or Kabid Sisfo ticks them, as with Presensi lantai.
2. Appeals stay as in MEDALI: the resident appeals within 3 hours.
3. Points count per semester, as in "Violation types with points".
4. The KI divisions come later, in their own spec.

## Steps

- [ ] 1. "Pelanggaran bila terlambat" and "Pelanggaran bila tidak ikut"
  on "Jam kirim bukti", with its checks.
- [ ] 2. Proposals made from cleaning duties after tutup, shown in
  "Usulan otomatis", with its checks.
