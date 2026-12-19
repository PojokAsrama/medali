# Next.js and semver versions with known security holes

Depends on: nothing beyond what is merged
Kind: chore

## What we want

The app is built on Next.js 16.4.2. The public list of known security
problems names seven for it, all moderate and all fixed in 16.4.5. It also
names one moderate problem in semver 7.8.5, a small package that Next.js
brings in, fixed in 7.8.6. After this work the app uses versions with none
of these problems, and works as before.

## Who it is for

Everyone who uses the app, and the owner of the hosting and the campus
server.

## What should happen

- When the packages the app runs on are checked against the public list,
  then nothing is found for Next.js or semver.
- When the app is built or started on a local computer, then Next.js shows
  no security warning.
- When the full set of checks runs, then every check passes.
- When someone picks an account on "Ganti peran" on the preview, then they
  are signed in as that account.
- When staff upload a poster on "Pengumuman", then its picture is shown.
- When someone who may open a file downloads it, then the file arrives and
  opens.
- When an account opens a page its role may not see, then the page is
  refused.

## Not included

- Moving to Next.js 16.5.
- Updating any other package.
- Any change to what a page shows or who may see it.

## Decided

1. Next.js moves to 16.4.6, the newest 16.4 release, out since 9 November.
   16.5.3 is only two days old.
2. semver moves to 7.8.6. It is not added to the app's own package list.
3. If the update breaks something, only that is fixed, in the same PR.

## Open questions

None.

## Steps

- [ ] 1. Update Next.js to 16.4.6 and semver to 7.8.6, with the full checks
  and the package check passing.
