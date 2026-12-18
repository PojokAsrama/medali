"use client";

import { useState, useTransition } from "react";
import type { SessionHistory } from "@/mental-health/session-view";
import type { Parsed } from "@/parsed";
import type { BadgeTone } from "@/ui/badge-tone";
import shared from "@/ui/data-screen.module.css";
import { FormMessage } from "@/ui/form-message";
import { ToneBadge } from "@/ui/tone-badge";
import { CaseButton } from "./case-button";
import type { CaseStatus } from "./case-ids";
import { CASE_STATUS_WORDS } from "./case-words";
import type { CaseOutcome } from "./change-case";
import { ConsentBadge } from "./consent-badge";
import styles from "./counselling.module.css";
import { openStudentSessionsAction } from "./counselling-list-actions";
import type { CounsellingStudentRow } from "./counselling-list-view";
import {
  NOTHING,
  scheduleWords,
  sessionsWords,
  srqScoreWords,
} from "./counselling-list-words";
import { SessionHistoryList } from "./session-history-list";
import { SharingBadge } from "./sharing-badge";
import { ENDING_LIFE_LABEL } from "./srq-20";
import { whatsappChat } from "./whatsapp-number";

/** How many columns "Daftar mahasiswa" has, for the row of "Rincian". */
const LIST_COLUMNS = 9;

const CASE_TONES: Record<CaseStatus, BadgeTone> = {
  open: "good",
  closed: "plain",
};

/** Told that a status was changed, and null as a new press is sent. */
export type SayCaseDone = (done: string | null) => void;

/** What "Buka" does, or null for an account without the panels. */
export type OpenStudent = ((row: CounsellingStudentRow) => void) | null;

/**
 * "Rincian" of a row: the student's sessions are asked of the server
 * only once it is opened, and again at each opening, so each one is
 * logged. "Tampilkan lebih banyak" asks for 10 more.
 */
function useRincian(studentId: string) {
  const [opened, setOpened] = useState<Parsed<SessionHistory> | null>(null);
  const [steps, setSteps] = useState(1);
  const [isOpen, setIsOpen] = useState(false);
  const [pending, startOpening] = useTransition();

  function load(asked: number) {
    setSteps(asked);
    startOpening(async () => {
      setOpened(await openStudentSessionsAction(studentId, asked));
    });
  }

  function toggle() {
    if (isOpen) {
      setIsOpen(false);
      setOpened(null);
      return;
    }
    setIsOpen(true);
    load(1);
  }

  return { opened, isOpen, pending, toggle, more: () => load(steps + 1) };
}

/**
 * What "Rincian" shows as the server sent it: the sessions, read only,
 * or why it was refused.
 */
export function StudentSessions({
  opened,
  pending,
  onMore,
}: {
  opened: Parsed<SessionHistory>;
  pending: boolean;
  onMore: () => void;
}) {
  if (!opened.ok) {
    return <FormMessage state={{ error: opened.error, done: null }} />;
  }
  return (
    <SessionHistoryList
      history={opened.value}
      mayChange={false}
      pending={pending}
      onMore={onMore}
      onChanged={() => undefined}
    />
  );
}

function RincianRow({ rincian }: { rincian: ReturnType<typeof useRincian> }) {
  const { opened, pending, more } = rincian;
  if (opened === null) return null;
  return (
    <tr>
      <td colSpan={LIST_COLUMNS}>
        <StudentSessions opened={opened} pending={pending} onMore={more} />
      </td>
    </tr>
  );
}

/**
 * Why a press on the status of a row was refused. It stands under the
 * row, as a message above a long list would be out of sight, and goes
 * once the student's active schedule is over.
 */
function useCaseRefusal(hasSchedule: boolean) {
  const [refusal, setRefusal] = useState<string | null>(null);
  const [hadSchedule, setHadSchedule] = useState(hasSchedule);
  if (hadSchedule !== hasSchedule) {
    setHadSchedule(hasSchedule);
    if (!hasSchedule) setRefusal(null);
  }
  return [refusal, setRefusal] as const;
}

