# Red number beside Konseling in the menu

Depends on: Tugas Saya on Konseling (merged)
Group: Konseling

## What we want

"Konseling" in the menu shows a red number: how many things Konselor
still has to follow up. It looks like the number beside "Tugas saya" of
Pengelola Asrama.

## Who it is for

- Konselor only.

## What should happen

- When Konselor opens any page, then the red number stands beside
  "Konseling".
- The number is the sum of three parts of the tab "Tugas Saya":
  "Pengajuan perlu dijadwalkan", "Sesi perlu diselesaikan" and "Rujukan
  asrama belum ditindaklanjuti". "Sesi saya 7 hari ke depan" is only a
  reminder and does not count.
- Each Konselor sees their own number. A request for another named
  Konselor does not count.
- When nothing waits, then no number shows.
- When Konselor approves or proposes a time, sets a time, marks a
  session, or asks a student for consent, then the number changes at once,
  without loading the page again, and the message of what was done stays
  in sight.
- When a student sends a new request, then it counts once the page is
  opened or loaded again.
- Kepala Unit, Mahasiswa and every other role see no such number.
  Confirmed by a check.
- When opened on a phone, then the number stands in the same menu.

## Not included

- A number beside the tab "Tugas Saya" itself.
- Notifications by WhatsApp, by email or with a sound.
- A number that changes by itself while a page stays open.
- Any change to the database tables.

## Open questions

None.

## Steps

- [x] 1. What waits for Konselor is counted, by the rules of "Tugas Saya".
- [x] 2. The number beside Konseling in the menu.
- [ ] 3. The number follows at once after a press of Konselor.
