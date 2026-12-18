"use client";

import { useState } from "react";
import { AutoSubmitForm } from "@/ui/auto-submit-form";
import shared from "@/ui/data-screen.module.css";
import { FormMessage, type FormState } from "@/ui/form-message";
import { ListPager } from "@/ui/list-pager";
import { NumberCard, NumberCards } from "@/ui/number-cards";
import { SEARCH_TEXT_MAX } from "@/ui/search-text";
import { CASE_STATUSES } from "./case-ids";
import { CASE_STATUS_WORDS } from "./case-words";
import type { CaseOutcome } from "./change-case";
import styles from "./counselling.module.css";
import {
  COUNSELLING_LIST_FILTER_WORDS,
  COUNSELLING_LIST_FILTERS,
  COUNSELLING_LIST_PAGE_SIZE,
  type CounsellingListParams,
  counsellingListAddress,
  listFilterName,
} from "./counselling-list-address";
import {
  CounsellingListTable,
  type OpenStudent,
  type RefusedCase,
} from "./counselling-list-table";
import type {
  CounsellingNumbers,
  CounsellingStudentList,
  CounsellingStudentRow,
} from "./counselling-list-view";
import {
  NO_COUNSELLING_DATA,
  NOBODY_ON_FILTER,
} from "./counselling-list-words";
import { COUNSELLING_ADDRESS } from "./schedule-address";

/** What Konselor sees of the students they work with on Konseling. */
export interface CounsellorStudents {
  numbers: CounsellingNumbers;
  list: CounsellingStudentList;
  params: CounsellingListParams;
  /** Whether the account may press "Tutup sesi" and "Buka kembali". */
  mayClose: boolean;
}

function CounsellingNumberCards({ numbers }: { numbers: CounsellingNumbers }) {
  return (
    <NumberCards>
      <NumberCard
        label="Menunggu persetujuan"
        amount={numbers.waitingConsent}
        note="form consent"
      />
      <NumberCard
        label="Sesi 30 hari terakhir"
        amount={numbers.recentSessions}
        note="konseling"
      />
    </NumberCards>
  );
}

/** "Cari nama atau NIM" and the two filters, kept in the address. */
function FilterRow({ params }: { params: CounsellingListParams }) {
  return (
    <AutoSubmitForm action={COUNSELLING_ADDRESS}>
      <div className={shared.filters}>
        <input
          name="cari"
          className={shared.input}
          placeholder="Cari nama atau NIM"
          aria-label="Cari nama atau NIM"
          maxLength={SEARCH_TEXT_MAX}
          defaultValue={params.query}
        />
        <select
          name="filter"
          className={shared.input}
          aria-label="Filter"
          defaultValue={listFilterName(params.filter)}
        >
          {COUNSELLING_LIST_FILTERS.map((filter) => (
            <option key={filter} value={listFilterName(filter)}>
              {COUNSELLING_LIST_FILTER_WORDS[filter]}
            </option>
          ))}
        </select>
        <select
          name="status-konseling"
          className={shared.input}
          aria-label="Status konseling"
          defaultValue={params.status ?? ""}
        >
          <option value="">Semua status</option>
          {CASE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {CASE_STATUS_WORDS[status]}
            </option>
          ))}
        </select>
        <button type="submit" className={shared.quiet}>
          Cari
        </button>
      </div>
    </AutoSubmitForm>
  );
}

function emptyWords(params: CounsellingListParams): string {
  const chosen =
    params.query !== "" || params.filter !== "all" || params.status !== null;
  return chosen ? NOBODY_ON_FILTER : NO_COUNSELLING_DATA;
}

/** What a press on a student's status did. */
export interface SaidCase {
  studentId: string;
  outcome: CaseOutcome;
}

function refusedOf(said: SaidCase | null): RefusedCase | null {
  if (said?.outcome.kind !== "refused") return null;
  return { studentId: said.studentId, error: said.outcome.error };
}

/**
 * What is said above the list: that a status was changed, as the row may
 * leave the list, and a refusal only once its student is not in the list,
 * as it stands under the row otherwise.
 */
export function messageAbove(
  said: SaidCase | null,
  rows: CounsellingStudentRow[],
): FormState {
  if (said?.outcome.kind === "kept") {
    return { error: null, done: said.outcome.done };
  }
  const refused = refusedOf(said);
  const isListed = rows.some((row) => row.studentId === refused?.studentId);
  return { error: isListed ? null : (refused?.error ?? null), done: null };
}

/**
 * The numbers and "Daftar mahasiswa" of Konselor on Konseling: the
 * search, the filter and one page of every student with a consent
 * record, a schedule or a session, the latest registration first. On a
 * phone each student is a card. "Buka" picks the student in the panels above.
 */
export function CounsellingListPart({
  students,
  onOpen = null,
}: {
  students: CounsellorStudents;
  onOpen?: OpenStudent;
}) {
  const { numbers, list, params, mayClose } = students;
  const [said, setSaid] = useState<SaidCase | null>(null);
  // Another search, filter or page starts with no message.
  const address = counsellingListAddress(params);
  const [saidOn, setSaidOn] = useState(address);
  if (saidOn !== address) {
    setSaidOn(address);
    setSaid(null);
  }

  function sayCase(studentId: string, outcome: CaseOutcome | null) {
    setSaid(outcome && { studentId, outcome });
  }

  return (
    <>
      <CounsellingNumberCards numbers={numbers} />
      <section className={`${shared.panel} ${styles.stack}`}>
        <h2 className={shared.heading}>Daftar mahasiswa</h2>
        <FilterRow params={params} />
        <FormMessage state={messageAbove(said, list.rows)} />
        {list.matching === 0 ? (
          <p className={shared.empty}>{emptyWords(params)}</p>
        ) : (
          <>
            <CounsellingListTable
              rows={list.rows}
              onOpen={onOpen}
              onCaseSaid={mayClose ? sayCase : null}
              refused={refusedOf(said)}
            />
            <ListPager
              page={list.page}
              matching={list.matching}
              pageSize={COUNSELLING_LIST_PAGE_SIZE}
              noun="mahasiswa"
              keepsPlace
              stepsOnOnePage={false}
              addressOf={(page) => counsellingListAddress({ ...params, page })}
            />
          </>
        )}
      </section>
    </>
  );
}
