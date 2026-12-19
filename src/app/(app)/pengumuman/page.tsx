import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { readAudienceChoices } from "@/features/announcements/audience-choices";
import { NewPosterPanel } from "@/features/announcements/new-poster-panel";
import { readPosterPageParam } from "@/features/announcements/poster-address";
import { POSTERS_PER_DAY_MAX } from "@/features/announcements/poster-ids";
import { PosterList } from "@/features/announcements/poster-list";
import { readPosterPage } from "@/features/announcements/read-posters";
import { PageHead } from "@/ui/page-head";

/** Pengumuman: the posters students see on Profil saya, and the form to add one. */
export default async function AnnouncementsPage(
  props: PageProps<"/pengumuman">,
) {
  const { account } = await openPage("pengumuman");
  const page = readPosterPageParam(await props.searchParams);
  const list = await readPosterPage(database(), account, page);
  if (list === null) forbidden();
  const choices = await readAudienceChoices(database());
  const today = campusDay();
  return (
    <>
      <PageHead title="Pengumuman">
        Poster tampil di bagian atas Profil saya mahasiswa yang menjadi
        sasarannya selama masa tayangnya, paling banyak {POSTERS_PER_DAY_MAX}{" "}
        poster per hari.
      </PageHead>
      <NewPosterPanel
        newPosterId={crypto.randomUUID()}
        today={today}
        choices={choices}
      />
      <PosterList list={list} today={today} choices={choices} />
    </>
  );
}
