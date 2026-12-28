# Asset damage reports

## What we want

Residents report a damaged dorm asset with a photo. The asset staff of that
floor repair it and close the report with a second photo. This brings the
damage report of the BAM web into Medali.

## Who it is for

Mahasiswa living in a dorm, BAM - Aset & Logistik (new), BAM - Kabid Sisfo,
Pengelola Asrama, Kepala Unit.

## What should happen

1. When Kepala Unit gives a student the role BAM - Aset & Logistik, then that
   student sees the tab "Kerusakan aset" in Asrama, with the reports of their
   own dorm.
2. When a resident reports, then they pick a floor, a place (a room, in front
   of a room, a named shared area, or an outside area), the asset, the level
   (ringan, sedang, berat), an optional note, and take a photo with the
   camera. The report shows as "Rusak", with their name and the server's time
   on the photo.
3. When the place is on a floor, then the asset staff whose own room is on
   that floor of that dorm are shown as responsible. With none, all asset
   staff of that dorm are.
4. When the place is outside, then the reporter must pick one asset staff
   member of their dorm to receive it.
5. When the same asset at the same place is still open, then a second report
   is refused and the person is told where the open one is.
6. When asset staff of that dorm take a repair photo, then the report becomes
   "Selesai", with both photos, both names and both times.
7. When asset staff open the tab, then the reports they are responsible for
   come first.
8. When a report was a mistake, then its reporter or Kabid Sisfo can cancel it
   while it is open, and it leaves the list.
9. When Pengelola Asrama or Kepala Unit opens the tab, then they see the
   reports of all dorms and change nothing.
10. When a resident opens the tab, then they see the reports of their own
    dorm.

11. When a student holds BAM - Aset & Logistik, then that role adds only the
    tab Kerusakan aset: it gives no Dashboard asrama and no counting or
    announcing of activity attendance. What the student may do as a resident
    stays.

## Not included

A map or 3D picker, notifications, a recap or download, moving old reports
from the BAM web, a separate role for Kepala Subbidang Aset.

## Open questions

None. The owner settled: every dorm resident may report; any asset staff of
the same dorm may close a report; Pengelola Asrama and Kepala Unit only view.

## Steps

- [x] 1. The new role and the tab.
- [x] 2. A report with place, asset, level and photo; a second report of the
  same is refused.
- [x] 3. The responsible staff and the receiver of an outside report.
- [x] 4. The list and the detail of reports.
- [x] 5. The repair photo and cancelling.
- [x] 6. Sample data.
