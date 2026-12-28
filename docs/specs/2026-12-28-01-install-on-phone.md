# Put MEDALI on a phone's home screen

## What we want

A person can put MEDALI on their phone like an app: its own icon on the home
screen, opening full screen without the browser's bars. On an iPhone, a short
hint says how, once. This is the first step towards notifications on the phone.

## Who it is for

Everyone who signs in.

## What should happen

- When a person on an Android phone chooses "Instal aplikasi" or "Tambahkan ke
  layar utama" in Chrome, then an icon named "MEDALI" with the MEDALI logo
  appears, and opening it shows the app full screen.
- When a person on an iPhone adds MEDALI through the Share button, then the
  same icon and name appear, and opening it shows the app full screen.
- When a signed-in person opens MEDALI in the browser of an iPhone for the
  first time, then a short hint says how to add it: press Share, then "Tambah
  ke Layar Utama". They can close it.
- When they open any page after that, or sign in again on that iPhone, then
  the hint does not show.
- When MEDALI is opened from the home screen, on a computer or on Android,
  then no hint shows.
- When there is no internet, then MEDALI does not open and shows nothing that
  was seen before. No page and no record is kept on the phone for offline use.

## Not included

- Notifications. They are the next spec: birthdays, coming dorm activities,
  today's violations and Kaping reminders.
- Working without internet.
- Staying signed in longer. As now, 8 hours without use signs a person out.
- A hint or an install button for Android, and anything special for iPad.
- An app in the Play Store or App Store.

## Open questions

None. "Once" is counted per iPhone and noted on the phone itself. Android gets
no hint.

## Steps

- [x] 1. Add the app's name, icons and full-screen opening.
- [x] 2. Show the hint once on an iPhone.
