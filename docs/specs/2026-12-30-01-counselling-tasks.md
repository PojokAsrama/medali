# Tugas Saya on Konseling

Depends on: nothing beyond what is merged
Group: Konseling

## What we want

Konseling gets the tab "Tugas Saya". It sums up the counselling requests
and everything that waits for Konselor. Today this is spread over
"Kalender" and "Daftar Mahasiswa".

## Who it is for

- Konselor only.

## What should happen

- When Konselor opens Konseling, then "Tugas Saya" is the first tab and
  opens at once.
- At the top stand four numbers, one for each part below.
- "Pengajuan perlu dijadwalkan" lists the requests in "Diajukan",
  "Menunggu jadwal" and "Minta jadwal ulang". A request for another named
  Konselor is left out.
- "Sesi perlu diselesaikan" lists the reader's own sessions whose time has
  passed and that are not yet marked Selesai or Tidak hadir.
- "Rujukan asrama belum ditindaklanjuti" lists the referred students who
  were never asked for consent and have no active request.
- "Sesi saya 7 hari ke depan" lists the reader's own coming sessions, the
  soonest first, as a reminder.
- Each row shows the name, the NIM and what its part needs, such as the
  Jenis, the status and the time. The student's confidential story is
  never shown.
- When "Buka" is pressed, then that request opens on "Kalender". When
  "Tindak lanjuti" is pressed on a referral, then "Daftar Mahasiswa" opens
  with that student picked.
- Each part shows at most 10 rows, with the number in all and a link to
  the whole list. An empty part says so in one line.
- When something was dealt with, then it leaves the list.
- Kepala Unit still lands on "Evaluasi", and the page of Mahasiswa does
  not change. Any other role is refused. Confirmed by a check.
- When opened on a phone, then each list is shown as cards.

## Not included

- Approving or changing a schedule on this tab itself.
- A number beside Konseling in the menu.
- Notifications.
- Any change to the database tables.

## Open questions

None.

## Steps

- [x] 1. The requests and sessions that wait are read, for Konselor only.
- [x] 2. The tab "Tugas Saya" with its numbers, requests and sessions.
- [x] 3. The dorm referrals not yet followed up, with their links.
