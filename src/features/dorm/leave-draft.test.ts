import { describe, expect, it } from "vitest";
import { leaveSendFault, readyLeaveForm } from "./leave-draft";

const MISSING = "Lampirkan gambar data dukung (JPG atau PNG).";
const WRONG_KIND = "Lampiran harus berupa gambar JPG atau PNG.";
const TOO_LARGE = "Ukuran lampiran maksimal 4 MB.";
const MEGABYTE = 1024 * 1024;

function filledForm(attachment: File | null): FormData {
  const form = new FormData();
  form.set("id", "00000000-0000-4000-8000-0000000000a1");
  form.set("kind", "outing");
  form.set("purpose", "Membeli buku kuliah");
  // A browser sends an empty file when none was picked.
  form.set("attachment", attachment ?? new File([], ""));
  return form;
}

function picture(name: string, size = 2000): File {
  return new File([new Uint8Array(size)], name, { type: "image/png" });
}

/** A shrink that notes what it was given. */
function shrinkNoting() {
  const given: Blob[] = [];
  return {
    given,
    async shrink(file: Blob): Promise<Blob | null> {
      given.push(file);
      return new Blob(["gambar kecil"], { type: "image/jpeg" });
    },
  };
}

describe("readyLeaveForm", () => {
  it("sends the picture made smaller, as a JPEG, with every other field as it was", async () => {
    const { given, shrink } = shrinkNoting();

    const ready = await readyLeaveForm(
      filledForm(picture("bukti.png")),
      shrink,
    );

    expect(ready.ok).toBe(true);
    if (!ready.ok) return;
    const sent = ready.value.get("attachment");
    expect(sent).toBeInstanceOf(File);
    expect((sent as File).name).toBe("bukti.jpg");
    expect((sent as File).size).toBe("gambar kecil".length);
    expect(ready.value.get("kind")).toBe("outing");
    expect(ready.value.get("purpose")).toBe("Membeli buku kuliah");
    expect(given).toHaveLength(1);
  });

  it("asks for a picture, and sends nothing, when none was picked", async () => {
    const { given, shrink } = shrinkNoting();

    const ready = await readyLeaveForm(filledForm(null), shrink);

    expect(ready).toEqual({ ok: false, error: MISSING });
    expect(given).toEqual([]);
  });

  it("says why before sending a file that is not JPG or PNG, or is over 4 MB", async () => {
    const { given, shrink } = shrinkNoting();

    const pdf = await readyLeaveForm(filledForm(picture("surat.pdf")), shrink);
    const large = await readyLeaveForm(
      filledForm(picture("foto.jpg", 4 * MEGABYTE + 1)),
      shrink,
    );

    expect(pdf).toEqual({ ok: false, error: WRONG_KIND });
    expect(large).toEqual({ ok: false, error: TOO_LARGE });
    expect(given).toEqual([]);
  });

  it("refuses a picture the browser cannot read as one", async () => {
    const unreadable = async () => null;
    const failing = async (): Promise<Blob | null> => {
      throw new Error("canvas failed");
    };

    const form = filledForm(picture("foto.jpg"));

    expect(await readyLeaveForm(form, unreadable)).toEqual({
      ok: false,
      error: WRONG_KIND,
    });
    expect(await readyLeaveForm(form, failing)).toEqual({
      ok: false,
      error: WRONG_KIND,
    });
  });
});

describe("leaveSendFault", () => {
  it("says the picture is too large when the send was refused for its size", () => {
    const form = filledForm(picture("foto.jpg"));
    const refused = new Error("Body exceeded 4.2mb limit");

    expect(leaveSendFault(refused, form)).toBe(TOO_LARGE);
  });

  it("says nothing of any other failure, which the form tells as it does any", () => {
    const form = filledForm(picture("foto.jpg"));

    expect(leaveSendFault(new TypeError("fetch failed"), form)).toBeNull();
  });
});