function CounsellingListRow({
  row,
  onOpen,
  onCaseDone,
}: {
  row: CounsellingStudentRow;
  onOpen: OpenStudent;
  onCaseDone: SayCaseDone | null;
}) {
  const rincian = useRincian(row.studentId);
  const [refusal, setRefusal] = useCaseRefusal(row.schedule !== null);

  function sayCase(outcome: CaseOutcome | null) {
    setRefusal(outcome?.kind === "refused" ? outcome.error : null);
    onCaseDone?.(outcome?.kind === "kept" ? outcome.done : null);
  }

  return (
    <>
      <tr>
        <td className={shared.rowHeading} data-title="Mahasiswa">
          <b className={shared.typed}>{row.name}</b>
          <small className={shared.detail}>
            {row.nim} · {row.program}
            {row.whatsapp && ` · ${row.whatsapp}`}
          </small>
        </td>
        <td data-title="Persetujuan">
          <ConsentBadge status={row.consent} />
        </td>
        <td data-title="Konseling">
          {sessionsWords(row.sessions, row.nextDay)}
        </td>
        <td data-title="Jadwal">{scheduleWords(row.schedule)}</td>
        <td data-title="Skor SRQ-20">{srqScoreWords(row.screening)}</td>
        <td data-title="Skrining Awal">
          {row.screening?.endingLife && (
            <ToneBadge tone="severe">{ENDING_LIFE_LABEL}</ToneBadge>
          )}
        </td>
        <td data-title="Publikasi">
          {row.sharing === null ? (
            NOTHING
          ) : (
            <SharingBadge status={row.sharing} />
          )}
        </td>
        <td data-title="Status">
          <ToneBadge tone={CASE_TONES[row.status]}>
            {CASE_STATUS_WORDS[row.status]}
          </ToneBadge>
        </td>
        <td className={`${shared.rowActions} ${styles.rowButtons}`}>
          <button
            type="button"
            className={shared.link}
            aria-expanded={rincian.isOpen}
            disabled={rincian.pending}
            onClick={rincian.toggle}
          >
            {rincian.isOpen ? "Tutup" : "Rincian"}
          </button>
          {onOpen && (
            <button
              type="button"
              className={shared.quiet}
              onClick={() => onOpen(row)}
            >
              Buka
            </button>
          )}
          {row.whatsapp && (
            <a
              href={whatsappChat(row.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className={shared.quiet}
            >
              WhatsApp
            </a>
          )}
          {onCaseDone && <CaseButton student={row} onSaid={sayCase} />}
        </td>
      </tr>
      {refusal !== null && (
        <tr>
          <td colSpan={LIST_COLUMNS}>
            <FormMessage state={{ error: refusal, done: null }} />
          </td>
        </tr>
      )}
      {rincian.isOpen && <RincianRow rincian={rincian} />}
    </>
  );
}

/** The rows of "Daftar mahasiswa" on Konseling; on a phone each student is a card. */
export function CounsellingListTable({
  rows,
  onOpen = null,
  onCaseDone = null,
}: {
  rows: CounsellingStudentRow[];
  onOpen?: OpenStudent;
  /** Null for an account that may not close a counselling. */
  onCaseDone?: SayCaseDone | null;
}) {
  return (
    <div className={shared.tableWrap}>
      <table className={`${shared.table} ${shared.stacked}`}>
        <thead>
          <tr>
            <th>Mahasiswa</th>
            <th>Persetujuan</th>
            <th>Konseling</th>
            <th>Jadwal</th>
            <th>Skor SRQ-20</th>
            <th>Skrining Awal</th>
            <th>Publikasi</th>
            <th>Status</th>
            <th>
              <span className={shared.hidden}>Rincian</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <CounsellingListRow
              key={row.studentId}
              row={row}
              onOpen={onOpen}
              onCaseDone={onCaseDone}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
