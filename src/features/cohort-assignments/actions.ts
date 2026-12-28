"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { stageName } from "@/academic-periods/stages";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { currentAccount } from "@/auth/current-account";
import { database } from "@/db/database";
import { sentCsvFile } from "@/files/sent-csv-file";
import type { Parsed } from "@/parsed";
import { text, texts } from "@/ui/form-data";
import type { FormState } from "@/ui/form-message";
import { addDraftGroup } from "./add-draft-group";
import { addDraftMember } from "./add-draft-member";
import { ASSIGNMENT_ADDRESS } from "./assignment-address";
import { chooseMentor } from "./choose-mentor";
import { chooseOldGroups } from "./choose-old-groups";
import { classPreviewOf, type MarkedPreview } from "./class-groups";
import { deleteDraftGroup } from "./delete-draft-group";
import {
  parseDraftKey,
  parseGroupKey,
  parseMentorChoice,
  parseMove,
  parseNewGroup,
  parseRename,
  type SentDraftKey,
} from "./draft-change-input";
import { fillDraftMentors } from "./fill-draft-mentors";
import { stageOf } from "./forming-input";
import { type GroupFilePreview, groupFilePreviewOf } from "./group-file";
import { checkSentGroupFile } from "./group-file-check";
import { parseOldGroups } from "./old-groups-input";
import { NOT_UNDERSTOOD } from "./refusals";
import { renameDraftGroup } from "./rename-draft-group";
import { readSentDraftKey } from "./running-key";
import { markOf, readClassSplit, saveClassGroups } from "./save-class-groups";
import { saveGroupFile } from "./save-group-file";

/**
 * The signed-in account when it may prepare a penetapan. Any other is
 * refused before anything of what it sent is read. Each step then checks
 * the right of its own.
 */
async function preparer(): Promise<Account> {
  const account = await currentAccount();
  if (!account || !may(account.roles, "prepare_cohort_assignments"))
    forbidden();
  return account;
}

/** "2. Bentuk kelompok": what a picked file would make. Saves nothing. */
export async function previewGroupFileAction(
  form: FormData,
): Promise<Parsed<GroupFilePreview>> {
  await preparer();
  const stage = stageOf(text(form, "stage"));
  if (stage === null) return NOT_UNDERSTOOD;
  const file = await sentCsvFile(form);
  if (!file.ok) return file;
  const rows = await checkSentGroupFile(database(), stage, file.value);
  if (!rows.ok) return rows;
  return { ok: true, value: groupFilePreviewOf(rows.value) };
}

/**
 * "Simpan" of a groups file: the file is read and checked again by the
 * server, and its groups replace the draft shown.
 */
export async function saveGroupFileAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const key = parseDraftKey(await draftKey(form));
  if (!key.ok) return { error: key.error, done: null };
  const file = await sentCsvFile(form);
  if (!file.ok) return { error: file.error, done: null };
  const saved = await saveGroupFile(database(), actor, key.value, file.value);
  const stage = stageName(key.value.stage);
  return changeAnswer(
    saved,
    saved.ok
      ? `${saved.value} kelompok dari berkas disimpan sebagai draf tahap ${stage}.`
      : null,
  );
}

/**
 * "Lihat pembagian": the groups the classes of the waiting students would
 * make. Saves nothing, and names no student.
 */
export async function previewClassGroupsAction(
  form: FormData,
): Promise<Parsed<MarkedPreview>> {
  const actor = await preparer();
  const stage = stageOf(text(form, "stage"));
  if (stage === null) return NOT_UNDERSTOOD;
  const split = await readClassSplit(database(), actor, stage);
  if (!split.ok) return split;
  const preview = classPreviewOf(split.value);
  return { ok: true, value: { ...preview, mark: markOf(split.value) } };
}

/** "Simpan" of "Mengikuti kelas akademik": the classes replace the draft shown. */
export async function saveClassGroupsAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const key = parseDraftKey(await draftKey(form));
  if (!key.ok) return { error: key.error, done: null };
  const saved = await saveClassGroups(
    database(),
    actor,
    key.value,
    text(form, "mark"),
  );
  const stage = stageName(key.value.stage);
  return changeAnswer(
    saved,
    saved.ok
      ? `${saved.value} kelompok menurut kelas akademik disimpan sebagai draf tahap ${stage}.`
      : null,
  );
}

