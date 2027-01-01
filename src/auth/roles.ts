import type { Religion } from "@/religions";
import type { PageId, TabbedPageId, TabId } from "./pages";
import type { RoleId } from "./role-ids";

/** Every action a role may be allowed. Anything not here is refused. */
export const ACTIONS = [
  "manage_users",
  "manage_bam_roles",
  "input_new_students",
  "change_curriculum",
  "manage_activities",
  "set_academic_periods",
  "close_semesters",
  "manage_proof_files",
  "view_dorm_rooms",
  "manage_dorm_rooms",
  "set_dorm_residents",
  "view_dorm_damage",
  "view_all_dorm_damage",
  "report_dorm_damage",
  "repair_dorm_damage",
  "cancel_any_dorm_damage",
  "view_dorm_companions",
  "manage_dorm_companions",
  "view_kaping_schedule",
  "view_own_kaping_schedule",
  "manage_kaping_schedule",
  "view_dorm_cleaning",
  "manage_dorm_cleaning",
  "view_own_dorm_cleaning",
  "judge_dorm_cleaning",
  "validate_dorm_cleaning",
  "send_dorm_cleaning_proof",
  "send_switched_cleaning_proof",
  "view_dorm_cleaning_photos",
  "manage_cleaning_proof_hours",
  "view_dorm_activities",
  "manage_dorm_activities",
  "erase_dorm_activities",
  "edit_dorm_activities",
  "view_own_dorm_activities",
  "count_dorm_attendance",
  "view_dorm_attendance",
  "view_own_dorm_attendance",
  "fill_floor_attendance",
  "fill_switched_floor_attendance",
  "fill_any_floor",
  "fill_worship_attendance",
  "manage_worship_officers",
  "fill_worship_duty",
  "fill_meal_attendance",
  "manage_meal_officers",
  "fill_meal_duty",
  "appoint_dorm_guard",
  "stand_dorm_guard",
  "report_all_floors",
  "see_floor_reasons",
  "see_own_floor_reasons",
  "view_floor_commanders",
  "change_floor_commanders",
  "open_floor_attendance",
  "view_dorm_leave",
  "decide_dorm_leave",
  "review_dorm_leave",
  "review_sick_dorm_leave",
  "extend_dorm_leave",
  "extend_sick_dorm_leave",
  "ask_dorm_leave",
  "report_dorm_return",
  "verify_dorm_return",
  "check_dorm_return",
  "validate_dorm_return",
  "record_dorm_return",
  "view_dorm_clarifications",
  "ask_dorm_clarification",
  "verify_dorm_clarification",
  "decide_dorm_clarification",
  "open_dorm_clarification_files",
  "view_dorm_violations",
  "record_dorm_violations",
  "view_own_dorm_violations",
  "appeal_own_dorm_violation",
  "decide_dorm_violation_appeals",
  "issue_dorm_warning_letters",
  "view_dorm_warning_results",
  "handle_dorm_discipline_proposals",
  "reduce_dorm_violations",
  "view_dorm_violation_reductions",
  "manage_dorm_violation_types",
  "schedule_dorm_violation_proposals",
  "view_dorm_violation_removals",
  "remove_dorm_violations",
  "remove_any_dorm_violations",
  "upload_dorm_violation_files",
  "close_dorm_follow_ups",
  "view_dorm_dashboard",
  "view_dorm_dashboard_names",
  "view_dorm_dashboard_physical",
  "view_dorm_dashboard_physical_names",
  "view_dorm_dashboard_mental",
  "view_student_detail",
  "view_student_room",
  "view_student_character_panels",
  "view_student_fitness_panel",
  "view_student_fitness_notes",
  "view_mentor_groups",
  "view_mentors",
  "view_mentor_evaluations",
  "evaluate_mentors",
  "replace_mentors",
  "manage_survey_periods",
  "answer_own_survey",
  "view_survey_results",
  "fix_survey_results",
  "view_cohort_assignments",
  "prepare_cohort_assignments",
  "fix_cohort_assignments",
  "view_own_profile",
  "view_own_character_achievement",
  "view_own_character_grade",
  "view_own_discipline_penalties",
  "view_own_coaching",
  "view_own_mentoring_notes",
  "view_own_physical_health",
  "view_own_mental_health",
  "view_mentoring_notes",
  "write_mentoring_notes",
  "view_mentoring_attendance",
  "fill_mentoring_attendance",
  "view_mentoring_scores",
  "give_mentoring_scores",
  "set_mentoring_indicators",
  "send_attendance_photo",
  "verify_attendance",
  "decide_activity_clarifications",
  "remove_validated_attendance_photos",
  "remove_accepted_clarification_files",
  "view_siku",
  "adjust_siku",
  "view_own_siku",
  "ask_siku_addition",
  "decide_siku_additions",
  "upload_skpm",
  "assess_character",
  "call_counselling_from_assessment",
  "set_grade_weights",
  "view_fixed_grades",
  "enter_fitness_scores",
  "view_health_notes",
  "view_health_recap",
  "write_dorm_health_notes",
  "view_dorm_health_notes",
  "view_dorm_health_numbers",
  "change_dorm_health_status",
  "remove_dorm_health_notes",
  "manage_dorm_care_rooms",
  "write_mental_health_marks",
  "view_mental_health_marks",
  "view_mental_health_mark_log",
  "view_discipline_records",
  "record_discipline_penalties",
  "follow_up_discipline_penalties",
  "assign_counselling_from_penalty",
  "view_violation_notes",
  "write_violation_notes",
  "manage_counselling_consent",
  "answer_own_counselling_consent",
  "register_own_counselling",
  "manage_counselling_schedules",
  "keep_counselling_sessions",
  "view_own_counselling_sessions",
  "evaluate_own_counselling",
  "record_mental_health_screenings",
  "view_mental_health_screening_count",
  "view_dorm_referrals",
  "share_counselling_data",
  "answer_own_counselling_sharing",
  "view_shared_counselling_data",
  "view_counselling_students",
  "close_counselling",
  "view_counselling_evaluations",
  "view_evaluations_of_each_counsellor",
  "set_counsellor_duty",
  "view_counsellor_duty",
  "view_counselling_calendar",
  "view_character_dashboard",
  "view_mentee_dashboard",
  "change_coaching_status",
  "manage_announcements",
  "view_running_announcements",
] as const;

export type Action = (typeof ACTIONS)[number];

