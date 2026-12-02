# BAM - KI and BAM - Kesehatan review leave requests

Group: Asrama

## What we want

BAM - KI checks leave requests on Perizinan asrama before Pengelola
Asrama does: they reject a request with a note on what is wrong, or
recommend it. BAM - Kesehatan does the same for requests for "Sakit atau
berobat" only. A recommended request comes first for Pengelola Asrama,
in a frame whose colour says who recommended it.

## Who it is for

- Review all requests: BAM - KI.
- Read and review sick leave only: BAM - Kesehatan.
- See the recommendation: Pengelola Asrama and the staff roles that
  already read requests.

## What should happen

- When BAM - KI opens Asrama, then they see the tab Perizinan asrama with
  the same numbers, filters and cards as staff.
- When BAM - Kesehatan opens Asrama, then they see the tab Perizinan
  asrama with only Izin khusus whose Jenis keperluan is "Sakit atau
  berobat", in every status. The numbers count only those, and there is
  no kind filter.
- When BAM - KI opens a request that waits, then they can open and
  download "Lampiran". On a request that no longer waits, the server
  refuses the attachment. Confirmed by a check.
- When BAM - Kesehatan opens a sick leave request in any status, then
  they see its status, the decision note and "Lampiran".
- When BAM - KI, or BAM - Kesehatan on a sick leave request, presses
  "Tolak" on a request that waits, then a note is required, at most 500
  characters. The request becomes Ditolak, and the resident sees the
  note in "Riwayat izin saya", as when Pengelola rejects.
- When either of them presses "Rekomendasikan", with an optional note,
  then the request stays Diajukan and the card shows "Direkomendasikan
  BAM - KI" or "Direkomendasikan BAM - Kesehatan", with who, when and
  the note.
- When Pengelola Asrama opens "Menunggu verifikasi", then recommended
  requests come first, soonest start first, and the others follow,
  soonest start first. A request recommended by BAM - KI has a maroon
  frame. One recommended by BAM - Kesehatan has a blue frame. Both
  frames stay clear in dark mode.
- When a request is recommended by both, then both labels show, and the
  frame has the colour of the recommendation that came first.
- When Pengelola Asrama decides a request, whether recommended or not
  checked at all, then "Setujui" and "Tolak" work as they do today.
- When a role has recommended a request, then that role no longer sees
  "Tolak" or "Rekomendasikan" on it. A second review sent by hand by the
  same role is refused. Confirmed by a check.
- When a reviewer opens their own request, then no buttons show, and the
  server refuses a review of it. Confirmed by a check.
- When BAM - Kesehatan opens another kind of request or its attachment,
  or reviews one, then the server refuses it. Confirmed by a check.
- When any other role sends a review, or a review is sent on a request
  that no longer waits, then the server refuses it. Confirmed by a check.
- When a reviewer rejects and Pengelola approves at the same moment,
  then the one that comes second is refused with a message. Confirmed by
  a check.
- When the resident opens "Riwayat izin saya", then a recommended
  request still shows Diajukan, with no label.
- When the sample data is loaded, then a few waiting requests are
  recommended by BAM - KI, and one sick leave request by BAM -
  Kesehatan.
- On a phone, the buttons and the frames fit the screen with no
  sideways scroll.

## Not included

- Withdrawing a recommendation.
- Making a review by BAM - KI or BAM - Kesehatan required.
- The letter template link and collective leave. Each has its own spec.

## Open questions

None.

## Steps

- [x] 1. A request keeps each recommendation (which role, who, when,
  note), and the sample data has a few.
- [x] 2. BAM - KI gets the Perizinan asrama tab and the rights to
  review, with checks (own request, other roles, attachments).
- [ ] 3. BAM - KI rejects with a note and recommends.
- [ ] 4. Pengelola Asrama sees recommended requests first, in a frame
  coloured by who recommended them, and staff see the labels.
- [ ] 5. BAM - Kesehatan reads, rejects and recommends sick leave
  requests only, with checks.
