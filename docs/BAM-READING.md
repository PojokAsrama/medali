# What the BAM web reads

The BAM web is the dorm council's own app, outside MEDALI. It reads two
things from MEDALI once a minute, to fill its attendance: approved dorm
leave, and where a sick resident is cared for. It only reads. What it may
read is listed beside the roles and shown on "Hak akses aplikasi lain".

This file is the agreement between the two apps. A new field, or another
meaning of one, needs a spec here first.

## Asking

```
GET https://medali.site/data/bam
Authorization: Bearer <the key>
If-None-Match: <the ETag of the last answer that was worked through>
```

The key goes only in that header, never in the address.

| Answer | Meaning | What the reader does |
|---|---|---|
| 200 | The whole state, with its fingerprint in `ETag` | Works through it, then keeps the `ETag` |
| 304 | Nothing changed; no data | Notes that the reading works |
| 401 | The key is wrong, or the reading is off | Changes nothing, warns its admin |
| 429 | More than 10 reads in a minute | Waits a minute |
| 5xx, or no answer | MEDALI has a fault | Changes nothing, tries the next minute |

## The answer

Made-up data:

```json
{
  "versi": 1,
  "rentang": { "dari": "2027-01-04", "sampai": "2027-01-18" },
  "izin": [
    {
      "id": "00000000-0000-4000-8000-000000000003",
      "nim": "0000000003",
      "jenis": "khusus",
      "mulai": "2027-01-08T16:00:00+07:00",
      "selesai": "2027-01-10T17:00:00+07:00",
      "status": "selesai",
      "kembali": "2027-01-10T17:25:00+07:00"
    },
    {
      "id": "00000000-0000-4000-8000-000000000001",
      "nim": "0000000001",
      "jenis": "pesiar",
      "mulai": "2027-01-11T09:00:00+07:00",
      "selesai": "2027-01-11T17:00:00+07:00",
      "status": "disetujui",
      "kembali": null
    },
    {
      "id": "00000000-0000-4000-8000-000000000002",
      "nim": "0000000002",
      "jenis": "itmk",
      "mulai": "2027-01-11T19:00:00+07:00",
      "selesai": "2027-01-11T22:30:00+07:00",
      "status": "disetujui",
      "kembali": null
    }
  ],
  "sakit": [
    {
      "nim": "0000000004",
      "status": "isolasi_asrama",
      "sejak": "2027-01-10T20:15:00+07:00"
    },
    {
      "nim": "0000000005",
      "status": "sembuh",
      "sejak": "2027-01-09T07:40:00+07:00"
    }
  ]
}
```

- `rentang`: 7 days before today up to 7 days after it, both included.
- `izin`: approved leave of residents of a dorm that touches those days.
  It touches them from `mulai` to `selesai`, or to `kembali` when that is
  later. Leave that starts more than 60 days before `dari` is left out.
- `jenis`: `pesiar`, `itmk` or `khusus`.
- `status` of leave: `disetujui`, or `selesai` once the resident is back.
  `itmk` stays `disetujui`, as it needs no return.
- `selesai`: the return time as it stands now. When BAM extends leave, it
  is the new time, under the same `id`. Who extended it and why are never
  given.
- `kembali`: when the resident was back; null until then. It can be later
  than `selesai`, when they came back late.
- `sakit`: the last status set for each resident: `rawat_mandiri`,
  `isolasi_asrama`, `isolasi_poliklinik`, `rawat_inap_puskesmas`,
  `rawat_inap_rumah_sakit`, or `sembuh`, which leaves after 7 days.
- `sejak`: since when that status is set, not the first day of the
  sickness.
- Names, purposes, places, contacts, notes, pictures and anything else on
  health or counselling are never given.

## How the reader uses it

1. Each 200 is the whole state, not the changes since the last one.
2. Leave excuses from `mulai` to `selesai`, or to `kembali` when that is
   earlier. The hours of a late return count, unless the leave was
   extended. MEDALI's own attendance counts the same way.
3. An extension can come after `selesai` has passed. The attendance
   between the old time and the new one is then excused after all, also of
   activities already over.
4. Leave received before that still touches `rentang` but is no longer in
   `izin` does not hold from now on: the attendance still to come is no
   longer filled from it. Attendance of moments already past stays, as the
   resident may only have moved out of the dorm. Leave that no longer
   touches `rentang` is history and stays too.
5. A resident who is not in `sakit`, or is there as `sembuh`, is not sick.
6. `pesiar` or `khusus` with `selesai` passed and no `kembali` has not
   reported back yet.
7. The `ETag` is kept only after the whole answer was worked through.
8. The BAM web keeps no NIM, only its own hash of it. It hashes the NIM as
   it arrives. What it cannot match is counted, never written down.

Reading from Supabase with `pg_net`:

- It keeps each answer for hours, NIM and health status included. Remove
  the answer as soon as it was worked through, and keep `pg_net.ttl` short.
- While a request waits, its headers can be read by roles that may use
  `pg_net`, the key among them. Keep those roles few, and the key in Vault.
- Set `timeout_milliseconds` to about 10000.
- Never read a Vercel preview on a schedule: it keeps the preview's
  database awake, and uses up its free hours for the month.

## The key

- It is the setting `BAM_READ_KEY`, at least 32 characters. While it is
  empty or shorter, the reading is off and every read is refused.
- Make one on a computer with
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
  It goes only into the hosting and into the BAM web's Vault, never into
  the repo or a chat.
- To change it, fill in a new one at the hosting, then in the BAM web. The
  old one stops as soon as the app starts again. To stop the reading,
  empty it.
- It is set at `medali.site` only after UPK agrees in writing that the BAM
  web reads the health status.

Each read leaves one line in the app's log, starting with "BAM reading at":
when, the result and how many rows. Refused reads leave at most one line a
minute. No line holds a key, a NIM or a name.
