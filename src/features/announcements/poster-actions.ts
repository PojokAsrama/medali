"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import type { SentFile } from "@/files/file-check";
import { fileStorage } from "@/files/file-storage";
import type { Parsed } from "@/parsed";
import { text } from "@/ui/form-data";
import { addPoster } from "./add-poster";
import { ANNOUNCEMENTS_ADDRESS } from "./poster-address";
import type { PosterFields } from "./poster-input";
import { PICTURE_FILE_NAME } from "./poster-picture";

/**
 * The signed-in account when it may manage posters. Any other is refused
 * before anything of what it sent is read.
 */
async function manager(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_announcements")) forbidden();
  return account;
}

function sentFields(form: FormData): PosterFields {
  return {
    title: text(form, "title"),
    category: text(form, "category"),
    description: text(form, "description"),
    startsOn: text(form, "startsOn"),
    endsOn: text(form, "endsOn"),
  };
}

/** The sent picture, or null for none. Its own name is not asked. */
async function sentPicture(form: FormData): Promise<SentFile | null> {
  const picture = form.get("picture");
  if (!(picture instanceof File)) return null;
  const bytes = new Uint8Array(await picture.arrayBuffer());
  return { name: PICTURE_FILE_NAME, bytes };
}

/** "Simpan poster" on the form of a new poster. */
export async function addPosterAction(form: FormData): Promise<Parsed<string>> {
  const actor = await manager();
  const added = await addPoster(
    database(),
    fileStorage(),
    actor,
    text(form, "id"),
    sentFields(form),
    await sentPicture(form),
    new Date(),
  );
  if (added.ok) revalidatePath(ANNOUNCEMENTS_ADDRESS);
  return added;
}
