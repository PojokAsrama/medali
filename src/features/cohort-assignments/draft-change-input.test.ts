import { describe, expect, it } from "vitest";
import {
  parseDraftKey,
  parseGroupKey,
  parseMentorChoice,
  parseMove,
  parseNewGroup,
  parseRename,
} from "./draft-change-input";
import { NO_RUNNING_PERIOD } from "./refusals";

const PERIOD = "33333333-3333-4333-8333-333333333333";
const KEY = { stage: "2", version: "3", round: "1", periodId: PERIOD };
const GROUP = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

describe("parseDraftKey", () => {
  it("reads the Tahapan and the version the draft was shown with, in the running period", () => {
    expect(parseDraftKey(KEY)).toEqual({
      ok: true,
      value: { stage: 2, periodId: PERIOD, version: 3, round: 1 },
    });
  });

  it("refuses a change while no academic period runs", () => {
    expect(parseDraftKey({ ...KEY, periodId: "" })).toEqual(NO_RUNNING_PERIOD);
  });

  it.each([
    { ...KEY, stage: "2026" },
    { ...KEY, stage: "5" },
    { ...KEY, version: "" },
    { ...KEY, version: "1 or 1=1" },
  ])("refuses what the tab would not send: %o", (sent) => {
    expect(parseDraftKey(sent).ok).toBe(false);
  });
});

describe("parseMentorChoice", () => {
  it("reads the group and the mentor chosen for it", () => {
    const parsed = parseMentorChoice({
      ...KEY,
      groupId: GROUP,
      mentorId: OTHER,
    });

    expect(parsed).toEqual({
      ok: true,
      value: {
        stage: 2,
        periodId: PERIOD,
        version: 3,
        round: 1,
        groupId: GROUP,
        mentorId: OTHER,
      },
    });
  });

  it("reads an empty choice as leaving the group without a mentor", () => {
    const parsed = parseMentorChoice({ ...KEY, groupId: GROUP, mentorId: "" });

    expect(parsed).toMatchObject({ ok: true, value: { mentorId: null } });
  });

  it.each([
    { ...KEY, groupId: "", mentorId: OTHER },
    { ...KEY, groupId: GROUP, mentorId: "siapa saja" },
    { ...KEY, version: "", groupId: GROUP, mentorId: OTHER },
  ])("refuses what the tab would not send: %o", (sent) => {
    expect(parseMentorChoice(sent).ok).toBe(false);
  });
});

describe("parseMove", () => {
  it("reads the student and the group to move to", () => {
    const parsed = parseMove({ ...KEY, studentId: OTHER, toGroupId: GROUP });

    expect(parsed).toEqual({
      ok: true,
      value: {
        stage: 2,
        periodId: PERIOD,
        version: 3,
        round: 1,
        studentId: OTHER,
        toGroupId: GROUP,
      },
    });
  });

  it.each([
    { ...KEY, studentId: "", toGroupId: GROUP },
    { ...KEY, studentId: OTHER, toGroupId: "" },
    { ...KEY, stage: "", studentId: OTHER, toGroupId: GROUP },
  ])("refuses what the tab would not send: %o", (sent) => {
    expect(parseMove(sent).ok).toBe(false);
  });
});

describe("parseNewGroup", () => {
  const NEW = {
    ...KEY,
    studyProgramId: "12",
    entryPath: "transfer",
  };

  it("reads the program studi, the jalur and the name as it was typed", () => {
    expect(parseNewGroup({ ...NEW, name: " Kelompok Elang " })).toEqual({
      ok: true,
      value: {
        stage: 2,
        periodId: PERIOD,
        version: 3,
        round: 1,
        studyProgramId: 12,
        entryPath: "transfer",
        name: " Kelompok Elang ",
      },
    });
  });

  it.each([
    { ...NEW, studyProgramId: "", name: "A" },
    { ...NEW, studyProgramId: "1.5", name: "A" },
    { ...NEW, entryPath: "other", name: "A" },
  ])("refuses what the tab would not send: %o", (sent) => {
    expect(parseNewGroup(sent).ok).toBe(false);
  });
});

describe("parseRename", () => {
  it("reads the group and the name as it was typed", () => {
    expect(parseRename({ ...KEY, groupId: GROUP, name: " Elang " })).toEqual({
      ok: true,
      value: {
        stage: 2,
        periodId: PERIOD,
        version: 3,
        round: 1,
        groupId: GROUP,
        name: " Elang ",
      },
    });
  });

  it("refuses a group the tab would not send", () => {
    expect(parseRename({ ...KEY, groupId: "1", name: "Elang" }).ok).toBe(false);
  });
});

describe("parseGroupKey", () => {
  it("reads the group", () => {
    expect(parseGroupKey({ ...KEY, groupId: GROUP })).toEqual({
      ok: true,
      value: {
        stage: 2,
        periodId: PERIOD,
        version: 3,
        round: 1,
        groupId: GROUP,
      },
    });
  });

  it("refuses a group the tab would not send", () => {
    expect(parseGroupKey({ ...KEY, groupId: "" }).ok).toBe(false);
  });
});
