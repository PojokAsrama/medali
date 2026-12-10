# Hide log values

## What we want

When a page fails because of a database query, the app's log at Render
now shows the query with every value filled in, such as students' email
addresses and the codes of their sign-in sessions. The log keeps showing
what failed and why, but never those values. The building rules already
say there is no personal data in logs.

## Who it is for

- Every role: their data stays out of the log.
- The owner, who reads the log at Render to find problems.

## What should happen

- When a page or a save fails on a database query, then the log shows
  the query without its values, with the database's own error code and
  message, and no email, name, sign-in code or other entered value. A
  check confirms this.
- When the database cannot be reached, then the log says so, with no
  values in it. A check confirms this.
- When a page fails, then the person sees the same message on screen as
  before, "Halaman tidak dapat ditampilkan".
- When nothing fails, then pages work and show the same as before. This
  is tried on the Render preview.

## Not included

- Removing old log lines at Render. They stay until Render deletes them.
- Other messages the app writes to the log on purpose. These hold no
  personal data already.

## Open questions

None.

## Steps

1. [x] Leave the values out of the log when a database query fails, with
   a check.
2. [x] Write in the lasting docs what the log may and may not show.
