import { stageName } from "@/academic-periods/stages";
import type { PublishedCounts } from "@/mental-health/mental-recap";
import { groupName } from "@/ui/group-code";
import type { MenteeContent } from "./mentee-recap";

/** What Dashboard anak asuh says, alone, to a Pengasuh who holds no group. */
export const NO_GROUP_HELD =
  "Anda belum memegang kelompok pengasuhan. Data akan tampil setelah Kepala Unit menugaskan kelompok kepada Anda.";

/** What section 1 and its card say while no anak asuh is assessed. */
export const MENTEES_NOT_ASSESSED =
  "Belum ada hasil asesmen karakter untuk anak asuh Anda.";

/** What section 4 says while nothing about the anak asuh is published to the Pengasuh. */
export const MENTEES_NOTHING_PUBLISHED =
  "Belum ada data yang dipublikasikan konselor untuk anak asuh Anda. Data hanya tampil dengan persetujuan mahasiswa.";

/** What the table "Anak asuh" says while the groups hold no Aktif anak asuh. */
export const NO_MENTEES = "Belum ada anak asuh aktif di kelompok Anda.";

function shown(amount: number): string {
  return amount.toLocaleString("id-ID");
}

/** The line under the title: how many anak asuh, in which groups and Tahapan. */
export function menteeLede(
  content: Pick<MenteeContent, "students" | "groups">,
): string {
  const codes = content.groups.map(groupName);
  const stages = [...new Set(content.groups.map((group) => group.stage))];
  const names = stages.map((stage) => stageName(stage).toLowerCase());
  return `Empat aspek penilaian ${shown(content.students)} anak asuh Anda di ${codes.join(", ")}, tahap ${names.join(", ")}.`;
}

/** The line of the card "Kesehatan mental" of Dashboard anak asuh. */
export function menteeMentalLine(published: PublishedCounts): string {
  return `${shown(published.needCounselling)} perlu konseling. Hanya data yang disetujui mahasiswa.`;
}