export const ACTION_TITLES: Record<Action, string> = {
  manage_users: "Mengelola pengguna dan peran",
  manage_bam_roles: "Mengelola peran BAM mahasiswa",
  input_new_students: "Menginput mahasiswa baru",
  change_curriculum: "Mengubah kurikulum",
  manage_activities: "Mengelola kegiatan",
  set_academic_periods: "Mengatur periode akademik",
  close_semesters:
    "Menutup semester yang sudah selesai dan menetapkan nilai karakternya",
  manage_proof_files:
    "Mengatur lama simpan berkas bukti dan menghapus berkas bukti lama",
  view_dorm_rooms: "Melihat ploting kamar",
  manage_dorm_rooms: "Mengelola ploting kamar",
  set_dorm_residents:
    "Menambah penghuni asrama dan menjadikan mahasiswa non asrama",
  view_dorm_damage: "Melihat laporan kerusakan aset asrama",
  view_all_dorm_damage: "Melihat laporan kerusakan aset semua asrama",
  report_dorm_damage: "Melaporkan kerusakan aset asrama",
  repair_dorm_damage: "Menutup laporan kerusakan aset dengan foto perbaikan",
  cancel_any_dorm_damage: "Membatalkan laporan kerusakan aset siapa pun",
  view_dorm_companions: "Melihat kakak pendamping",
  manage_dorm_companions: "Mengelola kakak pendamping",
  view_kaping_schedule: "Melihat tim dan jadwal Kaping",
  view_own_kaping_schedule:
    "Melihat jadwal Kaping, bila mahasiswanya kakak pendamping aktif",
  manage_kaping_schedule: "Mengatur tim dan jadwal Kaping",
  view_dorm_cleaning: "Melihat pembersihan asrama",
  manage_dorm_cleaning:
    "Mengelola tempat, jadwal, dan libur pembersihan asrama",
  view_own_dorm_cleaning: "Melihat jadwal pembersihan kamar sendiri",
  judge_dorm_cleaning: "Menilai pembersihan asrama",
  validate_dorm_cleaning: "Memvalidasi penilaian pembersihan asrama",
  send_dorm_cleaning_proof: "Mengirim bukti pembersihan kamar sendiri",
  send_switched_cleaning_proof:
    "Mengirim bukti pembersihan kamar sendiri, bila lantainya sudah dinyalakan di MEDALI",
  view_dorm_cleaning_photos: "Melihat foto bukti pembersihan asrama",
  manage_cleaning_proof_hours: "Mengatur jam kirim bukti pembersihan asrama",
  view_dorm_activities: "Melihat jadwal kegiatan asrama",
  manage_dorm_activities:
    "Menghapus kegiatan asrama dan menandai hari tanpa kegiatan",
  erase_dorm_activities: "Menghapus kegiatan asrama beserta riwayatnya",
  edit_dorm_activities: "Menambah dan mengubah kegiatan asrama",
  view_own_dorm_activities: "Melihat kegiatan asrama sebagai penghuni",
  count_dorm_attendance: "Menghitung dan mengumumkan kehadiran kegiatan asrama",
  view_dorm_attendance: "Melihat kehadiran kegiatan asrama",
  view_own_dorm_attendance: "Melihat kehadiran kegiatan asrama sendiri",
  fill_floor_attendance:
    "Mengisi presensi lantai sendiri sebagai komandan lantai, kecuali kegiatan ibadah",
  fill_switched_floor_attendance:
    "Mengisi presensi lantai sendiri sebagai komandan lantai, bila lantainya sudah dinyalakan di MEDALI",
  fill_any_floor: "Mengisi presensi lantai mana pun, kecuali kegiatan ibadah",
  fill_worship_attendance:
    "Mengisi presensi lantai kegiatan ibadah; BAM - Kerohanian hanya untuk penghuni agamanya",
  manage_worship_officers:
    "Mengatur petugas harian Kerohanian; BAM - Kerohanian hanya untuk agamanya",
  fill_worship_duty:
    "Mengisi presensi lantai kegiatan ibadah pada tanggal dijadwalkan sebagai petugas Kerohanian",
  fill_meal_attendance: "Mengisi presensi lantai kegiatan makan",
  manage_meal_officers: "Mengatur petugas harian Konsumsi",
  fill_meal_duty:
    "Mengisi presensi lantai kegiatan makan pada tanggal dijadwalkan sebagai petugas Konsumsi",
  appoint_dorm_guard: "Menunjuk Jaga asrama per tanggal",
  stand_dorm_guard:
    "Pada tanggal menjadi Jaga asrama: melihat presensi semua lantai tanpa mengubah dan menunjuk jaga besok mulai 21.00; teman sekamarnya dapat menggantikan",
  report_all_floors:
    "Membuat Laporan akumulasi presensi lantai; BAM - Kordum hanya asramanya",
  see_floor_reasons:
    "Melihat dan memilih Haid dan Mandi wajib pada presensi lantai",
  see_own_floor_reasons:
    "Melihat dan memilih Haid dan Mandi wajib di lantai yang dikomandani",
  view_floor_commanders: "Melihat kamar komandan lantai",
  change_floor_commanders: "Mengganti kamar komandan lantai",
  open_floor_attendance:
    "Menyalakan dan mematikan presensi lantai di MEDALI, per lantai",
  view_dorm_leave: "Melihat perizinan asrama",
  decide_dorm_leave: "Menyetujui dan menolak izin asrama",
  review_sick_dorm_leave:
    "Melihat izin khusus sakit atau berobat, lalu menolak atau merekomendasikan yang menunggu",
  review_dorm_leave:
    "Memeriksa izin asrama yang menunggu, lalu menolak atau merekomendasikannya",
  extend_dorm_leave:
    "Memperpanjang jam kembali izin pesiar dan izin khusus yang disetujui",
  extend_sick_dorm_leave:
    "Memperpanjang jam kembali izin khusus sakit atau berobat yang disetujui",
  ask_dorm_leave: "Mengajukan dan membatalkan izin asrama sendiri",
  report_dorm_return: "Melapor keluar dan kembali ke asrama dari izin sendiri",
  verify_dorm_return: "Memverifikasi dan menolak laporan kembali ke asrama",
  check_dorm_return:
    "Menyetujui dan menolak laporan kembali ke asrama, dengan foto Keluar dan Masuk izinnya; yang ditolak masuk Pengumuman pelanggaran sebagai Klarifikasi ke BAM",
  validate_dorm_return: "Memvalidasi dan menolak laporan kembali ke asrama",
  record_dorm_return: "Mencatat penghuni sudah kembali ke asrama",
  view_dorm_clarifications: "Melihat klarifikasi kehadiran kegiatan asrama",
  ask_dorm_clarification:
    "Mengajukan klarifikasi kehadiran kegiatan asrama sendiri",
  verify_dorm_clarification:
    "Memverifikasi dan menolak klarifikasi kehadiran kegiatan asrama",
  decide_dorm_clarification:
    "Menerima dan menolak klarifikasi kehadiran kegiatan asrama yang diteruskan BAM",
  open_dorm_clarification_files:
    "Membuka lampiran klarifikasi kehadiran kegiatan asrama",
  view_dorm_violations: "Melihat pelanggaran asrama",
  record_dorm_violations:
    "Mencatat pelanggaran asrama, menjadwalkan, dan membatalkan pengumumannya",
  view_own_dorm_violations:
    "Melihat pelanggaran asrama sendiri dan pengumuman pelanggaran asramanya",
  appeal_own_dorm_violation:
    "Mengajukan advokasi atas pelanggaran asrama sendiri",
  decide_dorm_violation_appeals:
    "Menerima dan menolak advokasi pelanggaran asrama, dan membuka alasan serta buktinya",
  issue_dorm_warning_letters:
    "Menjadwalkan panggilan klarifikasi dan menerbitkan surat peringatan asrama",
  view_dorm_warning_results:
    "Membaca hasil klarifikasi surat peringatan asrama, catatan pengajuan hukuman disiplin, dan tindak lanjutnya",
  handle_dorm_discipline_proposals:
    "Menindaklanjuti pengajuan hukuman disiplin dari Pengelola Asrama",
  reduce_dorm_violations:
    "Mengurangi pelanggaran asrama dan membatalkan pengurangannya",
  view_dorm_violation_reductions:
    "Melihat riwayat pengurangan pelanggaran asrama",
  manage_dorm_violation_types:
    "Mengelola jenis pelanggaran asrama beserta poinnya, dan memilih jenis pelanggaran yang belum berjenis",
  schedule_dorm_violation_proposals:
    "Menjadwalkan pengumuman usulan pelanggaran dari presensi lantai",
  view_dorm_violation_removals:
    "Melihat riwayat penghapusan pelanggaran asrama",
  remove_dorm_violations:
    "Menghapus pelanggaran asrama salah input yang dicatatnya sendiri, pada hari pengumumannya",
  remove_any_dorm_violations:
    "Menghapus pelanggaran asrama salah input dalam 7 hari sejak diumumkan",
  upload_dorm_violation_files:
    "Mengunggah berkas pelanggaran asrama dari BAM vercel dan membatalkan unggahan dalam 7 hari, dan mengunggah berkas tindak lanjut mingguannya",
  close_dorm_follow_ups:
    "Menandai tindak lanjut pelanggaran asrama yang belum dilaksanakan menjadi sudah dilaksanakan",
  view_dorm_dashboard: "Melihat dashboard asrama",
  view_dorm_dashboard_names:
    "Melihat nama, tujuan, dan kamar penghuni yang sedang di luar asrama di dashboard asrama",
  view_dorm_dashboard_physical:
    "Melihat kesehatan jasmani penghuni di dashboard asrama: jumlah per kategori dan per asrama, tanpa nama",
  view_dorm_dashboard_physical_names:
    "Melihat nama, kamar, dan catatan kesehatan terakhir penghuni yang perlu perhatian dan tindak lanjut medis di dashboard asrama",
  view_dorm_dashboard_mental:
    "Melihat kesehatan mental penghuni di dashboard asrama: rekap anonim per tingkat dan jumlah sesi konseling 30 hari terakhir, tanpa nama",
  view_student_detail: "Melihat detail mahasiswa",
  view_student_room: "Melihat lantai dan kamar asrama mahasiswa",
  view_student_character_panels:
    "Melihat capaian karakter, riwayat per semester, dan nilai karakter di detail mahasiswa",
  view_student_fitness_panel:
    "Melihat kesehatan jasmani di detail mahasiswa: skor tes, tanggal, dan kategori akhir, tanpa catatan kesehatan",
  view_student_fitness_notes:
    "Membaca catatan kesehatan pada kesehatan jasmani di detail mahasiswa",
  view_mentor_groups: "Melihat kelompok pengasuhan",
  view_mentors: "Melihat daftar pengasuh",
  view_mentor_evaluations: "Melihat evaluasi pengasuh",
  evaluate_mentors: "Mengevaluasi pengasuh",
  replace_mentors: "Menetapkan dan membatalkan penggantian pengasuh",
  manage_survey_periods:
    "Membuka, mengubah, menutup, dan membatalkan periode evaluasi oleh mahasiswa",
  answer_own_survey: "Mengisi dan mengubah survei kepuasan pengasuhan sendiri",
  view_survey_results:
    "Melihat hasil evaluasi oleh mahasiswa per kelompok, tanpa jawaban per orang",
  fix_survey_results:
    "Menetapkan hasil evaluasi oleh mahasiswa ke riwayat evaluasi pengasuh",
  view_cohort_assignments: "Melihat penetapan angkatan baru",
  prepare_cohort_assignments:
    "Menyiapkan dan mengajukan penetapan angkatan baru",
  fix_cohort_assignments: "Menetapkan dan membatalkan penetapan angkatan baru",
  view_own_profile: "Melihat data diri sendiri",
  view_own_character_achievement: "Melihat capaian karakter sendiri",
  view_own_character_grade: "Melihat nilai karakter sendiri",
  view_own_discipline_penalties: "Melihat hukuman disiplin sendiri",
  view_own_coaching: "Melihat pembinaan karakter sendiri",
  view_own_mentoring_notes: "Melihat catatan pengasuhan sendiri",
  view_own_physical_health: "Melihat kesehatan jasmani sendiri",
  view_own_mental_health: "Melihat kesehatan mental sendiri",
  view_mentoring_notes: "Melihat catatan pengasuhan",
  write_mentoring_notes: "Menulis catatan pengasuhan",
  view_mentoring_attendance: "Melihat daftar hadir pertemuan pengasuhan",
  fill_mentoring_attendance: "Mengisi daftar hadir pertemuan pengasuhan",
  view_mentoring_scores: "Melihat nilai pengasuhan",
  give_mentoring_scores: "Mengisi nilai pengasuhan",
  set_mentoring_indicators: "Mengatur indikator penilaian pengasuhan",
  send_attendance_photo: "Presensi swafoto",
  verify_attendance: "Verifikasi presensi",
  decide_activity_clarifications:
    "Verifikasi dan validasi klarifikasi kegiatan karakter",
  remove_validated_attendance_photos:
    "Menghapus foto presensi kegiatan karakter yang sudah divalidasi",
  remove_accepted_clarification_files:
    "Menghapus lampiran klarifikasi kegiatan karakter yang sudah diterima",
  view_siku: "Melihat penilaian SIKU",
  adjust_siku:
    "Penilaian SIKU: menambah, mengurangi, dan membatalkan penyesuaian nilai SIKU",
  view_own_siku: "Melihat nilai SIKU sendiri",
  ask_siku_addition: "Ajukan penambahan SIKU dengan foto bukti",
  decide_siku_additions: "Persetujuan pengajuan penambahan SIKU",
  upload_skpm: "Unggah data SKPM",
  assess_character: "Asesmen karakter",
  call_counselling_from_assessment:
    "Panggil konseling dari asesmen: memanggil mahasiswa yang teridentifikasi perlu pembinaan untuk konseling, dan melihat status, tanggal, dan jam pemanggilan itu",
  set_grade_weights: "Bobot penilaian",
  view_fixed_grades:
    "Melihat nilai karakter semester yang sudah ditutup di Penilaian karakter",
  enter_fitness_scores: "Penilaian jasmani",
  view_health_notes: "Melihat catatan kesehatan",
  view_health_recap: "Rekap data kesehatan seluruh mahasiswa",
  write_dorm_health_notes: "Menulis catatan kesehatan penghuni asrama",
  view_dorm_health_notes:
    "Melihat daftar mahasiswa asrama yang sakit, dengan riwayat penyakit dan catatannya",
  view_dorm_health_numbers:
    "Melihat angka kesehatan penghuni asrama, tanpa nama, riwayat penyakit, dan catatan",
  change_dorm_health_status:
    "Mengubah status perawatan penghuni asrama yang sakit",
  remove_dorm_health_notes:
    "Menghapus catatan kesehatan dan status penghuni asrama",
  manage_dorm_care_rooms: "Mengatur daftar ruang perawatan asrama",
  write_mental_health_marks:
    "Mengisi penanda potensi kesehatan mental penghuni asrama",
  view_mental_health_marks:
    "Melihat penanda potensi kesehatan mental penghuni asrama",
  view_mental_health_mark_log:
    "Melihat riwayat perubahan penanda potensi kesehatan mental",
  view_discipline_records:
    "Melihat catatan disiplin mahasiswa, juga riwayat pelanggaran disiplin di detail mahasiswa",
  record_discipline_penalties:
    "Mencatat pelanggaran dan hukuman disiplin, dan mengubah tanggal, uraian, nomor keputusan, dan kerja sosialnya",
  follow_up_discipline_penalties:
    "Menindaklanjuti hukuman disiplin: status, syarat melanjutkan studi, dan keputusan",
  assign_counselling_from_penalty:
    "Tugaskan konseling wajib: menugaskan mahasiswa ke konseling wajib dari hukuman disiplin, dan melihat status, tanggal, dan jam penugasan itu",
  view_violation_notes: "Melihat catatan pelanggaran",
  write_violation_notes: "Mencatat dan menghapus catatan pelanggaran",
  manage_counselling_consent:
    "Persetujuan konseling: melihat status, mengirim permintaan, dan mencatat form tertulis",
  answer_own_counselling_consent:
    "Menyetujui, menolak, dan mencabut persetujuan konseling sendiri",
  register_own_counselling:
    "Mendaftar konseling sukarela dan menjawab usulan jadwal konseling sendiri",
  manage_counselling_schedules:
    "Jadwal konseling: melihat permintaan, menyetujui waktu, dan mengusulkan waktu lain",
  keep_counselling_sessions:
    "Sesi konseling: mencatat, mengubah, dan membaca catatan sesi yang rahasia",
  view_own_counselling_sessions:
    "Melihat jumlah sesi konseling sendiri, tanggal terakhirnya, dan sesi berikutnya, tanpa catatan sesi",
  evaluate_own_counselling:
    "Mengisi evaluasi penyelenggaraan konseling atas sesi konseling sendiri",
  record_mental_health_screenings:
    "Kesehatan mental: mencatat dan membaca hasil asesmen kesehatan mental mahasiswa",
  view_mental_health_screening_count:
    "Melihat jumlah mahasiswa yang sudah diasesmen kesehatan mental di seluruh kampus, tanpa nama",
  view_dorm_referrals:
    "Rujukan potensi kesehatan mental dari asrama: melihat penghuni yang ditandai perlu dirujuk ke konselor, dengan pengamatannya",
  share_counselling_data:
    "Publikasi data kesehatan mental: meminta persetujuan mahasiswa, mencatat persetujuan tertulis, mempublikasikan, dan menarik data konseling yang dibagikan",
  answer_own_counselling_sharing:
    "Menyetujui, menolak, dan mencabut persetujuan berbagi data kesehatan mental sendiri",
  view_shared_counselling_data:
    "Data yang dipublikasikan untuk Anda: membaca data konseling mahasiswa yang dipublikasikan konselor untuk peran ini dengan persetujuan mahasiswa, dan jumlah Sesi konseling 30 hari di seluruh kampus, tanpa nama",
  view_counselling_students:
    "Daftar mahasiswa konseling: melihat persetujuan, sesi, jadwal aktif, dan publikasi setiap mahasiswa yang ditangani konselor, dan membuka catatan sesinya yang rahasia",
  close_counselling:
    "Menutup sesi konseling mahasiswa dan membukanya kembali pada Daftar mahasiswa konseling",
  view_counselling_evaluations:
    "Rekap Evaluasi Konseling: melihat hasil evaluasi penyelenggaraan konseling per semester, tanpa nama",
  view_evaluations_of_each_counsellor:
    "Rekap Evaluasi Konseling: melihat rekap setiap konselor, bukan hanya rekap sendiri",
  set_counsellor_duty:
    "Konselor yang bertugas: mengatur hari bertugas setiap konselor",
  view_counsellor_duty:
    "Konselor yang bertugas: melihat hari bertugas setiap konselor",
  view_counselling_calendar:
    "Kalender konseling: melihat jadwal sebulan dalam bentuk kalender",
  view_character_dashboard:
    "Melihat dashboard pembangunan karakter: rekap capaian karakter mahasiswa aktif, tanpa nama",
  view_mentee_dashboard:
    "Melihat dashboard anak asuh: empat aspek penilaian, anak asuh yang perlu perhatian, dan catatan pengasuhan anak asuh sendiri",
  change_coaching_status: "Mengubah status pembinaan karakter dan catatannya",
  manage_announcements: "Mengunggah, mengubah, dan menghapus poster pengumuman",
  view_running_announcements:
    "Melihat poster pengumuman yang sedang tayang di Profil saya",
};

