# The cheapest Render setup

Group: Groundwork
Kind: chore

## What we want

The Render setup costs as little as it can while keeping the data and the
files: about $13.55 a month instead of $25.75. The app runs on Render's
free size, the database gets 1 GB of storage instead of Render's default
15 GB, and the file storage gets a 1 GB disk instead of 5 GB.

## Who it is for

The owner, who pays for it.

## What should happen

1. When the owner makes the setup from the repo in the Render dashboard,
   then Render shows the app on the free size, the database
   (`0.1c-256mb`) with 1 GB of storage, and the file storage
   (`0.5c-512mb`) with a 1 GB disk.
2. When nobody opens the app for 15 minutes, then it sleeps. The next
   visit waits about a minute while it starts again, with its data and
   files as they were.
3. The hosting doc says that the app sleeps, and that the database
   storage and the file disk can be made larger later but never smaller.

## Not included

- Storage that grows by itself when it is full.
- Any other change to the setup.

## Open questions

None.

## Steps

- [ ] 1. The Render setup puts the app on the free size, and gives the
  database 1 GB of storage and the file storage a 1 GB disk.
- [ ] 2. The hosting doc says what the cheapest setup means.
