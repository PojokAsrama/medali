# PR previews on Render

## What we want

Each PR to `PojokAsrama/medali` gets its own preview link on Render, with
sample data and "Ganti peran", so the owner can try a change before
merging it. Each preview has its own app, database and file storage,
copied from the Render setup, and is removed when the PR closes or goes
quiet. `medali.site` and its real data are never touched.

## Who it is for

The owner, who tries PRs. Everyone, through the sample accounts on "Ganti
peran".

## What should happen

- When a PR is opened, then Render makes a preview with its own link, and
  its own empty database and file storage.
- When that preview starts the first time, then it fills itself with the
  sample data and sample files, and "Ganti peran" works.
- When a new commit is pushed to the PR, then the preview is built again,
  takes in only the new table changes, and keeps its data.
- When the PR is merged or closed, or gets no push for 3 days, then
  Render removes the preview and everything in it.
- When the app at `medali.site` starts, then it is still in real-data
  mode, with no "Ganti peran" and no sample data, exactly as now.
- When a preview's settings would point at the database or file storage
  of `medali.site`, then it refuses to start, and the log says why.
- The hosting doc says how the owner turns on the Pro plan and previews in
  the Render dashboard, and what they cost: US$25 a month for the plan,
  plus each preview's running time.

## Not included

- A preview of `main` beside `medali.site`.
- Removing the Vercel and Neon setup from the repo.
- Paying for the Pro plan: the owner does it in the Render dashboard.
- Moving PR 11 (Tanggal lahir): it takes in `main` after this is merged.

## Open questions

None.

## Steps

- [ ] 1. The app knows it is running as a Render PR preview, and only then
  runs in sample mode with "Ganti peran".
- [ ] 2. A preview fills itself with sample data and sample files on its
  first start, and refuses the database or files of `medali.site`.
- [ ] 3. The Render setup turns on previews, with the smallest sizes and
  removal after 3 quiet days.
- [ ] 4. The hosting doc and the repo rules say where previews run now.
