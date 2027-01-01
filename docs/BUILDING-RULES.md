# Building rules

Read this before writing or reviewing code. `CLAUDE.md` holds the rules
that apply to every session; this file holds the ones that only matter
while building.

## Where code goes

- `src/app/`: the screens and their addresses. Kept thin; the real work is
  in the features.
- `src/features/<area>/`: one folder per area of the app. It holds that
  area's rules, its database reads and writes, and its screen parts.
- `src/db/`: the table definitions and the changes to them.
- `src/academic-periods/`: the running academic period, how a period is
  named on screen, the tahap a semester belongs to, and a student's
  semester and tahap, read by every area that needs them. A student's
  semester and tahap come from what was entered for them, never from
  their angkatan. Each student keeps their current semester and tahap,
  and screens only read them; nothing counts periods for each student.
  The first page opened on or after the first day of a new period moves
  every Aktif student on once: one semester, the next tahap after two
  semesters in one, Semester 12 and Pematangan the last. The period is
  then marked, so it never moves anyone again, even if its days change
  or it is removed. A period not yet begun moves nobody. The angkatan
  still gives the semester of a past period, such as a closed semester
  or a past schedule. A penetapan of kelompok pengasuhan goes by tahap
  and academic period, not by angkatan: each tahap has one in the
  running period, holding its Aktif students who are in no kelompok. A
  new period starts every tahap again with none. A kelompok goes by
  tahap, program studi and jalur, and may hold students of any angkatan;
  its code shows its tahap, as "KP T1-D3PJK-01", numbered within the
  tahap, program studi and jalur. A student who moves to another tahap,
  when a new period moves them on or when Kepala Unit changes it by hand
  or by file, leaves their kelompok and waits in the penetapan of the
  new tahap; one who moves on a semester within the tahap stays. Their
  past scores and notes stay with the kelompok, and a kelompok left
  without members is ended.
  Groups in force can be formed anew in the running period, once a
  penetapan is fixed: each perombakan is a round of its own after the
  penetapan of the tahap. It moves its students on the day it is fixed.
  Its old groups are a "Kelompok lama": they keep who their members were
  and their mentor line, and their number is not given to another group.
  Cancelling it puts the students back in them, the last round first.
  A tahap goes on with one unfinished perombakan at a time: one with no
  group ticked is set aside, and is not listed until the others are fixed.
- `src/dorms/`: the four dorms, how a choice of dorm groups them, the
  rule for who lives in which, and a resident's room, read by every
  area that needs them.
- `src/mentoring/`: who is a mentee of a mentor today, which groups are
  in force, how a student leaves a group of another tahap, which members of a group are Aktif and how many it holds,
  how a list marks
  the students whose detail may be opened, with the name that links to
  it, the kinds and follow-ups of a mentoring note with their names, how
  a note is read for a list and shown in it, how many meetings a period
  has with their marks and suggested topics, which group a student has
  each of them with once a perombakan moved them, that one mark counts
  for each meeting after it, which lists an old mentor still has to fill
  in, how many meetings each group has filled in, the range a mentoring score lies in,
  the six indicators a mentoring score is given on with the indicators
  they start with, the score from 1 to 5 each takes with its meaning, and
  the rule for the final score of the six, the reasons for
  replacing a mentor with what the old mentor becomes, which mentor a
  replacement set Tidak aktif, which mentor is kept for a replacement
  that waits for its date, whether an account holds a group today, how a
  replacement gives its group the new mentor, today or once its date has
  come, the wait that keeps two changes of who holds which group apart,
  the status a survey period has by its dates, which survey period runs
  on a day, and the statements, scale and limits of the survey, read by
  every area that needs them.
- `src/character-scores/`: the scores of a character assessment, their
  Rerata and predikat, the predikat as the database asks it, how a
  Rerata and a predikat are shown, the medal
  chart, the bar of the predikat spread, each student's latest
  assessment and the one before it, their scores held at 70 under a
  Ringan or Sedang penalty, and who needs coaching by it, with
  the level and the weakest value, and the coaching status staff give
  such a student, with its start again at Teridentifikasi when a new
  assessment identifies them again, read by every area that shows
  character scores.
- `src/character-grades/`: the grade scheme in force with its weights
  and letters, each student's semester character grade with its four
  parts, read from the areas each part belongs to, who sees which
  grades, the rows and numbers of the grade list, how the
  grade and its letter are shown, the choice of those who reach the
  pass letter or not, and the closed semesters with the grades and the
  scheme each closing fixed, for every screen that shows the grade, and
  when each was closed, for every area whose time ends with it.
- `src/health-notes/`: the categories of a fitness test and of a health
  note, the limits in force and each student's latest score and note,
  the final category, how a note is checked, written, kept and shown,
  its form, the list of sick students with its numbers, the bars of
  how many students are in each category, and how a
  health count of 1 to 4 students shows as "<5", read by every area
  that keeps or counts health notes.
- `src/mental-health/`: the levels of a mental health screening with
  their rules, words and badges, each student's latest screening, the
  fixed facts of a counselling schedule, session and sharing, the reach
  of a published sharing with its level, the log of readings, and the
  summary of a student's sessions, read by every area that shows
  counselling or screening data.
- `src/discipline-penalties/`: the Kategori and Jenjang of a discipline
  penalty with their words and order, and the limit a Ringan or Sedang
  penalty puts on a student's character scores, with its reading, read
  by every area that shows those scores or records penalties.
- `src/clarifications/`: what a clarification of an absence takes, how
  its form and its file are checked, and how its file is shown, read by
  every area that takes clarifications.
