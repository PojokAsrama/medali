# Notifications on the phone, starting with tomorrow's activities

Depends on: Put MEDALI on a phone's home screen; Paste the daily schedule
message (both merged)
Group: Asrama

## What we want

A resident turns on notifications of MEDALI on their phone, and gets one
each evening with the dorm activities of the next day. What sends it is
made for more kinds later: today's violations, birthdays and Kaping
reminders.

## Who it is for

Students who live in a dorm.

## What should happen

- When a resident opens Profil saya, then a card "Notifikasi di HP ini" has
  "Nyalakan". The phone asks its own question only after they press it.
- When they allow it, then a sample notification comes, and the card shows
  "Matikan", "Kirim contoh" and a tick "Kegiatan besok".
- When it is 21.00, then each resident with it on gets one notification,
  such as "6 kegiatan. Pertama: Apel Pagi 05.30.", of the activities they
  take part in by dorm, religion and study program. The hours and
  "Ditiadakan" of a pasted schedule message count.
- When it comes after midnight, then it is still right: its title names the
  day, such as "Kegiatan Rabu, 14 Okt".
- When the notification services cannot be reached at 21.00, then it is
  tried again each minute until 05.00. Confirmed by a check.
- When staff change or remove the address a student signs in with, then
  the notifications of that account stop on every phone.
- When they have no activity the next day, or approved leave for all of
  it, then nothing comes.
- When the app starts again at 21.00, or two copies run at once, then
  nobody gets it twice, and it still comes until 05.00. Confirmed by a
  check.
- When they press the notification, then Kegiatan asrama opens, after
  signing in when they are signed out.
- When they press "Matikan" or "Keluar", or another person signs in with
  Google on that phone, then their notifications stop there. Being signed
  out after 8 hours without use does not stop them.
- When the phone blocks notifications, or an iPhone opened MEDALI in the
  browser, then the card says what to do instead of a button.
- When a sixth phone is turned on, then the oldest one is dropped.
- When any other role sends by hand, then the server refuses, and so does
  an address that is not of a known notification service. Confirmed by a
  check.
- When the keys are not set, then the card does not show and nothing is
  sent.

## Not included

- Violations, birthdays, Kaping reminders and messages typed by staff.
- A reminder before each activity, or news of a schedule changed after 21.00.
- Opening MEDALI without internet. No page or record is kept on the phone.
- Sending at a set time on the previews at Vercel, which do not run all the time.

## Open questions

None.

## Steps

- [x] 1. The keys, their command, and a message locked for one phone.
- [x] 2. Phones that are turned on, what each person ticks, and what was sent.
- [x] 3. The sender that looks every minute, with tomorrow's activities.
- [x] 4. The card on Profil saya, and what the phone does with a message.
- [x] 5. Opening the right page, and stopping on "Keluar" or another sign-in.
- [x] 6. Hosting settings, their guide, and "Kebijakan privasi".
