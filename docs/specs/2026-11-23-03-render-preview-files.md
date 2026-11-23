# File storage for the preview at Render

## What we want

The preview at Render gets its own small file storage, so pictures and
papers can be sent and opened there, as on `medali.site`. It is apart
from the file storage of `medali.site`: the preview can never reach
those files. Each time the preview starts its database over, its files
are emptied too and the sample pictures are put back.

## Who it is for

The owner, who tries PRs on the preview. Everyone, through the sample
accounts on "Ganti peran".

## What should happen

- When a sample account opens a sample record that has a picture or a
  paper (an attendance photo, a clarification paper, a report of a return
  from leave, a request for a SIKU gain) on the preview, then the picture
  opens and can be downloaded.
- When a sample account sends a picture or a paper on the preview, then
  it is kept, and the role that checks it can open it.
- When the preview deploys a new commit, then its files are emptied with
  its database and the sample pictures are back; the log says how many
  files were removed and added.
- When the preview wakes from sleep, or its file storage starts again,
  then the files sent before are still there.
- When `medali.site` runs, then it keeps its own file storage and files,
  exactly as now. A check confirms that the Render setup gives the
  preview only its own file storage.
- The hosting doc says how the owner makes the new part at Render and
  what it costs.

## Not included

- File storage for the previews at Vercel.
- The sample pictures of dorm leave requests: they come with that work,
  once it takes in `main`.
- A larger disk, or a copy of the preview's files.

## Sizes

- The preview's file storage: its own, the same kind and size as that of
  `medali.site`, with a 1 GB disk, for about $7.25 a month more. The
  free app of the preview may reach it, inside Render.

## Open questions

None.

## Steps

- [x] 1. The Render setup gets the preview's own file storage with a 1 GB
  disk, given to the preview app only.
- [ ] 2. When the preview starts its database over, it also empties its
  own files, makes its place for files if missing, and puts the sample
  pictures back; waking keeps them.
- [ ] 3. The hosting doc says how to make the new part and what it costs.
