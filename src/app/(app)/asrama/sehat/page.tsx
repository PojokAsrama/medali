import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { readCareHistory } from "@/features/dorm/care-history";
import {
  careHistoryParts,
  readCareHistoryParams,
} from "@/features/dorm/care-history-address";
import { CareHistoryPanel } from "@/features/dorm/care-history-panel";
import { readRoomsNow } from "@/features/dorm/care-occupants";
import { CareRoomPanel } from "@/features/dorm/care-room-panel";
import { CareRoomsNow } from "@/features/dorm/care-rooms-now";
import {
  readDormHealthList,
  readDormHealthNumbers,
} from "@/features/dorm/dorm-health";
import {
  dormHealthParts,
  readDormHealthParams,
} from "@/features/dorm/dorm-health-address";
import { DormHealthNoteForm } from "@/features/dorm/dorm-health-note-panel";
import { DormHealthScreen } from "@/features/dorm/dorm-health-screen";
import { mayWriteDormNotes } from "@/features/dorm/dorm-health-subject";
import {
  LIST_READER_NOTE,
  NUMBERS_ONLY_NOTE,
} from "@/features/dorm/dorm-health-words";
import { maySetMarks } from "@/features/dorm/mental-health-marks";
import { readFitnessLimits } from "@/health-notes/fitness-limits";

/**
 * The tab Kesehatan. An account that may read the list sees the numbers
 * and "Mahasiswa asrama yang sakit" of the Aktif residents that right
 * lets it see, Pengasuh their own mentees only. Kepala Unit and BAM -
 * Kesehatan write residents' notes. An account that may only count,
 * Direktur and Ketua Program Studi, gets the numbers held back and
 * nothing more: what the address asks of the list is never read for it.
 * A person whose roles include one that reads the list sees that list's
 * numbers, not the numbers-only ones.
 */
export default async function DormHealthPage(
  props: PageProps<"/asrama/sehat">,
) {
  const opened = await openPage("asrama", "sehat");
  const { account } = opened;
  const readsList = may(account.roles, "view_dorm_health_notes");
  const counts = may(account.roles, "view_dorm_health_numbers");
  if (!readsList && !counts) forbidden();
  const tabs = { pagePath: "asrama", tabs: opened.tabs, open: "sehat" };
  const asked = await props.searchParams;
  const params = readDormHealthParams(asked);
  const careParams = readCareHistoryParams(asked);
  const db = database();
  const { limits } = await readFitnessLimits(db);
  const today = campusDay();
  if (!readsList) {
    return (
      <DormHealthScreen
        tabs={tabs}
        found={null}
        counts={await readDormHealthNumbers(db, account, limits, today)}
        params={params}
        form={null}
        readOnlyNote={NUMBERS_ONLY_NOTE}
      />
    );
  }
  const [found, roomsNow, history] = await Promise.all([
    readDormHealthList(db, account, params, limits, today),
    readRoomsNow(db, account, today),
    readCareHistory(db, account, careParams, today),
  ]);
  const form = mayWriteDormNotes(account.roles) ? (
    <DormHealthNoteForm
      today={today}
      newKey={crypto.randomUUID()}
      marks={maySetMarks(account.roles)}
    />
  ) : null;
  return (
    <DormHealthScreen
      tabs={tabs}
      found={found}
      params={params}
      keep={careHistoryParts(careParams)}
      form={form}
      readOnlyNote={LIST_READER_NOTE}
    >
      {roomsNow && <CareRoomsNow rooms={roomsNow} />}
      {history && (
        <CareHistoryPanel
          history={history}
          params={careParams}
          keep={dormHealthParts(params)}
        />
      )}
      {found && may(account.roles, "manage_dorm_care_rooms") && (
        <CareRoomPanel rooms={found.rooms} />
      )}
    </DormHealthScreen>
  );
}
