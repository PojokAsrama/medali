# Care rooms and the care history of dorm residents

Depends on: Dorm health status, Dorm health notes, Delete dorm health
notes, BAM reads approved leave
Group: Asrama

## What we want

On Asrama › Kesehatan, staff see which resident is in which isolation or
difabel room now, and where each resident was cared for before, from when
until when, beside the illness already in their health notes.

## Who it is for

- Keep the list of rooms: Kepala Unit and Pengelola Asrama.
- Choose a resident's room: who changes Status today (Kepala Unit,
  Pengelola Asrama, BAM - Kesehatan).
- Read the rooms and the history: who reads the list of sick residents
  today, so BAM - BPHK and BAM - Kabid Sisfo too, and Pengasuh for their
  own mentees. No role reads more illnesses or notes than before.
- Direktur and Ketua Program Studi keep numbers only.

## What should happen

- When a keeper opens "Ruang perawatan", then they add a room with a name
  and a kind, Isolasi or Difabel, or remove an empty one. A name already
  in use, or a room someone is in, is refused.
- When Status is chosen and there are rooms, then Isolasi Asrama is
  offered once for each room. The server refuses it without a room, or
  with a room that was removed. With no rooms yet it works as before.
- When a reader opens Kesehatan, then "Sedang ditempati" shows each room
  with who is in it and since when, or "Kosong". A room may hold more than
  one resident. Someone in Isolasi Asrama with no room yet is under "Ruang
  belum dipilih".
- When a room holds someone who is not a Pengasuh's mentee, then that
  Pengasuh sees "Terisi" and no name.
- When a reader looks at "Riwayat perawatan", then each stay shows the
  resident, the place, the start, the end or "Masih dirawat", and the
  illness and note, newest first, 25 per page. Residents who are Sembuh
  stay in it.
- When a resident moves to another place or room, then one stay ends and
  the next begins. Sembuh ends the last one.
- When a status is replaced within 10 minutes, then it was a wrong choice
  and does not show.
- When the note is shown, then it is the one saved last of those dated on
  or before the end of the stay, with its date, or "Belum ada catatan". So
  a corrected note wins here as it does in the list of sick residents.
- When changes were logged before this work, then they show too, without a
  room.
- When "Hapus" is confirmed, then the history up to then no longer shows;
  the question says so, and the database keeps it.
- When the history is searched by name or NIM, or filtered by place, then
  it follows, and the search and filters of the list above stay as they
  are.
- When the BAM web reads, then its answer is as before: a room, and a move
  between rooms, change nothing in it. Confirmed by a check.
- When a role without the right sends a request by hand, then the server
  refuses it. Confirmed by a check.
- When the tab is opened on a phone, then nothing scrolls sideways.

## Not included

- What a student sees of their own history: a spec of its own.
- VIP rooms, the name of a hospital, filling in past stays by hand, former
  residents, and mental health.

## Decided

1. The rooms are entered in the app, never written in this repo. Sample
   rooms have made-up names.
2. A room belongs to Isolasi Asrama; it is not a seventh status.
3. A move between rooms keeps the time the status was set.

## Steps

- [x] 1. The list of rooms, with its right and its panel.
- [x] 2. The room chosen with Status, kept and logged, and the check that
  the BAM web gets the same answer.
- [x] 3. "Sedang ditempati".
- [x] 4. "Riwayat perawatan", with its search and filter.