/**
 * Which rows of student data a role sees: all of them, only the students
 * of its own study program, only its own mentees, or only itself.
 */
export type RowRule = "all" | "own_program" | "own_mentees" | "self";

type RoleTabs = { [P in TabbedPageId]?: readonly TabId<P>[] };

/**
 * Whether what each role lists as `pausedActions` is refused for now, and
 * its `pausedTabs` closed. Turned off, all of it is back, with nothing
 * removed.
 */
export const ACTIONS_PAUSED = true;

export interface Role {
  title: string;
  initials: string;
  pages: readonly PageId[];
  /** The page the role lands on after sign-in, when not the first of its menu. */
  firstPage?: PageId;
  /** Those of its pages the role opens only for a student who lives in the dorm. */
  residentPages?: readonly PageId[];
  tabs: RoleTabs;
  actions: readonly Action[];
  /**
   * Of its actions on the floors of the dorms, those the role may do only
   * in the dorm of the room its own student lives in on the day.
   */
  ownDormActions?: readonly Action[];
  /**
   * The religions whose residents the role fills the worship attendance
   * of, for a role that may; every resident when left out.
   */
  worshipReligions?: readonly Religion[];
  /** Whether Asrama opens for the role on a first screen with a card for each part, not on its first tab. */
  opensDormOnCards?: boolean;
  /** Those of its actions refused while `ACTIONS_PAUSED` is on. */
  pausedActions?: readonly Action[];
  /** Those of its paused actions a floor switched on gives back to those who live on it. */
  floorSwitchActions?: readonly Action[];
  /** Those of its tabs closed while its actions are paused. */
  pausedTabs?: RoleTabs;
  /** Those of its paused tabs a floor switched on opens to those who live on it. */
  floorSwitchTabs?: RoleTabs;
  /** The tabs it also has while its student is an active kakak pendamping (Kaping). */
  kapingTabs?: RoleTabs;
  rows: RowRule;
}

