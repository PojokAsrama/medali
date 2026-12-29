import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CareStay } from "./care-history";
import { CARE_HISTORY_START } from "./care-history-address";
import {
  CareHistoryPanel,
  NO_STAY,
  STILL_CARED_FOR,
} from "./care-history-panel";
import type { CareRoom } from "./care-room-ids";
import { CareRoomPanel } from "./care-room-panel";
import { CareRoomsNow, NO_ROOM_YET } from "./care-rooms-now";
import { DormHealthStatusChoice } from "./dorm-health-status-cell";

vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  unstable_rethrow: vi.fn(),
}));
vi.mock("./care-room-actions", () => ({
  addCareRoomAction: vi.fn(),
  removeCareRoomAction: vi.fn(),
}));
vi.mock("./dorm-health-actions", () => ({
  changeDormHealthStatusAction: vi.fn(),
}));

const ROOM: CareRoom = {
  id: "00000000-0000-4000-8000-000000000971",
  name: "Ruang Uji 1",
  kind: "accessible",
};

const STAY: CareStay = {
  id: "00000000-0000-4000-8000-000000000972",
  name: "Ani Contoh",
  nim: "9987750261",
  status: "dorm_isolation",
  room: ROOM,
  startedAt: new Date("2026-10-10T02:00:00Z"),
  endedAt: null,
  note: null,
};

describe("Sedang ditempati on screen", () => {
  it("says who is in a room, that it is taken by someone unnamed, or Kosong", () => {
    const occupant = {
      studentId: STAY.id,
      name: "Ani Contoh",
      nim: "9987750261",
      since: STAY.startedAt,
    };
    const html = renderToStaticMarkup(
      <CareRoomsNow
        rooms={[
          { room: ROOM, occupants: [occupant], hasOthers: true },
          { room: { ...ROOM, id: "b" }, occupants: [], hasOthers: true },
          { room: { ...ROOM, id: "c" }, occupants: [], hasOthers: false },
          { room: null, occupants: [occupant], hasOthers: false },
        ]}
      />,
    );
    expect(html).toContain("Ruang Uji 1 (Difabel)");
    expect(html).toContain("9987750261 · sejak 10 Okt 2026");
    expect(html).toContain("<li>Terisi penghuni lain</li>");
    expect(html).toContain("<li>Terisi</li>");
    expect(html).toContain("Kosong");
    expect(html).toContain(NO_ROOM_YET);
  });
});

describe("Riwayat perawatan on screen", () => {
  it("shows the place with its room, and a stay that lasts as Masih dirawat", () => {
    const html = renderToStaticMarkup(
      <CareHistoryPanel
        history={{ rows: [STAY], matching: 1, page: 1 }}
        params={CARE_HISTORY_START}
      />,
    );
    expect(html).toContain("Isolasi Asrama, Ruang Uji 1 (Difabel)");
    expect(html).toContain(STILL_CARED_FOR);
    expect(html).toContain("Belum ada catatan");
  });

  it("sends the choices of the list above along with its own", () => {
    const html = renderToStaticMarkup(
      <CareHistoryPanel
        history={{ rows: [], matching: 0, page: 1 }}
        params={CARE_HISTORY_START}
        keep={[["status", "sembuh"]]}
      />,
    );
    expect(html).toContain(
      '<input type="hidden" name="status" value="sembuh"/>',
    );
  });

  it("says so when nothing matches", () => {
    const html = renderToStaticMarkup(
      <CareHistoryPanel
        history={{ rows: [], matching: 0, page: 1 }}
        params={CARE_HISTORY_START}
      />,
    );
    expect(html).toContain(NO_STAY);
  });
});

describe("the choice of Status with rooms", () => {
  function choice(rooms: CareRoom[], room: CareRoom | null) {
    return renderToStaticMarkup(
      <DormHealthStatusChoice
        studentId={STAY.id}
        name="Ani Contoh"
        status="dorm_isolation"
        room={room}
        rooms={rooms}
      />,
    );
  }

  it("offers Isolasi Asrama once for each room, the resident's own chosen", () => {
    const html = choice(
      [ROOM, { ...ROOM, id: "b", name: "Ruang Uji 2" }],
      ROOM,
    );
    expect(html).toContain(
      `<option value="dorm_isolation:${ROOM.id}" selected="">Isolasi Asrama, Ruang Uji 1 (Difabel)</option>`,
    );
    expect(html).toContain("Isolasi Asrama, Ruang Uji 2 (Difabel)");
    expect(html).not.toContain(">Isolasi Asrama</option>");
  });

  it("shows Isolasi Asrama with no room yet, which cannot be chosen back", () => {
    expect(choice([ROOM], null)).toMatch(
      /<option value="dorm_isolation" disabled="" selected="">Isolasi Asrama<\/option>/,
    );
  });

  it("offers Isolasi Asrama alone while there are no rooms", () => {
    expect(choice([], null)).toContain(
      '<option value="dorm_isolation" selected="">Isolasi Asrama</option>',
    );
  });
});

describe("Ruang perawatan on screen", () => {
  it("lists each room with Hapus, and the form that adds one", () => {
    const html = renderToStaticMarkup(<CareRoomPanel rooms={[ROOM]} />);
    expect(html).toContain("Ruang Uji 1");
    expect(html).toContain("Hapus");
    expect(html).toContain("Tambah ruang");
  });
});
