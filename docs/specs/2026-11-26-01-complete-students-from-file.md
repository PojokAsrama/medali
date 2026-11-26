# Complete registered students from a file

## What we want

On Pengaturan › Pengguna baru mahasiswa › Unggah berkas, a row whose NIM is
already registered is no longer always skipped. Its Agama, Tanggal lahir,
Tempat lahir, Kelas, Provinsi, Instansi asal and Email are saved over what
the student has now. A row whose data is already the same is skipped, so
nothing is saved twice.

## Who it is for

- Everyone who can use Unggah berkas today.

## What should happen

1. When staff pick a file with a row for a registered student whose Agama,
   Tanggal lahir, Tempat lahir, Kelas, Provinsi or Instansi asal is empty,
   then the summary counts that row as "akan diperbarui", and saving fills
   in those fields.
2. When such a field is already filled but the file has a different value,
   then saving replaces it with the value in the file.
3. When a cell for one of these fields is empty in the file, then the
   student keeps what they have; an empty cell never clears data.
4. When the file has an email for a registered student whose account has
   no email, or a different one, or who has no account at all, then saving
   puts that email on their account. A student with no account gets one.
   From then on the student signs in with Google with that email.
5. When that email is not on the campus domain, or belongs to another user,
   then the row is skipped with that reason, and nothing in it is saved.
6. When every one of these fields in the row is the same as what the
   student has, then the row is skipped with "datanya sudah sama".
7. When the row's Nama, Prodi, Jalur, Jenis kelamin, Angkatan, Status or a
   ya/tidak column is different from the student's data, then that part is
   not changed; only the fields above are.
8. When a row of a registered student breaks a rule that a new student's
   row must follow, then it is skipped with the same reason as today.
9. When the NIM belongs to a removed student, then the row is skipped as
   today and nothing is filled in.
10. When staff press "Simpan", then the message says how many students were
    added and how many were updated, and a student saved from an older
    screen at the same moment is not overwritten without notice.

## Not included

- Changing Nama, Prodi, Jalur, Jenis kelamin, Angkatan, Status or ya/tidak
  columns through a file.
- Completing data on the form ("Satu mahasiswa").

## Open questions

None.

## Steps

1. [ ] Sort the rows of registered students into "akan diperbarui" or
   "datanya sudah sama", with the email checks.
2. [ ] Show the new counts and the updated rows in the summary before
   saving.
3. [ ] Save the updates with the file, set the account email or make the
   account, and show the final message.