const STAFF_PAGES = [
  "dashboard",
  "curriculum",
  "activities",
  "students",
  "mentors",
  "mentoring",
  "assessment",
  "guidance",
  "dorm",
] as const satisfies readonly PageId[];

const ALL_ASSESSMENT = [
  "character",
  "skpm",
  "siku",
  "character_test",
  "fitness",
  "mental_health",
] as const;

const ALL_DORM = [
  "overview",
  "activities",
  "leave",
  "clarification",
  "rooms",
  "companions",
  "cleaning",
  "violations",
  "health",
  "damage",
] as const;

const ALL_DORM_BUT_DAMAGE = ALL_DORM.filter((tab) => tab !== "damage");

/** The staff tabs of the roles that see neither of these two. */
const ALL_DORM_BUT_VIOLATIONS = ALL_DORM_BUT_DAMAGE.filter(
  (tab) => tab !== "violations",
);

const ALL_MENTORS = [
  "groups",
  "mentors",
  "student_survey",
  "replacement",
  "new_cohort",
] as const;

const ALL_MENTORING = ["notes", "meetings", "scores"] as const;

const VIEW_ALL_TABS: RoleTabs = {
  activities: ["ppks", "extra"],
  mentors: ALL_MENTORS,
  mentoring: ALL_MENTORING,
  assessment: ALL_ASSESSMENT,
  guidance: ["character", "discipline", "violation_notes"],
  dorm: ALL_DORM_BUT_VIOLATIONS,
};

