import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { checkOfGroups, READY_WORDS } from "./draft-check";
import { DraftGroupsPanel } from "./draft-groups-panel";
import { groupPlaces } from "./group-places";
import type { PoolMentor } from "./mentor-options";
import { MentorStepPanel } from "./mentor-step-panel";
import { OneSaveAtATime } from "./one-save";
import type { DraftGroup, DraftMember } from "./stored-assignment";

const FIRST = "11111111-1111-4111-8111-111111111111";
const SECOND = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";

function members(
  count: number,
  tag: string,
  studyProgramId = 1,
): DraftMember[] {
  return Array.from({ length: count }, (_, place) => ({
    id: `${tag}-${place}`,
    nim: `99${tag}${place}`,
    name: `Anggota Uji ${tag} ${place}`,
    sex: place % 2 === 0 ? "female" : "male",
    province: "Bali",
    className: "1-01",
    studyProgramId,
    entryPath: "regular",
    cohortYear: 2026,
    placedIn: null,
  }));
}

function group(id: string, more: Partial<DraftGroup>): DraftGroup {
  return {
    id,
    studyProgramId: 1,
    programName: "D3 Pajak",
    programCode: "D3PJK",
    name: null,
    stage: 1,
    entryPath: "regular",
    number: 1,
    mentor: null,
    mentorSince: null,
    members: members(26, id.slice(0, 2)),
    ...more,
  };
}

const YUNI = { id: "yuni", name: "Yuni Contoh", title: "M.Si." };

const GROUPS = [
  group(FIRST, { mentor: YUNI }),
  group(SECOND, { number: 2 }),
  group(OTHER, {
    studyProgramId: 2,
    programName: "D3 Akuntansi",
    programCode: "D3AKT",
    name: null,
    members: members(17, "33", 2),
  }),
];

const POOL: PoolMentor[] = [
  {
    ...YUNI,
    unit: "Jurusan Pajak",
    hasMentorRole: true,
    leftAsInactive: false,
    isPromised: false,
    heldStages: [],
  },
];

/** Every member waits in their group's program studi, and one more in none. */
const WAITING = [
  ...GROUPS.flatMap((g) =>
    g.members.map(({ id }) => ({
      id,
      studyProgramId: g.studyProgramId,
      entryPath: g.entryPath,
    })),
  ),
  {
    id: "late",
    studyProgramId: 1,
    entryPath: "regular" as const,
  },
];

function step(openGroupId: string | null): string {
  return renderToStaticMarkup(
    <OneSaveAtATime>
      <MentorStepPanel
        assignment={{ stage: 1, round: 0, version: 4, groups: GROUPS }}
        check={checkOfGroups(GROUPS, WAITING)}
        pool={POOL}
        places={groupPlaces(1, GROUPS, [])}
        outside={[]}
        openGroupId={openGroupId}
      />
    </OneSaveAtATime>,
  );
}

describe("MentorStepPanel", () => {
  it("shows each group with its size, a mentor choice and Anggota, and names no member", () => {
    const panel = step(null);

    expect(panel).toContain("3. Pengasuh setiap kelompok");
    expect(panel).toContain("3 kelompok · 1 sudah punya pengasuh");
    expect(panel).toContain("KP T1-D3PJK-02");
    expect(panel).toContain("13 putra, 13 putri");
    expect(panel).toContain("Tambah kelompok");
    expect(panel).toContain('aria-label="Ubah nama KP T1-D3PJK-02"');
    expect(panel).toContain('disabled="" aria-label="Hapus KP T1-D3PJK-02"');
    expect(panel).toContain("Pindahkan dulu anggotanya.");
    expect(panel).toContain(
      "Yuni Contoh, M.Si. · Jurusan Pajak · 1 kelompok ✓",
    );
    expect(panel).toContain("Isi otomatis yang kosong");
    expect(panel).toContain(`kelompok=${SECOND}`);
    expect(panel).not.toContain("Anggota Uji");
  });

  it("says nothing of the size of a group, and says what holds the penetapan back", () => {
    const panel = step(null);

    expect(panel).not.toContain("di luar ukuran");
    expect(panel).toContain("2 kelompok belum punya pengasuh.");
    expect(panel).toContain(
      "1 mahasiswa tahapan ini belum masuk kelompok mana pun pada draf.",
    );
  });

  it("lists the members of the open group, each with every other group of the draft to move to", () => {
    const panel = step(FIRST);

    expect(panel).toContain("Anggota Uji 11 0");
    expect(panel).toContain("99110 · putri · Bali · 1-01");
    expect(panel).not.toContain("<b>Anggota Uji 22");
    expect(panel).toContain("Pindahkan ke…");
    expect(panel).toContain(
      `<option value="${SECOND}">KP T1-D3PJK-02 · belum ada pengasuh</option>`,
    );
    expect(panel).toContain(
      `<option value="${OTHER}">KP T1-D3AKT-01 · belum ada pengasuh</option>`,
    );
    expect(panel).not.toContain(`<option value="${FIRST}">`);
    expect(panel).toContain("Tutup");
  });

  it("names the mentor of a group to move to", () => {
    expect(step(SECOND)).toContain(
      `<option value="${FIRST}">KP T1-D3PJK-01 · Yuni Contoh, M.Si.</option>`,
    );
  });

  it("offers the members of every other group, of any program studi, to add to the open group", () => {
    const panel = step(FIRST);

    expect(panel).toContain('aria-label="Tambah anggota KP T1-D3PJK-01"');
    expect(panel).toContain('<optgroup label="KP T1-D3PJK-02">');
    expect(panel).toContain(
      '<option value="22-0">Anggota Uji 22 0 · 99220</option>',
    );
    expect(panel).toContain('<optgroup label="KP T1-D3AKT-01">');
    expect(panel).not.toContain('<optgroup label="KP T1-D3PJK-01">');
  });

  it("says Campuran for the program studi of a group holding a member of another", () => {
    const mixed = group(FIRST, {
      members: [...members(25, "11"), ...members(1, "44", 2)],
    });
    const panel = renderToStaticMarkup(
      <OneSaveAtATime>
        <MentorStepPanel
          assignment={{ stage: 1, round: 0, version: 4, groups: [mixed] }}
          check={checkOfGroups([mixed], [])}
          pool={POOL}
          places={[]}
          outside={[]}
          openGroupId={null}
        />
      </OneSaveAtATime>,
    );

    expect(panel).toContain('<td data-title="Program studi">Campuran</td>');
  });

  it("offers no move in a draft with one group", () => {
    const only = [group(FIRST, { mentor: YUNI })];
    const panel = renderToStaticMarkup(
      <OneSaveAtATime>
        <MentorStepPanel
          assignment={{ stage: 1, round: 0, version: 4, groups: only }}
          check={checkOfGroups(only, [])}
          pool={POOL}
          places={[]}
          outside={[]}
          openGroupId={FIRST}
        />
      </OneSaveAtATime>,
    );

    expect(panel).toContain("Anggota Uji 11 0");
    expect(panel).not.toContain("Pindahkan ke…");
  });

  it("does not call a complete draft ready while it names a mentor who can no longer be chosen", () => {
    const zaki = { id: "zaki", name: "Zaki Contoh", title: null };
    const groups = [
      group(FIRST, { mentor: YUNI }),
      group(SECOND, { number: 2, mentor: zaki }),
    ];
    const waiting = WAITING.filter((student) =>
      groups.some((g) => g.members.some((member) => member.id === student.id)),
    );
    const check = checkOfGroups(groups, waiting);
    const panel = renderToStaticMarkup(
      <OneSaveAtATime>
        <MentorStepPanel
          assignment={{ stage: 1, round: 0, version: 4, groups }}
          check={check}
          pool={POOL}
          places={[]}
          outside={[]}
          openGroupId={null}
        />
      </OneSaveAtATime>,
    );

    expect(check.isComplete).toBe(true);
    expect(panel).toContain("Zaki Contoh (tidak bisa dipilih lagi)");
    expect(panel).toContain(
      "1 pengasuh pada draf tidak bisa dipilih lagi untuk tahapan ini.",
    );
    expect(panel).not.toContain(READY_WORDS);
  });
});

