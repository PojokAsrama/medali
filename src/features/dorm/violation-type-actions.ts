"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { text } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import {
  addViolationType,
  changeViolationType,
  switchViolationType,
} from "./save-violation-type";
import { setViolationType } from "./set-violation-type";
import { VIOLATIONS_ADDRESS } from "./violation-address";
import type { SentViolationType } from "./violation-type-input";

/**
 * The signed-in account when it may manage the list. Any other is
 * refused before anything of what it sent is read.
 */
async function typeManager(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "manage_dorm_violation_types"))
    forbidden();
  return account;
}

function sentType(form: FormData): SentViolationType {
  return {
    code: text(form, "code"),
    name: text(form, "name"),
    level: text(form, "level"),
    points: text(form, "points"),
    followUp: text(form, "followUp"),
  };
}

/** "Tambah jenis". Who added it is the signed-in account, never a field. */
export async function addViolationTypeAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await typeManager();
  const added = await addViolationType(database(), actor, sentType(form));
  if (!added.ok) return { error: added.error, done: null };
  revalidatePath(VIOLATIONS_ADDRESS);
  return { error: null, done: `Jenis "${added.value.name}" ditambahkan.` };
}

/** "Simpan" of a changed type. */
export async function changeViolationTypeAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await typeManager();
  const changed = await changeViolationType(
    database(),
    actor,
    text(form, "id"),
    text(form, "version"),
    sentType(form),
  );
  if (!changed.ok) return { error: changed.error, done: null };
  revalidatePath(VIOLATIONS_ADDRESS);
  return { error: null, done: `Jenis "${changed.value.name}" disimpan.` };
}

/** "Nonaktifkan" or "Aktifkan" of a type. */
export async function switchViolationTypeAction(
  id: string,
  active: boolean,
): Promise<FormState> {
  const actor = await typeManager();
  const switched = await switchViolationType(
    database(),
    actor,
    String(id),
    active === true,
  );
  if (!switched.ok) return { error: switched.error, done: null };
  revalidatePath(VIOLATIONS_ADDRESS);
  const state = active === true ? "diaktifkan" : "dinonaktifkan";
  return { error: null, done: `Jenis "${switched.value.name}" ${state}.` };
}

/** "Simpan jenis" on a violation that is "Belum berjenis". */
export async function setViolationTypeAction(
  violationId: string,
  typeId: string,
): Promise<FormState> {
  const actor = await typeManager();
  const typed = await setViolationType(
    database(),
    actor,
    String(violationId),
    String(typeId),
  );
  if (!typed.ok) return { error: typed.error, done: null };
  revalidatePath(VIOLATIONS_ADDRESS);
  const { typeName, points } = typed.value;
  return {
    error: null,
    done: `Jenis "${typeName}" dipilih; pelanggaran ini kini ${points} poin.`,
  };
}
