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
} from "./counselling-list-table";
import type {
  CounsellingNumbers,
  CounsellingStudentList,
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
  // What "Tutup sesi" said stays above the list, as the row may leave it,
  // until another search, filter or page is shown.
  const address = counsellingListAddress(params);
  const [said, setSaid] = useState<{ on: string; message: FormState } | null>(
    null,
  );
  return (
    <>
      <CounsellingNumberCards numbers={numbers} />
      <section className={`${shared.panel} ${styles.stack}`}>
        <h2 className={shared.heading}>Daftar mahasiswa</h2>
        <FilterRow params={params} />
        {said?.on === address && <FormMessage state={said.message} />}
        {list.matching === 0 ? (
          <p className={shared.empty}>{emptyWords(params)}</p>
        ) : (
          <>
            <CounsellingListTable
              rows={list.rows}
              onOpen={onOpen}
              onCaseSaid={
                mayClose ? (message) => setSaid({ on: address, message }) : null
              }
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