/**
 * What every BAM role but Aset & Logistik may do with the dorm activities,
 * and Dashboard asrama.
 */
const BAM_DORM_ACTIVITY_ACTIONS = [
  "view_dorm_dashboard",
  "view_dorm_activities",
  "view_dorm_attendance",
  "count_dorm_attendance",
  "view_floor_commanders",
] as const satisfies readonly Action[];

/** What the BAM roles that record dorm violations may do with them. */
const BAM_VIOLATION_ACTIONS = [
  "view_dorm_violations",
  "record_dorm_violations",
  "remove_dorm_violations",
] as const satisfies readonly Action[];

/** What each of the four BAM - Kerohanian roles may do. */
const KEROHANIAN_ACTIONS = [
  ...BAM_DORM_ACTIVITY_ACTIONS,
  ...BAM_VIOLATION_ACTIONS,
  "fill_worship_attendance",
  "manage_worship_officers",
] as const satisfies readonly Action[];

/** What BAM - BPHK and BAM - KI may do with the clarifications of dorm absences. */
const BAM_CLARIFICATION_ACTIONS = [
  "view_dorm_clarifications",
  "verify_dorm_clarification",
  "open_dorm_clarification_files",
] as const satisfies readonly Action[];

/** What BAM - BPHK may do; BAM - Kabid Sisfo may do all of it too. */
const BPHK_ACTIONS = [
  "view_dorm_rooms",
  "view_dorm_companions",
  "view_dorm_cleaning",
  "view_dorm_cleaning_photos",
  "manage_dorm_cleaning",
  "judge_dorm_cleaning",
  "manage_cleaning_proof_hours",
  "view_dorm_leave",
  "verify_dorm_return",
  "record_dorm_return",
  ...BAM_DORM_ACTIVITY_ACTIONS,
  "edit_dorm_activities",
  "manage_dorm_activities",
  "fill_any_floor",
  ...BAM_CLARIFICATION_ACTIONS,
  ...BAM_VIOLATION_ACTIONS,
  "decide_dorm_violation_appeals",
  "view_dorm_dashboard_names",
  "view_dorm_dashboard_physical",
  "view_dorm_dashboard_physical_names",
  "view_dorm_health_notes",
] as const satisfies readonly Action[];

/**
 * The one list of what each role may open and do. Nothing else decides
 * access. Taken from the prototype's roles.
 */
