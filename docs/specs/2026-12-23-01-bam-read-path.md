# BAM reads approved leave and dorm health status

Depends on: Dorm leave requests, Return from leave, Dorm health status
Group: Asrama

## What we want

The BAM web fills its own attendance with ITMK, Izin and Sakit without
anyone asking around. For that, Medali offers one read-only address that
the BAM web reads every minute with a secret key. It gives the approved
leave and the care status of dorm residents, and nothing more. While no key
is set, the address is off.

## Who it is for

- The BAM web, a system and not a person. It gets no account.
- Kepala Unit, who sees on "Hak akses" what the BAM web may read.

## What should happen

Each is confirmed by a check, unless it says otherwise.

- When the address is read with no key, a wrong key, or a key in the
  address itself, then it is refused, and the database is not asked.
- When no key is set, or the key is shorter than 32 characters, then every
  read is refused.
- When the key is changed, then the old one stops working at once.
- When the right key reads, then the answer holds only residents of a dorm
  today, and leave that touches the 7 days before today up to the 7 days
  after today.
- When a leave is Diajukan, Ditolak or Dibatalkan, then it is not there.
- When Pengelola Asrama approves a leave, then it is there on the next read.
- When a leave becomes Selesai, then it stays, with the actual return time.
- When a leave is no longer valid for any reason, then it is gone from the
  next answer.
- When a resident has a Status, then NIM, Status and since when are there.
  Sembuh stays 7 days, then goes. A removed Status is gone at once.
- When anything is read, then Keperluan, Jenis keperluan, Tujuan, Kontak,
  notes, pictures, names, sickness, medicine and counselling are never
  there. The check fails when any field outside the agreed list appears.
- When nothing changed since the last read, then the answer says so and
  carries no data.
- When more than 10 reads come within a minute, then the rest are refused
  until the minute is over.
- When it is read, then the app's log gets one line: when, the result and
  how many rows. It holds no key, NIM or name. Refused reads are logged at
  most once a minute.
- When anything is sent to the address to change data, then it is refused.
- When Kepala Unit opens "Hak akses", then a line "Web BAM" shows what it
  may read. Confirmed on the preview.

## Not included

- The reader on the BAM web.
- Occupancy of the first-floor rooms: its own spec, on this same address.
- Cancelling an approved leave, and the limit of 5 hours before the start.
- Any new table or column.

## Decided

1. Building and trying use sample data. The key at medali.site is set only
   after UPK agrees in writing that the BAM web reads the health status.
2. The six care statuses are sent. How little the BAM web then shows is
   decided there.
3. Each answer is the whole state within its days, not the changes since a
   moment, so a missed read mends itself.

## Load

- medali.site: 1,440 reads a day, on a server that never sleeps.
- Neon holds the Vercel previews only. Reading a preview every minute would
  keep it awake: about 180 compute hours a month of the free 100. The BAM
  web therefore never reads a Vercel preview on a schedule.

## Steps

- [x] 1. The list of what the BAM web may read, beside the roles, shown on
  "Hak akses".
- [x] 2. The key: its setting, and the check of it.
- [x] 3. The leave and the health status as the answer gives them.
- [x] 4. The address, with "nothing changed", the limit and the log line.
- [x] 5. The contract in `docs/BAM-READING.md`, and the setting in
  `docs/HOSTING.md`.
