# Google sign-in with one admin Gmail address

Group: Groundwork
Kind: feat

## What we want

People sign in only with "Masuk dengan Google". Only campus Google
accounts and one admin address, named in a setting at the hosting, may
sign in, and only when an account with that email exists in the app.
The app makes the admin account on start, as "Kepala Unit" for now, so
the admin can add everyone else in "Pengguna dan peran".

## Who it is for

Every role; the admin first.

## What should happen

1. When a person with a campus Google account whose email has an
   account presses "Masuk dengan Google", then they are signed in, as
   today.
2. When a Google account's email has no account, then the sign-in is
   refused with today's message.
3. When the address is neither a campus one nor the admin address, then
   the sign-in is refused as outside the campus, as today, even when an
   account has that email.
4. When the admin signs in with the admin address, and Google says the
   address is confirmed, then they are signed in to the admin account,
   although it is not a campus Google account.
5. When the app starts with no "Kepala Unit" account that is not
   removed, and the admin address setting is filled in, then it makes
   the account "admin" with that address and the role "Kepala Unit",
   with a line in the log of role changes. A later start with a
   "Kepala Unit" changes nothing. It never prints the address.
6. When "Kepala Unit" adds a person in "Pengguna dan peran", then the
   email must be a campus address, as today. The admin account keeps
   its address.
7. The admin address lives only in a setting at the hosting, never in
   the repo.

## Not included

- Signing in with email and password.
- Uploading users from a CSV file.
- What happens to the admin account when "Kepala Unit" is handed over
  to the real Kepala Unit: settled in a later spec, before that
  hand-over. The admin address stays allowed to sign in.

## Open questions

None.

## Steps

- [ ] 1. Sign-in lets in the admin address from its setting beside
  campus addresses.
- [ ] 2. The app makes the "admin" account on start from that setting.
- [ ] 3. The hosting doc says how to make the Google keys under a
  personal Google account, which address to register at Google, and
  the settings to fill in at Render.