export const ROLES: Record<RoleId, Role> = {
  head_of_unit: {
    title: "Kepala Unit Pembangunan Karakter",
    initials: "KU",
    pages: [...STAFF_PAGES, "counselling", "announcements", "settings"],
    tabs: {
      ...VIEW_ALL_TABS,
      counselling: ["evaluation", "settings"],
      dorm: ALL_DORM,
      settings: ["users", "new_students", "academic_periods", "proof_files"],
    },
    actions: [
      "manage_users",
      "manage_bam_roles",
      "input_new_students",
      "change_curriculum",
      "manage_activities",
      "set_academic_periods",
      "close_semesters",
      "manage_proof_files",
      "view_dorm_rooms",
      "view_dorm_damage",
      "view_all_dorm_damage",
      "view_dorm_companions",
      "view_dorm_cleaning",
      "view_dorm_cleaning_photos",
      "view_dorm_activities",
      "view_dorm_attendance",
      "view_dorm_leave",
      "view_dorm_clarifications",
      "view_dorm_violations",
      "view_dorm_warning_results",
      "handle_dorm_discipline_proposals",
      "view_dorm_violation_reductions",
      "view_dorm_violation_removals",
      "view_dorm_dashboard",
      "view_dorm_dashboard_names",
      "view_dorm_dashboard_physical",
      "view_dorm_dashboard_physical_names",
      "view_dorm_dashboard_mental",
      "view_student_detail",
      "view_student_room",
      "view_student_character_panels",
      "view_student_fitness_panel",
      "view_student_fitness_notes",
      "view_mentor_groups",
      "view_mentors",
      "view_mentor_evaluations",
      "evaluate_mentors",
      "replace_mentors",
      "manage_survey_periods",
      "view_survey_results",
      "fix_survey_results",
      "view_cohort_assignments",
      "prepare_cohort_assignments",
      "fix_cohort_assignments",
      "view_mentoring_notes",
      "view_mentoring_attendance",
      "view_mentoring_scores",
      "set_mentoring_indicators",
      "view_siku",
      "adjust_siku",
      "decide_siku_additions",
      "upload_skpm",
      "assess_character",
      "set_grade_weights",
      "view_fixed_grades",
      "enter_fitness_scores",
      "view_health_notes",
      "view_health_recap",
      "write_dorm_health_notes",
      "view_dorm_health_notes",
      "change_dorm_health_status",
      "remove_dorm_health_notes",
      "manage_dorm_care_rooms",
      "write_mental_health_marks",
      "view_mental_health_marks",
      "view_mental_health_mark_log",
      "view_mental_health_screening_count",
      "view_shared_counselling_data",
      "view_discipline_records",
      "record_discipline_penalties",
      "follow_up_discipline_penalties",
      "view_violation_notes",
      "write_violation_notes",
      "view_character_dashboard",
      "change_coaching_status",
      "view_counselling_evaluations",
      "view_evaluations_of_each_counsellor",
      "set_counsellor_duty",
      "view_counsellor_duty",
      "manage_announcements",
    ],
    rows: "all",
  },
  director: {
    title: "Direktur / Wakil Direktur",
    initials: "DR",
    pages: STAFF_PAGES,
    tabs: VIEW_ALL_TABS,
    actions: [
      "view_dorm_rooms",
      "view_dorm_companions",
      "view_dorm_cleaning",
      "view_dorm_cleaning_photos",
      "view_dorm_activities",
      "view_dorm_attendance",
      "view_dorm_leave",
      "view_dorm_clarifications",
      "view_dorm_dashboard",
      "view_dorm_dashboard_names",
      "view_dorm_dashboard_physical",
      "view_dorm_dashboard_mental",
      "view_student_detail",
      "view_student_character_panels",
      "view_student_fitness_panel",
      "view_mentor_groups",
      "view_mentors",
      "view_mentor_evaluations",
      "view_survey_results",
      "view_cohort_assignments",
      "view_mentoring_notes",
      "view_mentoring_attendance",
      "view_mentoring_scores",
      "view_siku",
      "view_fixed_grades",
      "view_dorm_health_numbers",
      "view_mental_health_screening_count",
      "view_shared_counselling_data",
      "view_discipline_records",
      "view_violation_notes",
      "view_character_dashboard",
    ],
    rows: "all",
  },
  head_of_program: {
    title: "Ketua Program Studi",
    initials: "KP",
    pages: STAFF_PAGES,
    tabs: VIEW_ALL_TABS,
    actions: [
      "view_dorm_rooms",
      "view_dorm_companions",
      "view_dorm_cleaning",
      "view_dorm_cleaning_photos",
      "view_dorm_activities",
      "view_dorm_attendance",
      "view_dorm_leave",
      "view_dorm_clarifications",
      "view_dorm_dashboard",
      "view_dorm_dashboard_names",
      "view_dorm_dashboard_physical",
      "view_dorm_dashboard_mental",
      "view_student_detail",
      "view_student_character_panels",
      "view_student_fitness_panel",
      "view_mentor_groups",
      "view_mentors",
      "view_mentor_evaluations",
      "view_survey_results",
      "view_cohort_assignments",
      "view_mentoring_notes",
      "view_mentoring_attendance",
      "view_mentoring_scores",
      "view_siku",
      "view_fixed_grades",
      "view_dorm_health_numbers",
      "view_mental_health_screening_count",
      "view_shared_counselling_data",
      "view_discipline_records",
      "view_violation_notes",
      "view_character_dashboard",
    ],
    rows: "own_program",
  },
  mentor: {
    title: "Pengasuh",
    initials: "PG",
    pages: [
      "dashboard",
      "curriculum",
      "activities",
      "mentoring",
      "assessment",
      "guidance",
      "dorm",
    ],
    tabs: {
      activities: ["ppks", "extra"],
      mentoring: ALL_MENTORING,
      dorm: ["health"],
      assessment: ALL_ASSESSMENT,
      guidance: ["character", "discipline"],
    },
    actions: [
      "view_student_detail",
      "view_student_character_panels",
      "view_student_fitness_panel",
      "view_student_fitness_notes",
      "view_mentoring_notes",
      "write_mentoring_notes",
      "view_mentoring_attendance",
      "fill_mentoring_attendance",
      "view_mentoring_scores",
      "give_mentoring_scores",
      "view_siku",
      "view_fixed_grades",
      "view_health_notes",
      "view_dorm_health_notes",
      "view_mental_health_marks",
      "view_mental_health_screening_count",
      "view_shared_counselling_data",
      "view_discipline_records",
      "change_coaching_status",
      "view_mentee_dashboard",
    ],
    rows: "own_mentees",
  },
  student: {
    title: "Mahasiswa",
    initials: "MH",
    pages: ["profile", "activities", "assessment", "counselling", "dorm"],
    residentPages: ["dorm"],
    tabs: {
      assessment: ["siku"],
      dorm: ["activities", "leave", "cleaning", "violations", "damage"],
    },
    actions: [
      "view_own_profile",
      "view_dorm_damage",
      "report_dorm_damage",
      "view_own_character_achievement",
      "view_own_character_grade",
      "view_own_discipline_penalties",
      "view_own_coaching",
      "view_own_mentoring_notes",
      "view_own_physical_health",
      "view_own_mental_health",
      "send_attendance_photo",
      "view_own_dorm_activities",
      "view_own_dorm_attendance",
      "fill_floor_attendance",
      "fill_switched_floor_attendance",
      "see_own_floor_reasons",
      "fill_worship_duty",
      "fill_meal_duty",
      "stand_dorm_guard",
      "ask_dorm_leave",
      "report_dorm_return",
      "ask_dorm_clarification",
      "view_own_kaping_schedule",
      "view_own_dorm_cleaning",
      "send_dorm_cleaning_proof",
      "send_switched_cleaning_proof",
      "view_own_dorm_violations",
      "appeal_own_dorm_violation",
      "view_own_siku",
      "ask_siku_addition",
      "answer_own_counselling_consent",
      "register_own_counselling",
      "view_own_counselling_sessions",
      "evaluate_own_counselling",
      "answer_own_counselling_sharing",
      "answer_own_survey",
      "view_running_announcements",
    ],
    opensDormOnCards: true,
    // Attendance is taken on the BAM web for now, so its parts here wait.
    // Pembersihan asrama waits too, until the BAM starts it in MEDALI.
    pausedActions: [
      "view_own_dorm_attendance",
      "ask_dorm_clarification",
      "fill_floor_attendance",
      "see_own_floor_reasons",
      "view_own_dorm_cleaning",
      "send_dorm_cleaning_proof",
    ],
    floorSwitchActions: [
      "view_own_dorm_attendance",
      "fill_floor_attendance",
      "view_own_dorm_cleaning",
      "send_dorm_cleaning_proof",
    ],
    pausedTabs: { dorm: ["cleaning"] },
    floorSwitchTabs: { dorm: ["cleaning"] },
    kapingTabs: { dorm: ["kaping"] },
    rows: "self",
  },
  dorm_manager: {
    title: "Pengelola Asrama",
    initials: "PA",
    pages: ["tasks", "dorm", "settings"],
    tabs: {
      dorm: [...ALL_DORM, "kaping"],
      settings: ["new_students", "bam_roles"],
    },
    actions: [
      "manage_bam_roles",
      "input_new_students",
      "view_dorm_rooms",
      "view_dorm_damage",
      "view_all_dorm_damage",
      "manage_dorm_rooms",
      "set_dorm_residents",
      "view_dorm_companions",
      "manage_dorm_companions",
      "view_kaping_schedule",
      "view_dorm_cleaning",
      "view_dorm_cleaning_photos",
      "manage_dorm_cleaning",
      "validate_dorm_cleaning",
      "view_dorm_activities",
      "manage_dorm_activities",
      "edit_dorm_activities",
      "view_dorm_attendance",
      "view_floor_commanders",
      "open_floor_attendance",
      "change_floor_commanders",
      "appoint_dorm_guard",
      "fill_any_floor",
      "fill_worship_attendance",
      "manage_worship_officers",
      "fill_meal_attendance",
      "manage_meal_officers",
      "report_all_floors",
      "see_floor_reasons",
      "view_dorm_leave",
      "decide_dorm_leave",
      "validate_dorm_return",
      "record_dorm_return",
      "view_dorm_clarifications",
      "decide_dorm_clarification",
      "open_dorm_clarification_files",
      "view_dorm_violations",
      "issue_dorm_warning_letters",
      "view_dorm_warning_results",
      "reduce_dorm_violations",
      "close_dorm_follow_ups",
      "view_dorm_violation_reductions",
      "view_dorm_violation_removals",
      "view_dorm_dashboard",
      "view_dorm_dashboard_names",
      "view_dorm_dashboard_physical",
      "view_dorm_dashboard_physical_names",
      "view_dorm_health_notes",
      "change_dorm_health_status",
      "remove_dorm_health_notes",
      "manage_dorm_care_rooms",
      "view_mental_health_marks",
    ],
    rows: "all",
  },
  bam_bphk: {
    title: "BAM - BPHK",
    initials: "BA",
    pages: ["dorm"],
    tabs: { dorm: ALL_DORM_BUT_DAMAGE },
    actions: BPHK_ACTIONS,
    rows: "all",
  },
  bam_kabid_sisfo: {
    title: "BAM - Kabid Sisfo",
    initials: "BI",
    pages: ["dorm"],
    tabs: { dorm: [...ALL_DORM, "kaping"] },
    actions: [
      ...BPHK_ACTIONS,
      "view_kaping_schedule",
      "manage_kaping_schedule",
      "view_dorm_damage",
      "view_all_dorm_damage",
      "cancel_any_dorm_damage",
      "extend_dorm_leave",
      "open_floor_attendance",
      "change_floor_commanders",
      "appoint_dorm_guard",
      "erase_dorm_activities",
      "manage_dorm_violation_types",
      "schedule_dorm_violation_proposals",
      "remove_any_dorm_violations",
      "upload_dorm_violation_files",
      "close_dorm_follow_ups",
      "fill_worship_attendance",
      "manage_worship_officers",
      "fill_meal_attendance",
      "manage_meal_officers",
      "report_all_floors",
      "see_floor_reasons",
    ],
    rows: "all",
  },
  bam_kordum: {
    title: "BAM - Kordum",
    initials: "BD",
    pages: ["dorm"],
    tabs: { dorm: ["overview", "activities"] },
    actions: [
      ...BAM_DORM_ACTIVITY_ACTIONS,
      "change_floor_commanders",
      "appoint_dorm_guard",
      "fill_any_floor",
      "report_all_floors",
      "see_floor_reasons",
    ],
    ownDormActions: [
      "change_floor_commanders",
      "fill_any_floor",
      "report_all_floors",
      "see_floor_reasons",
    ],
    rows: "all",
  },
  bam_compliance: {
    title: "BAM - KI",
    initials: "BK",
    pages: ["dorm"],
    tabs: {
      dorm: [
        "overview",
        "activities",
        "leave",
        "clarification",
        "kaping",
        "violations",
      ],
    },
    actions: [
      ...BAM_DORM_ACTIVITY_ACTIONS,
      "view_kaping_schedule",
      "review_dorm_leave",
      "extend_dorm_leave",
      "check_dorm_return",
      ...BAM_CLARIFICATION_ACTIONS,
      ...BAM_VIOLATION_ACTIONS,
      "decide_dorm_violation_appeals",
      "manage_dorm_violation_types",
      "schedule_dorm_violation_proposals",
      "remove_any_dorm_violations",
      "upload_dorm_violation_files",
      "close_dorm_follow_ups",
    ],
    rows: "all",
  },
  bam_household: {
    title: "BAM - Kerumahtanggaan",
    initials: "BR",
    pages: ["dorm"],
    tabs: { dorm: ["overview", "activities", "rooms", "cleaning"] },
    actions: [
      "view_dorm_rooms",
      "manage_dorm_rooms",
      "view_dorm_cleaning",
      "view_dorm_cleaning_photos",
      "manage_dorm_cleaning",
      "judge_dorm_cleaning",
      ...BAM_DORM_ACTIVITY_ACTIONS,
    ],
    rows: "all",
  },
  bam_spiritual: {
    title: "BAM - Kerohanian Islam",
    initials: "BH",
    pages: ["dorm"],
    tabs: { dorm: ["overview", "activities", "violations"] },
    actions: [...KEROHANIAN_ACTIONS, "see_floor_reasons"],
    worshipReligions: ["islam"],
    rows: "all",
  },
  bam_spiritual_protestant: {
    title: "BAM - Kerohanian Kristen Protestan",
    initials: "BT",
    pages: ["dorm"],
    tabs: { dorm: ["overview", "activities", "violations"] },
    actions: KEROHANIAN_ACTIONS,
    worshipReligions: ["protestant"],
    rows: "all",
  },
  bam_spiritual_catholic: {
    title: "BAM - Kerohanian Kristen Katolik",
    initials: "BL",
    pages: ["dorm"],
    tabs: { dorm: ["overview", "activities", "violations"] },
    actions: KEROHANIAN_ACTIONS,
    worshipReligions: ["catholic"],
    rows: "all",
  },
  bam_spiritual_hindu_buddhist: {
    title: "BAM - Kerohanian Hindu-Buddha",
    initials: "BU",
    pages: ["dorm"],
    tabs: { dorm: ["overview", "activities", "violations"] },
    actions: KEROHANIAN_ACTIONS,
    worshipReligions: ["hindu", "buddhist", "confucian"],
    rows: "all",
  },
  bam_catering: {
    title: "BAM - Konsumsi",
    initials: "BS",
    pages: ["dorm"],
    tabs: { dorm: ["overview", "activities", "violations"] },
    actions: [
      ...BAM_DORM_ACTIVITY_ACTIONS,
      ...BAM_VIOLATION_ACTIONS,
      "fill_meal_attendance",
      "manage_meal_officers",
    ],
    rows: "all",
  },
  bam_arts_sports: {
    title: "BAM - Senipora",
    initials: "BP",
    pages: ["dorm"],
    tabs: { dorm: ["overview", "activities", "violations"] },
    actions: [...BAM_DORM_ACTIVITY_ACTIONS, ...BAM_VIOLATION_ACTIONS],
    rows: "all",
  },
  bam_health: {
    title: "BAM - Kesehatan",
    initials: "BE",
    pages: ["dorm"],
    tabs: { dorm: ["overview", "activities", "leave", "violations", "health"] },
    actions: [
      ...BAM_DORM_ACTIVITY_ACTIONS,
      "review_sick_dorm_leave",
      "extend_sick_dorm_leave",
      ...BAM_VIOLATION_ACTIONS,
      "view_dorm_dashboard_physical",
      "view_dorm_dashboard_physical_names",
      "write_dorm_health_notes",
      "view_dorm_health_notes",
      "change_dorm_health_status",
      "remove_dorm_health_notes",
      "write_mental_health_marks",
      "view_mental_health_marks",
      "see_floor_reasons",
    ],
    rows: "all",
  },
  bam_asset: {
    title: "BAM - Aset & Logistik",
    initials: "BG",
    pages: ["dorm"],
    tabs: { dorm: ["damage"] },
    // So a student keeps their own Asrama screen of cards.
    opensDormOnCards: true,
    actions: ["view_dorm_damage", "repair_dorm_damage"],
    rows: "all",
  },
  upk_staff: {
    title: "Pegawai UPK",
    initials: "PU",
    pages: ["curriculum", "activities", "mentors", "announcements", "settings"],
    tabs: {
      activities: ["verification", "ppks", "extra"],
      mentors: ALL_MENTORS,
      settings: ["new_students"],
    },
    actions: [
      "input_new_students",
      "change_curriculum",
      "manage_activities",
      "verify_attendance",
      "remove_validated_attendance_photos",
      "view_mentor_groups",
      "view_mentors",
      "view_mentor_evaluations",
      "view_survey_results",
      "view_cohort_assignments",
      "prepare_cohort_assignments",
      "manage_announcements",
    ],
    rows: "all",
  },
  counsellor: {
    title: "Konselor",
    initials: "KS",
    pages: ["assessment", "counselling"],
    tabs: {
      assessment: ["mental_health"],
      counselling: [
        "tasks",
        "calendar",
        "students",
        "published",
        "evaluation",
        "settings",
      ],
    },
    actions: [
      "manage_counselling_consent",
      "manage_counselling_schedules",
      "keep_counselling_sessions",
      "record_mental_health_screenings",
      "view_dorm_referrals",
      "share_counselling_data",
      "view_counselling_students",
      "close_counselling",
      "view_counselling_evaluations",
      "view_counsellor_duty",
      "view_counselling_calendar",
    ],
    rows: "all",
  },
  discipline_officer: {
    title: "Pembina Disiplin Mahasiswa",
    initials: "PD",
    pages: ["guidance"],
    tabs: { guidance: ["discipline", "violation_notes"] },
    actions: [
      "view_discipline_records",
      "record_discipline_penalties",
      "follow_up_discipline_penalties",
      "assign_counselling_from_penalty",
      "view_violation_notes",
      "write_violation_notes",
    ],
    rows: "all",
  },
  assessor: {
    title: "Penilai Mahasiswa",
    initials: "PN",
    pages: ["assessment", "activities"],
    firstPage: "assessment",
    tabs: {
      activities: ["clarification"],
      assessment: ["character", "skpm", "siku", "character_test", "fitness"],
    },
    actions: [
      "decide_activity_clarifications",
      "remove_accepted_clarification_files",
      "view_siku",
      "adjust_siku",
      "decide_siku_additions",
      "upload_skpm",
      "assess_character",
      "call_counselling_from_assessment",
      "view_fixed_grades",
      "enter_fitness_scores",
      "view_health_notes",
      "view_student_character_panels",
    ],
    rows: "all",
  },
};