- `src/discipline-penalties/`: what of a discipline penalty another area
  is told, such as the "Dasar" of a Penugasan sent from it, whether a
  student has an Instansi asal, and the badge of a suspended or
  dismissed student with its rule, read by every area that needs it.
- `src/notifications/`: the notifications on a person's phone: the card
  that turns them on, the phones and what each person turned off, the
  kinds with their hour and words, the clock that looks every minute,
  and how a message is locked and sent. A new kind says who gets it,
  when, what it says and which page it opens, and joins the list of
  kinds; the sending is not changed for it.
- `src/proof-files/`: the kinds of proof file, where each kind is kept
  with its removal mark, how a marked file leaves the file storage, and
  the log of removed proof files, read by every area that removes proof
  files.
- `src/auth/`: sign-in, the one list of what each role may do, which
  students an account may see by it, and what an app outside MEDALI may
  read, with the check of its key.
- `src/campus/`: what the campus server package checks and does when it
  starts.
- `src/ui/`: screen parts shared by more than one area.
- `docs/`: specs and lasting facts.

Rules:

1. One area does not reach into another area's files. What two areas both
   need moves to a shared place.
2. A rule that decides a score or a status is a plain function with no
   database inside it, so it is easy to test.
3. Only the server talks to the database and the file storage.
4. Take a thing from the file where it is defined, not through a file that
   only passes it along.

## Code

All code must be:

1. **Small.** Short functions that each do one thing, in small files. Make
   the smallest change that does the job.
2. **Reusable.** Before writing something new, look for something that
   already does it and use that. A shared piece lives in one place.
3. **Simple.** No clever logic. Use plain loops, named conditions and clear
   branches. Handle the unusual cases first and return early. If code needs
   a comment to be understood, rewrite it.
4. **Cheap to run.** It must run well on a small server and on free
   hosting. Ask the database only for what the screen needs. Long lists are
   loaded a page at a time. No paid service without the owner's OK.
5. **Tested.** Every rule that decides a score, a status, or who may see
   something has a test. A fix for a bug comes with a test that fails
   without the fix. A test sits next to the code it tests.
6. **Light on libraries.** Use what the project already has. Add a library
   only when it is truly needed: say why, and get the owner's OK first.
7. **Safe.** The server checks every request: who is asking, and whether
   their role may see or change this. Never trust what the browser sends.
   Check every input. No passwords or keys in the code. No personal data
   in logs or error messages. When a database query fails, the log may
   show the query with its placeholders, such as `$1`, and the
   database's own code and message. It leaves out the values given to
   the query, such as an email, a name or a sign-in code. The database's
   message can still name a value it refused, such as a malformed ID, so
   every input is checked before it reaches the database.
8. **Clear for the user.** Screens are designed for a laptop first and
   must work well on a phone. When something goes wrong, the message says
   what happened and what to do next.

Also:

- Type checking stays at its strictest setting. Never loosen it to make
  code pass.
- Errors are never hidden. If something fails, say so clearly.
- A comment gives a reason the code cannot show. It does not repeat the
  code.
- Every colour, size, spacing and font is named once, in one place in
  `src/ui/`. Screens use only those names, never a loose value. Tests
  fail when a style file holds one, or when screen code sets a style or a
  colour directly.

## Data and safety

The rule about real people's data is in `CLAUDE.md`. These add to it.

1. Keys and passwords never go in the code or in the repo. They are set on
   the computer or the host that runs the app. The repo holds an example
   file with their names only.
2. Sensitive records are counselling, mental health, health and discipline.
   They are shown only to the roles allowed, and only after the student's
   consent where the rules ask for it.
3. Every change to a score, a discipline record, a counselling record or a
   person's role adds a line to a log: who changed it, what it was before
   and after, and when. The data itself can be corrected. The log cannot
   be edited or deleted, so it can always be trusted. The text of a
   counselling note is never copied into a log; the log says only that
   it was written or changed.
4. Those records are never truly deleted. A removal is a mark, with who
   and when.
5. Changes to database tables: Drizzle writes the change file, and Claude
   reads it before it is used. A change file that has been merged is never
   edited; a new one is added.
6. Anything that removes a table, a column or data needs the owner's OK
   first, asked in plain words.
7. No new table or column unless the spec needs it.
8. Do not state a fact about the data without checking it. Do not guess a
   number.
9. Uploaded files are checked for type and size. Only people allowed to
   see a record can open its files.

## Roles and permissions

1. There is one list of what each role may see and do, in `src/auth/`.
   Nothing else decides access.
2. A permission is a named action, such as "approve a leave request". Code
   asks "may this person do this action?". It never asks "is this person a
   mentor?".
3. The server checks on every request. Hiding a menu or a button is only
   for tidiness and never counts as protection.
4. Some roles see only part of the data: a mentor sees only their own
   mentees, a head of a study programme only that programme, a student
   only themselves. The server applies that limit when it reads the data.
5. One person can have several roles at once, for example a student who is
   also a BAM member, or a staff member who is both mentor and assessor.
   They may do everything that any of their roles allows. Never create a
   combined role to cover a mix. On each screen or action they see the
   rows of only those roles that allow it: a role that sees every
   student on its own screens adds no rows to another role's screen.
6. If the list does not say a role may do something, the answer is no.
7. Every permission has a test with a role that may and a role that may
   not. Another test checks that every screen and every action is in the
   list.
8. The app shows the list on a screen for the head of unit, built from the
   same list, so there is no second copy to keep up to date.
9. Changing what a role may do needs a spec and the owner's OK.
10. Sample data has at least one account per role. The "sign in as"
    shortcut exists only locally and on previews. The live app refuses
    to start with it turned on.
