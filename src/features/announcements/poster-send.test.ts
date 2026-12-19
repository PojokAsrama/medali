import { describe, expect, it, vi } from "vitest";
import { NO_TITLE, parsePoster } from "./poster-input";
import { POSTER_ADDED, SEND_FAILED } from "./poster-messages";
import { NO_PICTURE } from "./poster-picture";
import { type PosterDraft, type SendEdges, sendPoster } from "./poster-send";

const DRAFT: PosterDraft = {
  id: "kunci",
  version: "",
  fields: {
    title: "Poster Uji",
    category: "general",
    description: "",
    startsOn: "2026-12-07",
    endsOn: "2026-12-13",
    audience: "some",
    cohortYears: ["2024", "2025"],
    studyProgramIds: [],
  },
  picture: new Blob(["gambar"], { type: "image/jpeg" }),
};

function edges(send: SendEdges["send"]): SendEdges {
  return { check: parsePoster, send, rethrow: () => {} };
}

describe("sendPoster", () => {
  it("sends every field with the picture, and says what the server answered", async () => {
    const send = vi.fn<SendEdges["send"]>(async () => ({
      ok: true,
      value: POSTER_ADDED,
    }));

    const state = await sendPoster(DRAFT, edges(send));

    expect(state).toEqual({ error: null, done: POSTER_ADDED });
    const form = send.mock.calls[0]?.[0];
    expect(form?.get("title")).toBe("Poster Uji");
    expect(form?.get("endsOn")).toBe("2026-12-13");
    expect(form?.getAll("cohortYears")).toEqual(["2024", "2025"]);
    expect(form?.getAll("studyProgramIds")).toEqual([]);
    expect(form?.get("picture")).toBeInstanceOf(File);
  });

  it.each([
    [NO_TITLE, { fields: { ...DRAFT.fields, title: "" } }],
    [NO_PICTURE, { picture: null }],
  ])("sends nothing and says '%s'", async (error, wrong) => {
    const send = vi.fn<SendEdges["send"]>();

    const state = await sendPoster({ ...DRAFT, ...wrong }, edges(send));

    expect(state).toEqual({ error, done: null });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends a change without a new picture", async () => {
    const send = vi.fn<SendEdges["send"]>(async () => ({
      ok: true,
      value: "ya",
    }));

    await sendPoster({ ...DRAFT, version: "v", picture: null }, edges(send));

    expect(send.mock.calls[0]?.[0].has("picture")).toBe(false);
  });

  it("says the poster did not arrive when the server cannot be reached", async () => {
    const state = await sendPoster(
      DRAFT,
      edges(async () => {
        throw new TypeError("fetch failed");
      }),
    );

    expect(state).toEqual({ error: SEND_FAILED, done: null });
  });
});