function draftKey(form: FormData): Promise<SentDraftKey> {
  return readSentDraftKey(database(), form);
}

/**
 * What a change to the groups of a draft answers. The tab is read again
 * also after a refusal: one made from an older draft is shown the latest.
 */
function changeAnswer(
  changed: Parsed<unknown>,
  done: string | null,
): FormState {
  revalidatePath(ASSIGNMENT_ADDRESS);
  if (!changed.ok) return { error: changed.error, done: null };
  return { error: null, done };
}

/** "Simpan pilihan" of "Rombak kelompok": the groups to form anew. */
export async function chooseOldGroupsAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const parsed = parseOldGroups(await draftKey(form), texts(form, "choices"));
  if (!parsed.ok) return { error: parsed.error, done: null };
  const chosen = await chooseOldGroups(database(), actor, parsed.value);
  return changeAnswer(chosen, "Pilihan kelompok disimpan.");
}

/** The choice of a mentor for one group, saved as soon as it is made. */
export async function chooseMentorAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const parsed = parseMentorChoice({
    ...(await draftKey(form)),
    groupId: text(form, "groupId"),
    mentorId: text(form, "mentorId"),
  });
  if (!parsed.ok) return { error: parsed.error, done: null };
  const chosen = await chooseMentor(database(), actor, parsed.value);
  return changeAnswer(chosen, null);
}

/** "Isi otomatis yang kosong". */
export async function fillMentorsAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const parsed = parseDraftKey(await draftKey(form));
  if (!parsed.ok) return { error: parsed.error, done: null };
  const filled = await fillDraftMentors(database(), actor, parsed.value);
  return changeAnswer(
    filled,
    "Pengasuh diisi otomatis, utamakan jurusan yang sama.",
  );
}

/** "Pindahkan ke…": a member moves to another group as soon as it is chosen. */
export async function moveMemberAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const parsed = parseMove({
    ...(await draftKey(form)),
    studentId: text(form, "studentId"),
    toGroupId: text(form, "toGroupId"),
  });
  if (!parsed.ok) return { error: parsed.error, done: null };
  const moved = await addDraftMember(database(), actor, parsed.value);
  return changeAnswer(moved, null);
}

/**
 * "Tambah kelompok": an empty group of a program studi and jalur of the
 * draft.
 */
export async function addGroupAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const parsed = parseNewGroup({
    ...(await draftKey(form)),
    studyProgramId: text(form, "studyProgramId"),
    entryPath: text(form, "entryPath"),
    name: text(form, "name"),
  });
  if (!parsed.ok) return { error: parsed.error, done: null };
  const added = await addDraftGroup(database(), actor, parsed.value);
  return changeAnswer(added, `${parsed.value.name.trim()} ditambahkan.`);
}

/** "Ubah nama": the name a group of the draft is shown by from now on. */
export async function renameGroupAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const parsed = parseRename({
    ...(await draftKey(form)),
    groupId: text(form, "groupId"),
    name: text(form, "name"),
  });
  if (!parsed.ok) return { error: parsed.error, done: null };
  const renamed = await renameDraftGroup(database(), actor, parsed.value);
  return changeAnswer(
    renamed,
    `Nama kelompok diubah menjadi ${parsed.value.name.trim()}.`,
  );
}

/** "Hapus": an empty group leaves the draft, with its mentor choice. */
export async function deleteGroupAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const parsed = parseGroupKey({
    ...(await draftKey(form)),
    groupId: text(form, "groupId"),
  });
  if (!parsed.ok) return { error: parsed.error, done: null };
  const deleted = await deleteDraftGroup(database(), actor, parsed.value);
  return changeAnswer(deleted, null);
}

/** "Tambah anggota": a student of another group, of any place, moves to this one. */
export async function addMemberAction(
  _before: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await preparer();
  const parsed = parseMove({
    ...(await draftKey(form)),
    studentId: text(form, "studentId"),
    toGroupId: text(form, "toGroupId"),
  });
  if (!parsed.ok) return { error: parsed.error, done: null };
  const added = await addDraftMember(database(), actor, parsed.value);
  return changeAnswer(added, null);
}
