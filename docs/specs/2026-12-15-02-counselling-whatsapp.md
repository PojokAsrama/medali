# Contact a student by WhatsApp from Daftar mahasiswa

Depends on: nothing beyond what is merged
Group: Konseling

## What we want

When registering for counselling, a student enters their WhatsApp
number. On Konseling, "Daftar mahasiswa" shows that number after the
student's Prodi, and a "WhatsApp" button to the right of "Buka". The
button opens a WhatsApp chat with that number, so the counsellor can
reach the student quickly.

## Who it is for

- Enter the number: Mahasiswa.
- See the number and use the button: Konselor.

## What should happen

- When a student opens "Daftar konseling sukarela", then they see a
  "Nomor WhatsApp" field, and it must be filled in.
- When a student sends the form with an empty number or a number that
  is not valid, such as letters or too few digits, then the form is not
  sent and a message in Bahasa Indonesia says what is wrong.
- When a student sends a number starting with 08, +62 or 62, then it is
  accepted and stored in one form, starting with 62.
- When a counsellor opens "Daftar mahasiswa", then a student who
  registered with a number shows that number right after their Prodi,
  and has a "WhatsApp" button right of "Buka". This also works on a
  phone screen.
- When the counsellor presses "WhatsApp", then WhatsApp opens in a new
  tab with an empty chat to that number.
- When a student has registered more than once, then the number and the
  button come from their latest registration.
- When a student has no number, because they registered before this
  change or were only scheduled by a counsellor, then no number and no
  "WhatsApp" button are shown for them.
- When someone without access to "Daftar mahasiswa" uses the app, then
  they never receive a student's number. Confirmed by a check.

## Not included

- No pre-written message in the chat.
- The number cannot be changed later from a profile page.
- The app itself sends no WhatsApp messages.

## Open questions

None.

## Steps

- [ ] 1. Store a WhatsApp number with each counselling registration, and
  add the required "Nomor WhatsApp" field and its checks to the form.
- [ ] 2. Send the latest number of each student to "Daftar mahasiswa",
  for counsellors only.
- [ ] 3. Show the number after Prodi and add the "WhatsApp" button right
  of "Buka", on the wide screen and on a phone.
