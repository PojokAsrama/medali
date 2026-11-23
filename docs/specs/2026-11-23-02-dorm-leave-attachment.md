# Dorm leave attachment

Depends on: Dorm leave requests
Group: Asrama

## What we want

When a resident asks for leave on Perizinan asrama, they attach one
picture as supporting proof, "Lampiran data dukung". Pengelola Asrama
sees the picture on the request card and can download it before
approving or rejecting.

## Who it is for

- Attach: Mahasiswa who live in the dorm.
- Open and download: the resident themselves, Pengelola Asrama, and the
  roles that already read the requests.

## What should happen

- When a resident opens "Ajukan izin", then they see "Lampiran data
  dukung (gambar JPG atau PNG, maks. 4 MB)".
- When they send the form without a picture, then nothing is saved and
  the message asks for one.
- When they pick a file that is not JPG or PNG, or is over 4 MB, then the
  screen says why before sending, and the server refuses it too.
  Confirmed by a check.
- When the request is saved, then "Riwayat izin saya" shows the
  attachment and the resident can open it.
- When Pengelola Asrama opens a card, then they see "Lampiran", can open
  the picture on the page, and can press "Unduh" to download it.
- When a student opens the attachment of another student's request, or
  someone without the right to see requests opens it, then the server
  refuses it. Confirmed by a check.
- When the form is used on a phone, then the file choice fits one column
  and the camera can be used.
- When the sample data is loaded, then some sample requests carry a
  sample picture.

## Not included

- More than one picture per request.
- PDF or other file types.
- Adding or changing the attachment after the request is sent.

## Decided

1. A picture is required for all three kinds: Pesiar, ITMK and Khusus.
2. One picture per request.
3. The attachment is opened by the resident themselves, Pengelola
   Asrama, and the roles that already read the requests: BAM - BPHK,
   Kepala Unit, Direktur / Wakil Direktur, and Ketua Program Studi for
   their own study program only.
4. JPG and PNG only, 4 MB at most, the same limit as other attachments.
5. Pengelola Asrama may decide without opening the picture; it is
   supporting proof, not a required step.
6. Decided while building: the picked picture is checked against JPG,
   PNG and 4 MB on the screen, then made smaller on the phone or laptop
   and sent as a JPG, as the attachment of a clarification is.
7. Decided while building: requests sent before this change have no
   picture; their history and cards show no "Lampiran".

## Steps

- [x] 1. Each leave request can keep one picture in file storage, and
  some sample requests get a sample picture.
- [x] 2. Residents attach a picture when they ask for leave and see it in
  their history, with checks.
- [ ] 3. Pengelola Asrama and the roles that read requests open and
  download the attachment, and others are refused, with checks.
