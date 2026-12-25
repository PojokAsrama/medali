# Warna Profil BAM dan gedung 3D di menu Asrama

Depends on: nothing
Group: Asrama

## What we want

The menu Asrama takes the colours of the BAM profile web. Dashboard
asrama shows the same 3D model of the dorm building as the BAM profile
web and the Sisfo dashboard, and a small turning building stands at the
top right of every tab of Asrama.

## Who it is for

- Every role that opens the menu Asrama. No role sees or does more or
  less than today.

## What should happen

- When any tab of Asrama opens, then the page and the side menu take the
  colours of the BAM profile web: dark blue, blue, light blue and a
  blue-white background. The gold of MEDALI is not used there.
- When another menu opens, then the colours of MEDALI are back.
- The colours of a status and of the zones of violation points stay, as
  they carry a meaning. The letters stay those of MEDALI.
- In dark mode, Asrama takes the dark blues of the Sisfo dashboard.
- When Dashboard asrama opens, then the 3D building stands above the
  numbers, turning slowly. It can be turned by dragging and made larger
  by scrolling, with "Tampak luar", "Lihat dalam", the floors 1 to 8,
  "Masuk kamar" and the full screen, as on the BAM profile web.
- When any tab of Asrama opens, then a small building turns at the top
  right. When it is pressed, then the large 3D building opens in a box.
- The page shows first and the 3D follows. On a device that cannot show
  3D, a picture of the building stands in its place, with a line that
  says so.
- When the device asks for less movement, then nothing turns by itself.
- The model holds the shape of the building and its rooms only: no
  resident and no record. The people in it are figures without a name.

## Not included

- Any menu besides Asrama.
- Residents, rooms in use, or any other record inside the 3D building.

## Open questions

None. The owner agreed to add the library Three.js, in the version the
BAM profile web uses, loaded only where the 3D building shows.

## Steps

- [x] 1. The colours of the BAM profile web on Asrama, light and dark.
- [ ] 2. The 3D building on Dashboard asrama, with its buttons.
- [ ] 3. The small turning building on every tab, opening the large one.
- [ ] 4. The phone, less movement, and a device without 3D.
