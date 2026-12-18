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
import { CASE_STATUS_WORDS, stillScheduled } from "./case-words";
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

/** Told what a press on a student's status did, and null as it is sent. */
export type SayStudentCase = (
  studentId: string,
  outcome: CaseOutcome | null,
) => void;

/** A press on a student's status that was refused, and why. */
export interface RefusedCase {
  studentId: string;
  error: string;
}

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
 * What the row says of a refused press. "Masih ada jadwal aktif" goes
 * once the student's schedule is over.
 */
function refusalOf(
  row: CounsellingStudentRow,
  refused: RefusedCase | null,
): string | null {
  if (refused?.studentId !== row.studentId) return null;
  const isOver =
    row.schedule === null && refused.error === stillScheduled(row.name);
  return isOver ? null : refused.error;
}

function CounsellingListRow({
  row,
  onOpen,
  onCaseSaid,
  refused,
}: {
  row: CounsellingStudentRow;
  onOpen: OpenStudent;
  onCaseSaid: SayStudentCase | null;
  refused: RefusedCase | null;
}) {
  const rincian = useRincian(row.studentId);
  const refusal = refusalOf(row, refused);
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
          {onCaseSaid && (
            <CaseButton
              student={row}
              onSaid={(outcome) => onCaseSaid(row.studentId, outcome)}
            />
          )}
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
  onCaseSaid = null,
  refused = null,
}: {
  rows: CounsellingStudentRow[];
  onOpen?: OpenStudent;
  /** Null for an account that may not close a counselling. */
  onCaseSaid?: SayStudentCase | null;
  /** Shown under its student's row. */
  refused?: RefusedCase | null;
}) {
  return (
    <div className={shared.tableWrap}>
      <table
        className={`${shared.table} ${shared.stacked} ${styles.studentList}`}
      >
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
              onCaseSaid={onCaseSaid}
              refused={refused}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
