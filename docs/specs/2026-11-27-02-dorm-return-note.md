# Pengelola note when a return is recorded

Group: Asrama

## What we want

When Pengelola Asrama closes a leave as returned, they add a note: a choice from a list, or their own words. The note is shown on the leave card to staff, so everyone sees how the leave ended.

## Who it is for

- Add the note: Pengelola Asrama and BAM - BPHK, the roles that can close a leave as returned today.
- See the note: all staff roles that read leave requests.

## What should happen

- When Pengelola Asrama or BAM - BPHK uses "Catat sudah kembali", then a "Catatan" list shows the choices "Kembali tepat waktu", "Terlambat kembali", "Tidak jadi keluar" and "Lainnya". One must be chosen before the leave can be saved as returned; without a choice it says "Pilih catatan."
- When Pengelola Asrama validates a return report the resident sent with a photo, then the same "Catatan" list is shown and one choice is needed before the leave becomes Selesai.
- When "Lainnya" is chosen, then a text box appears that must be filled, at most 200 characters. When it is empty or too long, it says so and nothing is saved.
- When the leave is saved as returned, then it becomes Selesai and its card shows "Catatan: …" with the choice, or the typed words for "Lainnya".
- When "Tidak jadi keluar" is chosen, then the leave becomes Selesai in the same way, and the card shows that note.
- When the return time passed and the note says "Kembali tepat waktu", then it is saved as chosen. The screen does not choose for staff, and no rule overrules their pick.
- When a leave was closed before this change, then its card shows no note and no "Catatan" line.
- When any other role than those above tries to send a note, or a leave that is not out gets one, then the server refuses it. Confirmed by a check.
- When a double press is sent, then one note is saved. Confirmed by a check.
- When the resident opens "Riwayat izin saya", then the note is not shown.
- On a phone the list and the text box fit the screen with no sideways scroll.

## Not included

- Notes on rejecting, cancelling or approving a leave; those keep their own notes.
- Showing the note to the resident.
- Changing a note after the leave is Selesai.
- Photos for ITMK; that is its own spec.
- Any change to the sample data's other fields.

## Open questions

None.

## Steps

- [x] 1. The note is kept with the leave, with its checks (choice, text length, who may add it).
- [ ] 2. "Catat sudah kembali" asks for the note before saving.
- [ ] 3. Validating a resident's return report asks for the note before the leave becomes Selesai.
- [ ] 4. Staff see "Catatan" on the leave card, and the sample data shows a few.