const SAVED = {
  stage: 2,
  round: 0,
  groups: GROUPS,
  decreeNumber: "KEP-12/UJI/2026",
  effectiveOn: "2026-09-01",
  savedBy: "Kepala Uji",
  reason: null,
};

describe("DraftGroupsPanel", () => {
  it("shows the groups and their mentors to read only: no member, no choice, no Anggota", () => {
    const panel = renderToStaticMarkup(
      <DraftGroupsPanel assignment={{ ...SAVED, status: "draft" }} />,
    );

    expect(panel).toContain("Draf penetapan");
    expect(panel).not.toContain("KEP-12/UJI/2026");
    expect(panel).not.toContain("sejak");

    expect(panel).toContain("KP T1-D3PJK-01");
    expect(panel).toContain("Yuni Contoh, M.Si.");
    expect(panel).toContain("13 putra, 13 putri");
    expect(panel).not.toContain("Anggota Uji");
    expect(panel).not.toContain("<select");
    expect(panel).not.toContain("<button");
    expect(panel).not.toContain("<a ");
  });

  it("says a fixed Tahapan is fixed, with its decree, who fixed it and since when each mentor holds the group", () => {
    const [first, ...others] = GROUPS;
    if (!first) throw new Error("No group to show.");
    const groups = [{ ...first, mentorSince: "2026-10-05" }, ...others];
    const panel = renderToStaticMarkup(
      <DraftGroupsPanel assignment={{ ...SAVED, groups, status: "fixed" }} />,
    );

    expect(panel).toContain("Tahap Penumbuhan sudah ditetapkan");
    expect(panel).toContain(
      "KEP-12/UJI/2026 · berlaku 1 Sep 2026 · ditetapkan Kepala Uji",
    );
    expect(panel).toContain("sejak 5 Okt 2026");
    expect(panel).not.toContain("sejak 1 Sep 2026");
    expect(panel).not.toContain("Anggota Uji");
    expect(panel).not.toContain("<button");
    expect(panel).not.toContain("<a ");
  });

  it("gives an account that may read member names Anggota on each group, and names no member while none is open", () => {
    const panel = renderToStaticMarkup(
      <DraftGroupsPanel
        assignment={{ ...SAVED, status: "fixed" }}
        openGroupId={null}
      />,
    );

    expect(panel).toContain(`kelompok=${FIRST}`);
    expect(panel).toContain(`kelompok=${SECOND}`);
    expect(panel).toContain(">Anggota</a>");
    expect(panel).not.toContain("Anggota Uji");
  });

  it("lists the members of the open group to read only, with nowhere to move them", () => {
    const panel = renderToStaticMarkup(
      <DraftGroupsPanel
        assignment={{ ...SAVED, status: "fixed" }}
        openGroupId={FIRST}
      />,
    );

    expect(panel).toContain("Anggota Uji 11 0");
    expect(panel).toContain("99110 · putri · Bali · 1-01");
    expect(panel).not.toContain("Anggota Uji 22 0");
    expect(panel).toContain(">Tutup</a>");
    expect(panel).not.toContain("Pindahkan ke…");
    expect(panel).not.toContain("<select");
    expect(panel).not.toContain("<button");
  });
});
