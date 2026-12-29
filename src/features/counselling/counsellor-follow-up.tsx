"use client";

import { useEffect, useRef } from "react";
import type { Parsed } from "@/parsed";
import type { ConsentPick } from "./consent-picks";
import { type ConsentView, versionOfConsent } from "./consent-view";
import {
  CounsellingListPart,
  type CounsellorStudents,
} from "./counselling-list-panel";
import { CounsellorConsentPanel } from "./counsellor-consent-panel";
import { CounsellorSharingPanel } from "./counsellor-sharing-panel";
import { followUpOf } from "./follow-up";
import { useConsentPick } from "./use-consent-pick";

/** The consent the panel shows, by its version; null until it is read. */
function consentVersionOf(
  looked: Parsed<ConsentView | null> | null,
): string | null {
  if (looked === null || !looked.ok) return null;
  return versionOfConsent(looked.value);
}

/**
 * "Persetujuan konseling", "Publikasi data kesehatan mental" and "Daftar
 * mahasiswa" of Konselor, which share the student picked: "Buka" of the
 * list picks the student in the panels and brings them into view, and
 * so does a student the address asked for, picked once on opening. Each
 * shows only to an account with its own right.
 */
export function CounsellorFollowUp({
  mayManageConsent,
  mayKeepSessions,
  mayShare = false,
  students = null,
  asked = null,
}: {
  mayManageConsent: boolean;
  mayKeepSessions: boolean;
  /** "Publikasi data kesehatan mental" about the student picked. */
  mayShare?: boolean;
  /** The numbers and "Daftar mahasiswa", or null without the right. */
  students?: CounsellorStudents | null;
  /** The student "Tindak lanjuti" or "Buka" of another tab asked for. */
  asked?: ConsentPick | null;
}) {
  const picking = useConsentPick(mayKeepSessions, students !== null);
  const consentPanel = useRef<HTMLElement>(null);
  const { pick } = picking;
  const askedId = asked?.id ?? null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: the student asked is picked once on opening, not again each time the list changes page.
  useEffect(() => {
    if (asked === null || !mayManageConsent) return;
    pick(asked);
    consentPanel.current?.scrollIntoView({ behavior: "smooth" });
  }, [askedId]);

  const followUp = followUpOf(picking.pick, () =>
    consentPanel.current?.scrollIntoView({ behavior: "smooth" }),
  );

  return (
    <>
      {mayManageConsent && (
        <CounsellorConsentPanel picking={picking} ref={consentPanel} />
      )}
      {mayShare && (
        <CounsellorSharingPanel
          picked={picking.picked}
          consentVersion={consentVersionOf(picking.looked)}
          sessionsKept={picking.sessionsKept}
        />
      )}
      {students && (
        <CounsellingListPart
          students={students}
          onOpen={mayManageConsent ? followUp : null}
        />
      )}
    </>
  );
}
