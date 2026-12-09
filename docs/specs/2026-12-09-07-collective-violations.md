# One violation for many residents at once

Depends on: Violation types with points
Group: Asrama

## What we want

BAM often finds the same violation on many residents at once, such as a
whole room late to apel. The form "Input dan publikasi pelanggaran" lets
BAM pick several residents for one violation type and punishment, and
adds one row per resident, as the BAM system does with its collective
report. Each row can still be removed and appealed on its own.

## Who it is for

- Record: the BAM roles that record violations today.
- Residents, who see and appeal announced violations as today.

## What should happen

- When BAM picks a resident under "Mahasiswa", then the resident shows
  as a chip with ×, and the search stays open for the next one.
- When BAM presses "Pilih satu kamar" and picks a room, then every
  resident of that room is added as a chip, except BAM themselves.
- When BAM presses "Tambahkan ke daftar" with several chips, one type
  and one punishment, then one row per resident joins the list below,
  and the message says "(n) pelanggaran ditambahkan".
- When a picked resident already has the same type on the same
  violation date, in the list or already saved, then that resident is
  skipped and the message names how many were skipped.
- When BAM presses "Hapus" on one row, then only that row leaves the
  list.
- When "Simpan dan jadwalkan publikasi" is pressed, then every row is
  saved and announced as today, and each resident can appeal their own
  row.
- When more than 50 residents are picked, then "Tambahkan ke daftar" is
  refused with a message.
- When a hand-made save holds BAM themselves or more than 50 rows for
  one type, then the server refuses it. Pressing save twice saves the
  rows once. Confirmed by a check.
- When BAM records on a phone, then the chips wrap and the form fits
  with no sideways scroll.

## Not included

- Proposals from Presensi lantai or cleaning.
- Putihkan and the KI divisions.
- Removing a violation after it is announced.

## Decided

1. One save is limited to 50 residents per type.
2. "Pilih satu kamar" adds a whole room at once.

## Steps

- [ ] 1. Several residents as chips, and "Pilih satu kamar", with one
  row per resident and duplicates skipped, with its checks.
- [ ] 2. The server limit of 50 and the refusals, with its checks.
