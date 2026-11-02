# Sign in with email and password

Group: Groundwork
Kind: feat

## What we want

People sign in on "Masuk" with their email and a password. Nobody has a
password at first: each person sets one with "Lupa kata sandi?", which
emails them a link. The first "Kepala Unit" account, named "admin", is
made by the app from a setting at the hosting. "Masuk dengan Google" is
hidden while Google sign-in is not set up; its code stays.

This reverses "Not included: passwords" of the Google sign-in spec, by
the owner's choice: Google sign-in is not used for now.

## Who it is for

Every role.

## What should happen

1. When the Google sign-in settings are empty, then "Masuk" does not
   show "Masuk dengan Google".
2. When a person enters their email and the right password on "Masuk",
   then they are signed in and see their start page, and a line goes
   into the sign-in log.
3. When the email or the password is wrong, or the account has no
   password yet, then one message says the email or password is wrong,
   without saying which, and points to "Lupa kata sandi?".
4. When an account gets 5 wrong passwords in a row, then signing in to
   it waits 15 minutes, and the message says so.
5. When a person enters an email in "Lupa kata sandi?", then they always
   see the same message: if the email is registered, a link was sent. A
   link is emailed, in Bahasa Indonesia, from "MEDALI"
   <no-reply@medali.site>, only to an account that is not removed, and
   at most once every 5 minutes for the same account.
6. When a person opens the link within 1 hour, then they set a password
   of at least 8 characters, typed twice, and are signed in. The link
   then stops working, and every other sign-in of that account ends. A
   link that is expired or used says so and offers to send a new one.
7. When the app starts with no "Kepala Unit" account that is not
   removed, and the admin email setting is filled in, then it makes the
   account "admin" with the role "Kepala Unit" and no password, with a
   line in the log of role changes.
8. A password is kept only scrambled. It is never shown, logged or
   written anywhere else. The link holds a one-time key that is kept
   only scrambled too.
9. While the two email settings are empty, "Lupa kata sandi?" says
   sending email is not set up yet, and nothing else happens. With only
   one of them filled, the app refuses to start and names the missing
   one.
10. "Ganti peran" works as before on previews and on a local computer.

## Not included

- Uploading users from a CSV file: the next spec.
- Changing a password while signed in.
- Turning Google sign-in on.

## Open questions

None.

## Steps

- [ ] 1. "Masuk dengan Google" is hidden while its settings are empty.
- [ ] 2. Accounts can hold a scrambled password, and people sign in with
  email and password, with the limit of 5 wrong tries.
- [ ] 3. Sending email through Resend, with its key and the sender as
  two settings, both filled or both empty.
- [ ] 4. "Lupa kata sandi?": asking for a link.
- [ ] 5. Setting a password from the link.
- [ ] 6. Making the "admin" account on start from the admin email
  setting.
- [ ] 7. The hosting doc says how to set up Resend, its records at
  Cloudflare, the settings at Render, and the admin's first sign-in.
