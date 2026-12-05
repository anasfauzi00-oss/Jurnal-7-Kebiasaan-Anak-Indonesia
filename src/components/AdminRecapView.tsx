import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  KeyRound,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ACTIVE_DATABASE_INFO, type AdminRecord } from '../lib/firebase';
import rtdbRulesRaw from '../../database.rules.json?raw';
import type {
  AgamaMode,
  DailySortOption,
  JournalEntry,
  ModalEntrySortOption,
  RegisteredStudent,
  StudentProfile,
  StudentRecapRow,
} from '../types/journal';
import {
  buildRegisteredStudentsTemplateBuffer,
  parseStudentsExcelOrCsvFile,
  type ExcelStudentImportResult,
} from '../utils/excelStudentImport';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  SCHOOL_NAME,
  aggregateStudentRecaps,
  buildDetailedDailyRecaps,
  buildRegisteredStudentDocId,
  buildStudentCredentialVariants,
  buildStudentLinkUrl,
  computeHabitStatus,
  exportRecapToCsv,
  formatIndonesianDate,
  formatIndonesianDateWithDay,
  hashStudentPin,
  mergeStudentsWithRegistered,
  sortEntriesList,
  validateNewAdminInput,
  validateRegisteredStudentInput,
} from '../utils/journalLogic';

interface AdminRecapViewProps {
  students: StudentProfile[];
  entries: JournalEntry[];
  registeredStudents: RegisteredStudent[];
  isCloudMode: boolean;
  isAdminUser: boolean;
  userEmail: string | null;
  userUid?: string | null;
  loading: boolean;
  adminSyncError?: string | null;
  onRefreshCloud: () => void;
  demoStudents: StudentProfile[];
  demoEntries: JournalEntry[];
  adminRecords?: AdminRecord[];
  onAddAdmin?: (record: AdminRecord) => Promise<void>;
  onRemoveAdmin?: (uid: string) => Promise<void>;
  onSaveRegisteredStudent: (student: RegisteredStudent, credentialIds?: string[]) => Promise<void> | void;
  onImportRegisteredStudentsBatch: (
    students: RegisteredStudent[],
    credentialIdsByRecordId?: Record<string, string[]>
  ) => Promise<void> | void;
  onDeleteRegisteredStudent: (id: string) => Promise<void> | void;
  onDeleteAllRegisteredStudents?: (ids: string[]) => Promise<void> | void;
  onDeleteJournalEntry?: (entry: JournalEntry) => Promise<void> | void;
  onPreviewStudentLink?: () => void;
}

export function AdminRecapView({
  students,
  entries,
  registeredStudents,
  isCloudMode,
  isAdminUser,
  userEmail,
  userUid,
  loading,
  adminSyncError = null,
  onRefreshCloud,
  demoStudents,
  demoEntries,
  adminRecords = [],
  onAddAdmin,
  onRemoveAdmin,
  onSaveRegisteredStudent,
  onImportRegisteredStudentsBatch,
  onDeleteRegisteredStudent,
  onDeleteAllRegisteredStudents,
  onDeleteJournalEntry,
  onPreviewStudentLink,
}: AdminRecapViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [studentUidFilter, setStudentUidFilter] = useState('SEMUA');
  const [kelasFilter, setKelasFilter] = useState('SEMUA');
  const [tanggalDari, setTanggalDari] = useState('');
  const [tanggalSampai, setTanggalSampai] = useState('');
  const [reportViewMode, setReportViewMode] = useState<'rinci_harian' | 'ringkasan_anak'>(
    'rinci_harian'
  );
  const [dailySortBy, setDailySortBy] = useState<DailySortOption>('tanggal_desc');
  const [summarySortBy, setSummarySortBy] = useState<
    'kelas_nama' | 'nama_asc' | 'hari_desc' | 'skor_desc' | 'skor_asc'
  >('kelas_nama');
  const [expandedStudentUids, setExpandedStudentUids] = useState<Record<string, boolean>>({});
  const [selectedStudentUid, setSelectedStudentUid] = useState<string | null>(null);
  const [modalSortBy, setModalSortBy] = useState<ModalEntrySortOption>('tanggal_desc');
  const [previewSampleInNonAdmin, setPreviewSampleInNonAdmin] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [adminFormMsg, setAdminFormMsg] = useState<string | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);

  // Student registration form state
  const [regNama, setRegNama] = useState('');
  const [regKelas, setRegKelas] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAgamaMode, setRegAgamaMode] = useState<AgamaMode>('islam');
  const [regAgamaLabel, setRegAgamaLabel] = useState('Islam');
  const [regFormMsg, setRegFormMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingStudentReg, setSavingStudentReg] = useState(false);
  const [copiedStudentLink, setCopiedStudentLink] = useState(false);
  const [copiedStudentWa, setCopiedStudentWa] = useState(false);
  const [copiedRtdbRules, setCopiedRtdbRules] = useState(false);

  // Excel import state
  const [excelFileName, setExcelFileName] = useState<string | null>(null);
  const [excelPreview, setExcelPreview] = useState<ExcelStudentImportResult | null>(null);
  const [parsingExcel, setParsingExcel] = useState(false);
  const [importingExcel, setImportingExcel] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  // Delete journal entry & delete-all registered students confirmation state
  const [entryToDelete, setEntryToDelete] = useState<JournalEntry | null>(null);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);
  const [reportActionMsg, setReportActionMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmDeleteAllStudents, setConfirmDeleteAllStudents] = useState(false);
  const [deletingAllStudents, setDeletingAllStudents] = useState(false);

  const studentLinkUrl = useMemo(
    () =>
      buildStudentLinkUrl(
        typeof window !== 'undefined' ? window.location.origin : 'https://jurnal-7-kebiasaan.web.app'
      ),
    []
  );

  const isBootstrappedAdmin = isCloudMode && userEmail === ADMIN_BOOTSTRAP_EMAIL;

  const showRestrictedNotice = isCloudMode && !isAdminUser && !previewSampleInNonAdmin;
  const activeStudents = showRestrictedNotice ? [] : isCloudMode && !isAdminUser ? demoStudents : students;
  const activeEntries = showRestrictedNotice ? [] : isCloudMode && !isAdminUser ? demoEntries : entries;
  const activeRegisteredStudents = showRestrictedNotice ? [] : registeredStudents;

  const mergedStudents = useMemo(
    () => mergeStudentsWithRegistered(activeStudents, activeRegisteredStudents),
    [activeStudents, activeRegisteredStudents]
  );

  const studentFilterOptions = useMemo(
    () =>
      [...mergedStudents].sort((a, b) => {
        if (a.kelas !== b.kelas) return a.kelas.localeCompare(b.kelas);
        return a.nama.localeCompare(b.nama);
      }),
    [mergedStudents]
  );

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of mergedStudents) {
      if (s.kelas) set.add(s.kelas);
    }
    for (const e of activeEntries) {
      if (e.studentKelas) set.add(e.studentKelas);
    }
    return ['SEMUA', ...Array.from(set).sort()];
  }, [mergedStudents, activeEntries]);

  const recapRows = useMemo(() => {
    const rows = aggregateStudentRecaps(mergedStudents, activeEntries, {
      kelasFilter,
      searchQuery,
      studentUidFilter,
      tanggalDari,
      tanggalSampai,
    });
    return [...rows].sort((a, b) => {
      if (summarySortBy === 'nama_asc') {
        return a.student.nama.localeCompare(b.student.nama);
      }
      if (summarySortBy === 'hari_desc') {
        const d = b.totalHari - a.totalHari;
        return d !== 0 ? d : a.student.nama.localeCompare(b.student.nama);
      }
      if (summarySortBy === 'skor_desc') {
        const s = b.rataRataKebiasaan - a.rataRataKebiasaan;
        return s !== 0 ? s : b.totalHari - a.totalHari;
      }
      if (summarySortBy === 'skor_asc') {
        const s = a.rataRataKebiasaan - b.rataRataKebiasaan;
        return s !== 0 ? s : a.student.nama.localeCompare(b.student.nama);
      }
      if (a.student.kelas !== b.student.kelas) {
        return a.student.kelas.localeCompare(b.student.kelas);
      }
      return a.student.nama.localeCompare(b.student.nama);
    });
  }, [
    mergedStudents,
    activeEntries,
    kelasFilter,
    searchQuery,
    studentUidFilter,
    tanggalDari,
    tanggalSampai,
    summarySortBy,
  ]);

  const detailedDailyRows = useMemo(
    () =>
      buildDetailedDailyRecaps(mergedStudents, activeEntries, {
        kelasFilter,
        searchQuery,
        studentUidFilter,
        tanggalDari,
        tanggalSampai,
        sortBy: dailySortBy,
      }),
    [mergedStudents, activeEntries, kelasFilter, searchQuery, studentUidFilter, tanggalDari, tanggalSampai, dailySortBy]
  );

  const studentsWithoutEntries = useMemo(
    () => recapRows.filter((r) => r.totalHari === 0),
    [recapRows]
  );

  const kpis = useMemo(() => {
    const totalSiswa = recapRows.length;
    const totalJurnal = detailedDailyRows.length;
    const avgSkor =
      totalSiswa > 0
        ? (
            recapRows.reduce((sum, r) => sum + r.rataRataKebiasaan, 0) / totalSiswa
          ).toFixed(1)
        : '0.0';
    const penuh7 = recapRows.filter(
      (r) => r.latestEntry && computeHabitStatus(r.latestEntry).completedCount === 7
    ).length;
    return { totalSiswa, totalJurnal, avgSkor, penuh7 };
  }, [recapRows, detailedDailyRows]);

  const selectedRow: StudentRecapRow | null = useMemo(() => {
    if (!selectedStudentUid) return null;
    const inRecaps = recapRows.find((r) => r.student.uid === selectedStudentUid);
    if (inRecaps) return inRecaps;
    const fallback = aggregateStudentRecaps(mergedStudents, activeEntries, {
      studentUidFilter: selectedStudentUid,
    });
    return fallback[0] ?? null;
  }, [recapRows, selectedStudentUid, mergedStudents, activeEntries]);

  const sortedModalEntries = useMemo(() => {
    if (!selectedRow) return [];
    return sortEntriesList(selectedRow.entries, modalSortBy);
  }, [selectedRow, modalSortBy]);

  const handleExportCsv = () => {
    const entriesToExport = detailedDailyRows.map((r) => r.entry);
    const csv = exportRecapToCsv(
      mergedStudents,
      entriesToExport,
      { preserveOrder: true }
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-rinci-7-kebiasaan-smpn1-kemangkon-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSingleStudentCsv = (row: StudentRecapRow) => {
    const sorted = sortEntriesList(row.entries, modalSortBy);
    const csv = exportRecapToCsv([row.student], sorted, { preserveOrder: true });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = row.student.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.download = `rekap-${safeName}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleExpandStudent = (uid: string) => {
    setExpandedStudentUids((prev) => ({ ...prev, [uid]: !prev[uid] }));
  };

  return (
    <div className="space-y-6">
      {/* Header / Kop Laporan */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-teal-800">
            {SCHOOL_NAME}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
            Rekap Laporan 7 Kebiasaan Per Anak
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isCloudMode && isAdminUser
              ? `Terhubung sebagai Admin (${userEmail}) · Sinkronisasi real-time (${
                  ACTIVE_DATABASE_INFO.mode === 'rtdb'
                    ? 'Firebase Realtime Database'
                    : 'Firebase Firestore'
                })`
              : isCloudMode
              ? `Masuk sebagai siswa (${userEmail}) · Hak akses rekap sekolah khusus akun Guru/Admin`
              : 'Mode Pratinjau Sekolah (Contoh rekap 6 siswa & entri lokal Anda saat ini)'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {isCloudMode && isAdminUser && (
            <>
              <a
                href={ACTIVE_DATABASE_INFO.consoleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-xl transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Buka Firebase Console</span>
              </a>
              <button
                type="button"
                onClick={onRefreshCloud}
                disabled={loading}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Muat Ulang</span>
              </button>
            </>
          )}
          {!showRestrictedNotice && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={recapRows.length === 0}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cetak Laporan</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Non-admin restriction guard when logged in as regular student */}
      {showRestrictedNotice ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-slate-900">
                Akses Rekap Sekolah Khusus Guru / Admin
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Demi privasi siswa, data seluruh anak dari database hanya dapat dibuka oleh akun Admin (
                <span className="font-mono text-xs">{ADMIN_BOOTSTRAP_EMAIL}</span> atau guru terdaftar).
                Siswa dapat melihat catatannya sendiri melalui menu <strong>Riwayat Saya</strong>.
              </p>
              {userUid && (
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-600">UID Akun Anda:</span>
                  <code className="text-xs font-mono bg-slate-100 px-2.5 py-1 rounded-lg text-slate-800">
                    {userUid}
                  </code>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(userUid);
                        setCopiedUid(true);
                        setTimeout(() => setCopiedUid(false), 2000);
                      } catch {
                        // ignore
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    {copiedUid ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{copiedUid ? 'Disalin' : 'Salin UID'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPreviewSampleInNonAdmin(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            <span>Lihat Contoh Tampilan Rekap Admin (Data Simulasi)</span>
          </button>
        </div>
      ) : (
        <>
          {/* Link Khusus Siswa Card */}
          <section
            aria-label="Bagikan Link Khusus Siswa"
            className="no-print bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-teal-800 shrink-0" aria-hidden="true" />
                  <span>Link Khusus Siswa (Tampilan Awal Khusus Siswa)</span>
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Bagikan tautan ini ke siswa. Saat dibuka siswa, halaman awal hanya menampilkan portal login siswa (tanpa menu Admin), dan seluruh data tetap masuk ke Rekap Admin ini.
                </p>
              </div>
              {onPreviewStudentLink && (
                <button
                  type="button"
                  onClick={onPreviewStudentLink}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pratinjau Tampilan Siswa</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <input
                type="text"
                readOnly
                aria-label="URL khusus siswa"
                value={studentLinkUrl}
                className="flex-1 min-h-[42px] px-3.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(studentLinkUrl);
                    setCopiedStudentLink(true);
                    setTimeout(() => setCopiedStudentLink(false), 2500);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[42px] text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
              >
                {copiedStudentLink ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{copiedStudentLink ? 'Link Disalin' : 'Salin Link Siswa'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const msg = `Assalamu'alaikum / Salam Sejahtera anak-anak ${SCHOOL_NAME}.\nSilakan isi Jurnal 7 Kebiasaan Anak Indonesia Hebat setiap hari lewat HP melalui link khusus siswa berikut:\n${studentLinkUrl}\n\nMasuk menggunakan Username/NISN & PIN atau email Google / belajar.id yang sudah didaftarkan Guru Admin.`;
                  try {
                    await navigator.clipboard.writeText(msg);
                    setCopiedStudentWa(true);
                    setTimeout(() => setCopiedStudentWa(false), 2500);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[42px] text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
              >
                {copiedStudentWa ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{copiedStudentWa ? 'Pesan WA Disalin' : 'Salin Pesan WA'}</span>
              </button>
            </div>
          </section>

          {adminSyncError && isCloudMode && isAdminUser && (
            <div
              role="alert"
              className="no-print bg-red-50 border border-red-200 rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-red-900">
                  Sinkronisasi Jurnal Terkendala Izin Database ({ACTIVE_DATABASE_INFO.mode === 'rtdb' ? 'Realtime Database Rules' : 'Firestore Rules'})
                </h2>
                <p className="text-xs text-red-800 leading-relaxed">
                  {ACTIVE_DATABASE_INFO.mode === 'rtdb'
                    ? 'Aturan Realtime Database di Firebase Console belum memuat node pin_journal_entries terbaru. Salin aturan terbaru di bawah, tempel di Firebase Console > Realtime Database > tab Rules, lalu klik Publish agar jurnal siswa masuk ke Rekap Admin.'
                    : `Terjadi kendala izin database: ${adminSyncError}`}
                </p>
              </div>
              {ACTIVE_DATABASE_INFO.mode === 'rtdb' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(rtdbRulesRaw);
                        setCopiedRtdbRules(true);
                        setTimeout(() => setCopiedRtdbRules(false), 2500);
                      } catch {
                        // ignore
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-xl transition-colors"
                  >
                    {copiedRtdbRules ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{copiedRtdbRules ? 'Aturan RTDB Disalin!' : 'Salin Rules RTDB (database.rules.json)'}</span>
                  </button>
                  <a
                    href={`${ACTIVE_DATABASE_INFO.consoleUrl}/rules`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-red-900 bg-white border border-red-300 hover:bg-red-100 rounded-xl transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Buka Tab Rules di Firebase Console</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {/* 4-column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Total Siswa</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {kpis.totalSiswa}
              </p>
              <p className="text-xs text-slate-500 mt-1">Anak terdata</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Laporan Masuk</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {kpis.totalJurnal}
              </p>
              <p className="text-xs text-slate-500 mt-1">Hari jurnal tercatat</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Rata-Rata Kebiasaan</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-teal-800 mt-1">
                {kpis.avgSkor} / 7
              </p>
              <p className="text-xs text-slate-500 mt-1">Skor harian per anak</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Tuntas 7/7 Kebiasaan</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {kpis.penuh7}
              </p>
              <p className="text-xs text-slate-500 mt-1">Siswa di jurnal terbaru</p>
            </div>
          </div>

          {/* Filters & Sortir Per Hari */}
          <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Cari nama siswa, kelas, NISN, atau kegiatan"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama siswa, kelas, NISN, atau kegiatan..."
                  className="w-full min-h-[42px] pl-10 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="md:col-span-4">
                <select
                  aria-label="Pilih siswa"
                  value={studentUidFilter}
                  onChange={(e) => setStudentUidFilter(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  <option value="SEMUA">Semua Siswa ({mergedStudents.length})</option>
                  {studentFilterOptions.map((s) => (
                    <option key={s.uid} value={s.uid}>
                      {s.kelas} · {s.nama} {s.nisn && s.nisn !== '-' ? `(${s.nisn})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  aria-label="Filter kelas"
                  value={kelasFilter}
                  onChange={(e) => setKelasFilter(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  {availableClasses.map((kls) => (
                    <option key={kls} value={kls}>
                      {kls === 'SEMUA' ? 'Semua Kelas' : `Kelas ${kls}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-3">
                <label htmlFor="filter-dari-tanggal" className="block text-xs font-medium text-slate-600 mb-1">
                  Dari Tanggal
                </label>
                <input
                  id="filter-dari-tanggal"
                  type="date"
                  aria-label="Dari tanggal"
                  value={tanggalDari}
                  onChange={(e) => setTanggalDari(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="lg:col-span-3">
                <label htmlFor="filter-sampai-tanggal" className="block text-xs font-medium text-slate-600 mb-1">
                  Sampai Tanggal
                </label>
                <input
                  id="filter-sampai-tanggal"
                  type="date"
                  aria-label="Sampai tanggal"
                  value={tanggalSampai}
                  onChange={(e) => setTanggalSampai(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="lg:col-span-4">
                <label htmlFor="sort-rekap-select" className="block text-xs font-medium text-slate-600 mb-1">
                  {reportViewMode === 'rinci_harian' ? 'Sortir / Urutkan Per Hari' : 'Urutkan Daftar Siswa'}
                </label>
                {reportViewMode === 'rinci_harian' ? (
                  <select
                    id="sort-rekap-select"
                    aria-label="Sortir per hari"
                    value={dailySortBy}
                    onChange={(e) => setDailySortBy(e.target.value as DailySortOption)}
                    className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                  >
                    <option value="tanggal_desc">Hari Terbaru → Terlama</option>
                    <option value="tanggal_asc">Hari Terlama → Terbaru</option>
                    <option value="siswa_asc">Per Anak (Nama A–Z, Hari Terbaru)</option>
                    <option value="kelas_asc">Per Kelas &amp; Nama (Hari Terbaru)</option>
                    <option value="skor_desc">Skor Kebiasaan Tertinggi</option>
                    <option value="skor_asc">Skor Kebiasaan Terendah</option>
                  </select>
                ) : (
                  <select
                    id="sort-rekap-select"
                    aria-label="Urutkan ringkasan siswa"
                    value={summarySortBy}
                    onChange={(e) =>
                      setSummarySortBy(
                        e.target.value as 'kelas_nama' | 'nama_asc' | 'hari_desc' | 'skor_desc' | 'skor_asc'
                      )
                    }
                    className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                  >
                    <option value="kelas_nama">Kelas &amp; Nama A–Z</option>
                    <option value="nama_asc">Nama Siswa A–Z</option>
                    <option value="hari_desc">Hari Terisi Terbanyak</option>
                    <option value="skor_desc">Skor Rata-Rata Tertinggi</option>
                    <option value="skor_asc">Skor Rata-Rata Terendah</option>
                  </select>
                )}
              </div>

              <div className="lg:col-span-2">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStudentUidFilter('SEMUA');
                    setKelasFilter('SEMUA');
                    setTanggalDari('');
                    setTanggalSampai('');
                    setDailySortBy('tanggal_desc');
                    setSummarySortBy('kelas_nama');
                  }}
                  className="w-full min-h-[42px] px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
                >
                  Reset Filter
                </button>
              </div>
            </div>
          </div>

          {/* Segmented Mode Switcher + Summary Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Tampilan laporan admin"
              className="no-print inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={reportViewMode === 'rinci_harian'}
                onClick={() => setReportViewMode('rinci_harian')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  reportViewMode === 'rinci_harian'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rekap Rinci Per Anak (Per Hari)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={reportViewMode === 'ringkasan_anak'}
                onClick={() => setReportViewMode('ringkasan_anak')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  reportViewMode === 'ringkasan_anak'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ringkasan Per Anak
              </button>
            </div>

            <p className="text-xs text-slate-600 font-mono tabular-nums">
              {detailedDailyRows.length} catatan harian ·{' '}
              {recapRows.filter((r) => r.totalHari > 0).length}/{recapRows.length} siswa mengisi
            </p>
          </div>

          {reportActionMsg && (
            <div
              role={reportActionMsg.type === 'error' ? 'alert' : 'status'}
              className={`no-print flex items-center justify-between gap-3 text-xs font-medium rounded-xl px-3.5 py-2.5 border ${
                reportActionMsg.type === 'success'
                  ? 'text-teal-900 bg-teal-50 border-teal-200'
                  : 'text-red-900 bg-red-50 border-red-200'
              }`}
            >
              <span>{reportActionMsg.text}</span>
              <button
                type="button"
                onClick={() => setReportActionMsg(null)}
                className="text-xs font-semibold underline shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Print Header Context */}
          <div className="hidden print:block border-b border-slate-300 pb-2 text-xs text-slate-700">
            <span className="font-semibold">Filter Laporan:</span>{' '}
            {kelasFilter === 'SEMUA' ? 'Semua Kelas' : `Kelas ${kelasFilter}`} ·{' '}
            {studentUidFilter === 'SEMUA'
              ? 'Semua Siswa'
              : studentFilterOptions.find((s) => s.uid === studentUidFilter)?.nama || 'Siswa'}{' '}
            · Rentang: {tanggalDari || 'Awal'} s.d. {tanggalSampai || 'Sekarang'}
          </div>

          {/* Report Table Container */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Memuat rekap laporan siswa dari server...
              </div>
            ) : reportViewMode === 'rinci_harian' ? (
              detailedDailyRows.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-base font-semibold text-slate-900">
                    Belum Ada Catatan Jurnal Harian pada Filter Ini
                  </p>
                  <p className="text-sm text-slate-500">
                    Siswa belum mengisi jurnal pada rentang tanggal ini, atau ubah filter kelas/siswa untuk melihat hari lainnya.
                  </p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700">
                          <th className="py-2.5 px-2.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setDailySortBy((prev) =>
                                  prev === 'tanggal_desc' ? 'tanggal_asc' : 'tanggal_desc'
                                )
                              }
                              className="inline-flex items-center gap-1 hover:text-teal-800 transition-colors whitespace-nowrap"
                            >
                              <span>Hari / Tanggal</span>
                              <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </th>
                          <th className="py-2.5 px-2.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setDailySortBy('siswa_asc')}
                              className="inline-flex items-center gap-1 hover:text-teal-800 transition-colors whitespace-nowrap"
                            >
                              <span>Siswa &amp; Kelas</span>
                              <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </th>
                          <th className="py-2.5 px-2 whitespace-nowrap">1. Bangun</th>
                          <th className="py-2.5 px-2.5">2. Beribadah</th>
                          <th className="py-2.5 px-2.5">3. Olahraga</th>
                          <th className="py-2.5 px-2.5">4. Membaca</th>
                          <th className="py-2.5 px-2.5">5. Makan Sehat</th>
                          <th className="py-2.5 px-2.5">6. Masyarakat</th>
                          <th className="py-2.5 px-2 whitespace-nowrap">7. Tidur</th>
                          <th className="py-2.5 px-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setDailySortBy((prev) =>
                                  prev === 'skor_desc' ? 'skor_asc' : 'skor_desc'
                                )
                              }
                              className="inline-flex items-center gap-1 hover:text-teal-800 transition-colors whitespace-nowrap"
                            >
                              <span>Skor &amp; Aksi</span>
                              <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-[11px] leading-snug align-top">
                        {detailedDailyRows.map((row) => {
                          const { entry, student, status } = row;
                          const scoreColor =
                            status.completedCount === 7
                              ? 'text-teal-800'
                              : status.completedCount >= 4
                              ? 'text-amber-700'
                              : 'text-red-700';

                          return (
                            <tr
                              key={entry.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="py-2.5 px-2.5 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                {formatIndonesianDateWithDay(entry.tanggal)}
                              </td>
                              <td className="py-2.5 px-2.5 min-w-[125px]">
                                <button
                                  type="button"
                                  onClick={() => setSelectedStudentUid(student.uid)}
                                  className="text-left text-xs font-semibold text-slate-900 hover:text-teal-800 hover:underline"
                                >
                                  {student.nama}
                                </button>
                                <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                  Kls {student.kelas}
                                  {student.nisn && student.nisn !== '-' ? ` · ${student.nisn}` : ''} ·{' '}
                                  {student.agamaLabel}
                                </div>
                              </td>
                              <td className="py-2.5 px-2 font-mono tabular-nums whitespace-nowrap">
                                {status.bangunPagi ? (
                                  <span className="font-semibold text-slate-900">{entry.bangunPagiJam}</span>
                                ) : (
                                  <span className="text-slate-400">Belum</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-slate-800 max-w-[165px]">
                                {status.beribadah ? (
                                  <span>{row.ibadahDetailText}</span>
                                ) : (
                                  <span className="text-slate-400">Belum diisi</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-slate-800 max-w-[155px]">
                                {status.berolahraga ? (
                                  <div>
                                    <div>{entry.olahragaKegiatan}</div>
                                    {entry.olahragaTanggal !== entry.tanggal && (
                                      <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                                        Tgl {formatIndonesianDate(entry.olahragaTanggal)}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">Belum diisi</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-slate-800 max-w-[165px]">
                                {status.gemarMembaca ? (
                                  <div>
                                    <div>{entry.membacaKegiatan}</div>
                                    {entry.membacaTanggal !== entry.tanggal && (
                                      <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                                        Tgl {formatIndonesianDate(entry.membacaTanggal)}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">Belum diisi</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-slate-800 max-w-[180px]">
                                {status.makanSehat ? (
                                  <div className="space-y-0.5">
                                    <div className="font-semibold text-slate-900 tabular-nums">
                                      {status.makanCount}/3 makan
                                    </div>
                                    {entry.makanPagi && (
                                      <div>
                                        <span className="text-slate-500">Pagi:</span>{' '}
                                        {entry.makanPagiMenu || 'Ya'}
                                      </div>
                                    )}
                                    {entry.makanSiang && (
                                      <div>
                                        <span className="text-slate-500">Siang:</span>{' '}
                                        {entry.makanSiangMenu || 'Ya'}
                                      </div>
                                    )}
                                    {entry.makanMalam && (
                                      <div>
                                        <span className="text-slate-500">Malam:</span>{' '}
                                        {entry.makanMalamMenu || 'Ya'}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">Belum diisi</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-slate-800 max-w-[155px]">
                                {status.bermasyarakat ? (
                                  <div>
                                    <div>{entry.bermasyarakatKegiatan}</div>
                                    {entry.bermasyarakatTanggal !== entry.tanggal && (
                                      <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                                        Tgl {formatIndonesianDate(entry.bermasyarakatTanggal)}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">Belum diisi</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2 font-mono tabular-nums whitespace-nowrap">
                                {status.tidurCepat ? (
                                  <span className="font-semibold text-slate-900">{entry.tidurCepatJam}</span>
                                ) : (
                                  <span className="text-slate-400">Belum</span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                <div className={`font-mono tabular-nums font-bold ${scoreColor}`}>
                                  {status.completedCount}/7 ({status.percentage}%)
                                </div>
                                <div className="no-print mt-1.5 inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedStudentUid(student.uid)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 hover:bg-teal-50 rounded-md transition-colors"
                                  >
                                    <Eye className="w-3 h-3" aria-hidden="true" />
                                    <span>Detail</span>
                                  </button>
                                  {onDeleteJournalEntry && (
                                    <button
                                      type="button"
                                      onClick={() => setEntryToDelete(entry)}
                                      aria-label={`Hapus jurnal ${student.nama} tanggal ${entry.tanggal}`}
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors"
                                    >
                                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                                      <span>Hapus</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {studentsWithoutEntries.length > 0 && (
                    <div className="border-t border-slate-200 bg-[#FAF9F6] px-4 py-3 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Belum mengisi jurnal pada filter ini ({studentsWithoutEntries.length} siswa):
                      </span>{' '}
                      {studentsWithoutEntries
                        .map((r) => `${r.student.nama} (${r.student.kelas})`)
                        .join(', ')}
                    </div>
                  )}
                </>
              )
            ) : recapRows.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-base font-semibold text-slate-900">
                  Tidak Ada Data Siswa yang Cocok
                </p>
                <p className="text-sm text-slate-500">
                  Ubah kata kunci pencarian atau reset filter tanggal/kelas.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Nama Siswa</th>
                      <th className="py-3 px-4">Kelas</th>
                      <th className="py-3 px-4">Agama</th>
                      <th className="py-3 px-4 text-right">Hari Terisi</th>
                      <th className="py-3 px-4 text-right">Sholat</th>
                      <th className="py-3 px-4">Rata Bangun / Tidur</th>
                      <th className="py-3 px-4 text-right">Skor Rata-Rata</th>
                      <th className="py-3 px-4 text-right no-print">Detail Per Anak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {recapRows.map((row) => {
                      const isExpanded = Boolean(expandedStudentUids[row.student.uid]);
                      const sortedStudentEntries = sortEntriesList(
                        row.entries,
                        dailySortBy === 'tanggal_asc' ? 'tanggal_asc' : 'tanggal_desc'
                      );

                      return (
                        <React.Fragment key={row.student.uid}>
                          <tr className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">{row.student.nama}</div>
                              <div className="text-xs text-slate-500 font-mono tabular-nums">
                                {row.student.nisn && row.student.nisn !== '-'
                                  ? `NISN ${row.student.nisn}`
                                  : 'Tanpa NISN'}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-medium text-slate-700 tabular-nums">
                              {row.student.kelas}
                            </td>
                            <td className="py-3 px-4 text-slate-600">{row.student.agamaLabel}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                              {row.totalHari} hari
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                              {row.totalSholatMaksimal > 0
                                ? `${row.totalSholatTerisi}/${row.totalSholatMaksimal}`
                                : '-'}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                              {row.rataJamBangun} / {row.rataJamTidur}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-teal-800">
                              {row.rataRataKebiasaan}/7 ({row.persentaseKelengkapan}%)
                            </td>
                            <td className="py-3 px-4 text-right no-print">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  onClick={() => toggleExpandStudent(row.student.uid)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  <span>Rincian ({row.totalHari})</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedStudentUid(row.student.uid)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Lihat Rekap</span>
                                </button>
                              </div>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-[#FAF9F6]">
                              <td colSpan={8} className="px-4 py-3 border-t border-slate-200">
                                {sortedStudentEntries.length === 0 ? (
                                  <p className="text-xs text-slate-500 py-2">
                                    Siswa ini belum mengisi jurnal pada rentang filter tanggal yang dipilih.
                                  </p>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                          <th className="py-2 pr-3 font-semibold">Tanggal</th>
                                          <th className="py-2 pr-3 font-semibold">Bangun</th>
                                          <th className="py-2 pr-3 font-semibold">Ibadah</th>
                                          <th className="py-2 pr-3 font-semibold">Olahraga</th>
                                          <th className="py-2 pr-3 font-semibold">Membaca</th>
                                          <th className="py-2 pr-3 font-semibold">Makan</th>
                                          <th className="py-2 pr-3 font-semibold">Bermasyarakat</th>
                                          <th className="py-2 pr-3 font-semibold">Tidur</th>
                                          <th className="py-2 text-right font-semibold">Skor</th>
                                          {onDeleteJournalEntry && (
                                            <th className="py-2 pl-3 text-right font-semibold no-print">Aksi</th>
                                          )}
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-200/80">
                                        {sortedStudentEntries.map((entry) => {
                                          const st = computeHabitStatus(entry);
                                          return (
                                            <tr key={entry.id}>
                                              <td className="py-2 pr-3 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                                {formatIndonesianDateWithDay(entry.tanggal)}
                                              </td>
                                              <td className="py-2 pr-3 font-mono tabular-nums">
                                                {st.bangunPagi ? entry.bangunPagiJam : 'Belum'}
                                              </td>
                                              <td className="py-2 pr-3 text-slate-700">
                                                {st.beribadah
                                                  ? entry.ibadahMode === 'islam'
                                                    ? `${st.ibadahDetailCount}/5 sholat`
                                                    : entry.ibadahNonIslam.kegiatan
                                                  : 'Belum'}
                                              </td>
                                              <td className="py-2 pr-3 text-slate-700">
                                                {st.berolahraga ? entry.olahragaKegiatan : 'Belum'}
                                              </td>
                                              <td className="py-2 pr-3 text-slate-700">
                                                {st.gemarMembaca ? entry.membacaKegiatan : 'Belum'}
                                              </td>
                                              <td className="py-2 pr-3 font-mono tabular-nums text-slate-700">
                                                {st.makanSehat ? `${st.makanCount}/3` : 'Belum'}
                                              </td>
                                              <td className="py-2 pr-3 text-slate-700">
                                                {st.bermasyarakat ? entry.bermasyarakatKegiatan : 'Belum'}
                                              </td>
                                              <td className="py-2 pr-3 font-mono tabular-nums">
                                                {st.tidurCepat ? entry.tidurCepatJam : 'Belum'}
                                              </td>
                                              <td className="py-2 text-right font-mono tabular-nums font-semibold text-teal-800 whitespace-nowrap">
                                                {st.completedCount}/7
                                              </td>
                                              {onDeleteJournalEntry && (
                                                <td className="py-2 pl-3 text-right whitespace-nowrap no-print">
                                                  <button
                                                    type="button"
                                                    onClick={() => setEntryToDelete(entry)}
                                                    aria-label={`Hapus jurnal ${row.student.nama} tanggal ${entry.tanggal}`}
                                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors"
                                                  >
                                                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                                                    <span>Hapus</span>
                                                  </button>
                                                </td>
                                              )}
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Detail Rekap Per Anak Modal */}
      {selectedRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-detail-siswa-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-4xl max-h-[90vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-wide text-teal-800">
                  {SCHOOL_NAME}
                </p>
                <h2 id="modal-detail-siswa-title" className="text-lg font-bold text-slate-900">
                  Rekap Detail: {selectedRow.student.nama}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Kelas {selectedRow.student.kelas} · {selectedRow.student.agamaLabel} ·{' '}
                  {selectedRow.totalHari} hari tercatat · Rata-rata {selectedRow.rataRataKebiasaan}/7
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Urutkan catatan harian siswa"
                  value={modalSortBy}
                  onChange={(e) => setModalSortBy(e.target.value as ModalEntrySortOption)}
                  className="min-h-[38px] px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  <option value="tanggal_desc">Hari Terbaru → Terlama</option>
                  <option value="tanggal_asc">Hari Terlama → Terbaru</option>
                  <option value="skor_desc">Skor Tertinggi</option>
                  <option value="skor_asc">Skor Terendah</option>
                </select>
                {sortedModalEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleExportSingleStudentCsv(selectedRow)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export CSV Anak Ini</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Tutup detail siswa"
                  onClick={() => setSelectedStudentUid(null)}
                  className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {sortedModalEntries.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Siswa ini belum mengisi catatan jurnal pada rentang filter yang dipilih.
                </p>
              ) : (
                sortedModalEntries.map((entry) => {
                  const status = computeHabitStatus(entry);
                  return (
                    <article
                      key={entry.id}
                      className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-[#FAF9F6]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                        <h3 className="text-sm font-bold text-slate-900">
                          {formatIndonesianDateWithDay(entry.tanggal)}
                        </h3>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono tabular-nums font-semibold text-teal-800">
                            Skor {status.completedCount}/7 ({status.percentage}%)
                          </span>
                          {onDeleteJournalEntry && (
                            <button
                              type="button"
                              onClick={() => setEntryToDelete(entry)}
                              aria-label={`Hapus jurnal ${selectedRow.student.nama} tanggal ${entry.tanggal}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs pt-1">
                        <div>
                          <dt className="text-slate-500">1. Bangun Pagi</dt>
                          <dd className="font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                            {status.bangunPagi ? `Jam ${entry.bangunPagiJam}` : 'Belum diisi'}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-slate-500">
                            2. Beribadah ({entry.ibadahMode === 'islam' ? 'Islam' : `Non-Islam · ${entry.ibadahNonIslam.agama}`})
                          </dt>
                          <dd className="font-medium text-slate-900 mt-0.5">
                            {entry.ibadahMode === 'islam' ? (
                              <>
                                Subuh: {entry.ibadahIslam.subuh ? 'Ya' : 'Tidak'} · Duhur:{' '}
                                {entry.ibadahIslam.duhur ? 'Ya' : 'Tidak'} · Ashar:{' '}
                                {entry.ibadahIslam.ashar ? 'Ya' : 'Tidak'} · Magrib:{' '}
                                {entry.ibadahIslam.magrib ? 'Ya' : 'Tidak'} · Isya:{' '}
                                {entry.ibadahIslam.isya ? 'Ya' : 'Tidak'}
                              </>
                            ) : status.beribadah ? (
                              `${entry.ibadahNonIslam.jam ? `Jam ${entry.ibadahNonIslam.jam} · ` : ''}${entry.ibadahNonIslam.kegiatan}`
                            ) : (
                              'Belum diisi'
                            )}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-slate-500">3. Berolah Raga</dt>
                          <dd className="font-medium text-slate-900 mt-0.5">
                            {status.berolahraga
                              ? `${formatIndonesianDate(entry.olahragaTanggal)} · ${entry.olahragaKegiatan}`
                              : 'Belum diisi'}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-slate-500">4. Gemar Membaca</dt>
                          <dd className="font-medium text-slate-900 mt-0.5">
                            {status.gemarMembaca
                              ? `${formatIndonesianDate(entry.membacaTanggal)} · ${entry.membacaKegiatan}`
                              : 'Belum diisi'}
                          </dd>
                        </div>

                        <div className="sm:col-span-2 pt-2 border-t border-slate-200/80">
                          <dt className="text-slate-500">
                            5. Makan Sehat ({formatIndonesianDate(entry.makanTanggal)})
                          </dt>
                          <dd className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1 text-slate-900">
                            <div>
                              <span className="font-semibold">Pagi:</span>{' '}
                              {entry.makanPagi ? entry.makanPagiMenu || 'Terlaksana' : 'Belum'}
                            </div>
                            <div>
                              <span className="font-semibold">Siang:</span>{' '}
                              {entry.makanSiang ? entry.makanSiangMenu || 'Terlaksana' : 'Belum'}
                            </div>
                            <div>
                              <span className="font-semibold">Malam:</span>{' '}
                              {entry.makanMalam ? entry.makanMalamMenu || 'Terlaksana' : 'Belum'}
                            </div>
                          </dd>
                        </div>

                        <div>
                          <dt className="text-slate-500">6. Bermasyarakat</dt>
                          <dd className="font-medium text-slate-900 mt-0.5">
                            {status.bermasyarakat
                              ? `${formatIndonesianDate(entry.bermasyarakatTanggal)} · ${entry.bermasyarakatKegiatan}`
                              : 'Belum diisi'}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-slate-500">7. Tidur Cepat</dt>
                          <dd className="font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                            {status.tidurCepat ? `Jam ${entry.tidurCepatJam}` : 'Belum diisi'}
                          </dd>
                        </div>
                      </dl>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Kelola Akun Siswa Terdaftar (by Admin) */}
      {!showRestrictedNotice && (
        <section
          aria-labelledby="kelola-akun-siswa-heading"
          className="no-print bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2
                id="kelola-akun-siswa-heading"
                className="text-base font-semibold text-slate-900 flex items-center gap-2"
              >
                <Users className="w-4 h-4 text-teal-800" aria-hidden="true" />
                <span>Kelola Akun Siswa Terdaftar</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Daftarkan akun siswa agar bisa login melalui link khusus siswa. Isi Username/NISN &amp; PIN untuk login langsung, serta Email Google/belajar.id untuk sinkronisasi antar-HP.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                {registeredStudents.length} akun terdaftar
              </span>
              {registeredStudents.length > 0 && onDeleteAllRegisteredStudents && (
                <button
                  type="button"
                  disabled={deletingAllStudents}
                  onClick={() => setConfirmDeleteAllStudents(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{deletingAllStudents ? 'Menghapus...' : 'Hapus Semua'}</span>
                </button>
              )}
            </div>
          </div>

          {regFormMsg && (
            <p
              role={regFormMsg.type === 'error' ? 'alert' : 'status'}
              className={`text-xs font-medium rounded-xl px-3.5 py-2.5 border ${
                regFormMsg.type === 'success'
                  ? 'text-teal-900 bg-teal-50 border-teal-200'
                  : 'text-red-900 bg-red-50 border-red-200'
              }`}
            >
              {regFormMsg.text}
            </p>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const effectiveAgamaLabel =
                regAgamaMode === 'islam' ? 'Islam' : regAgamaLabel;
              const err = validateRegisteredStudentInput({
                username: regUsername,
                nama: regNama,
                kelas: regKelas,
                email: regEmail,
                pin: regPin,
                agamaLabel: effectiveAgamaLabel,
              });
              if (err) {
                setRegFormMsg({ type: 'error', text: err });
                return;
              }
              setSavingStudentReg(true);
              setRegFormMsg(null);
              try {
                const cleanUsername = regUsername.trim();
                const cleanEmail = regEmail.trim().toLowerCase();
                const record: RegisteredStudent = {
                  id: buildRegisteredStudentDocId(cleanUsername, cleanEmail),
                  username: cleanUsername,
                  nama: regNama.trim(),
                  kelas: regKelas.trim(),
                  nisn: cleanUsername,
                  email: cleanEmail,
                  pinHash: hashStudentPin(cleanUsername, regPin),
                  agamaMode: regAgamaMode,
                  agamaLabel: effectiveAgamaLabel,
                  active: true,
                  createdByEmail: userEmail || ADMIN_BOOTSTRAP_EMAIL,
                };
                const credentialIds = buildStudentCredentialVariants(
                  cleanUsername,
                  regPin,
                  cleanEmail
                );
                await onSaveRegisteredStudent(record, credentialIds);
                setRegNama('');
                setRegKelas('');
                setRegUsername('');
                setRegPin('');
                setRegEmail('');
                setRegAgamaMode('islam');
                setRegAgamaLabel('Islam');
                setRegFormMsg({
                  type: 'success',
                  text: `Akun siswa ${record.nama} (Username/NISN: ${record.username}) berhasil didaftarkan.`,
                });
              } catch (saveErr) {
                setRegFormMsg({
                  type: 'error',
                  text:
                    saveErr instanceof Error
                      ? saveErr.message
                      : 'Gagal menyimpan pendaftaran akun siswa.',
                });
              } finally {
                setSavingStudentReg(false);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label htmlFor="reg-nama" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap Siswa
              </label>
              <input
                id="reg-nama"
                type="text"
                value={regNama}
                onChange={(e) => setRegNama(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                maxLength={100}
                className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="reg-kelas" className="block text-xs font-medium text-slate-700 mb-1">
                Kelas
              </label>
              <input
                id="reg-kelas"
                type="text"
                value={regKelas}
                onChange={(e) => setRegKelas(e.target.value)}
                placeholder="Contoh: 7A"
                maxLength={30}
                className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="reg-username" className="block text-xs font-medium text-slate-700 mb-1">
                Username / NISN
              </label>
              <input
                id="reg-username"
                type="text"
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                placeholder="Contoh: 0102837499"
                maxLength={50}
                className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="reg-pin" className="block text-xs font-medium text-slate-700 mb-1">
                Kode Akses (PIN)
              </label>
              <input
                id="reg-pin"
                type="text"
                value={regPin}
                onChange={(e) => setRegPin(e.target.value)}
                placeholder="Minimal 4 digit"
                maxLength={20}
                className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email Google / belajar.id
              </label>
              <input
                id="reg-email"
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="Opsional u/ HP Google"
                maxLength={150}
                className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="reg-agama" className="block text-xs font-medium text-slate-700">
                Agama
              </label>
              <select
                id="reg-agama"
                value={regAgamaMode === 'islam' ? 'Islam' : regAgamaLabel}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'Islam') {
                    setRegAgamaMode('islam');
                    setRegAgamaLabel('Islam');
                  } else {
                    setRegAgamaMode('non_islam');
                    setRegAgamaLabel(val);
                  }
                }}
                className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="Islam">Islam</option>
                <option value="Kristen">Kristen</option>
                <option value="Katolik">Katolik</option>
                <option value="Hindu">Hindu</option>
                <option value="Buddha">Buddha</option>
                <option value="Konghucu">Konghucu</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-6 flex justify-end">
              <button
                type="submit"
                disabled={savingStudentReg}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors disabled:opacity-60"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingStudentReg ? 'Mendaftarkan...' : 'Daftarkan Akun Siswa'}</span>
              </button>
            </div>
          </form>

          {/* Impor Massal dari Excel */}
          <div className="border-t border-slate-100 pt-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#FAF9F6] border border-slate-200 rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Impor Banyak Akun Siswa dari Excel (.xlsx / .csv)
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Siapkan kolom: <span className="font-medium text-slate-800">Nama Lengkap</span>,{' '}
                    <span className="font-medium text-slate-800">Kelas</span>,{' '}
                    <span className="font-medium text-slate-800">Username / NISN</span>,{' '}
                    <span className="font-medium text-slate-800">PIN</span>,{' '}
                    <span className="font-medium text-slate-800">Email Google / belajar.id</span> (opsional), dan{' '}
                    <span className="font-medium text-slate-800">Agama</span>.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={downloadingTemplate}
                  onClick={async () => {
                    setDownloadingTemplate(true);
                    try {
                      const buffer = await buildRegisteredStudentsTemplateBuffer();
                      const blob = new Blob([buffer], {
                        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'template-akun-siswa-smpn1-kemangkon.xlsx';
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch (err) {
                      setRegFormMsg({
                        type: 'error',
                        text:
                          err instanceof Error
                            ? err.message
                            : 'Gagal membuat template Excel.',
                      });
                    } finally {
                      setDownloadingTemplate(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{downloadingTemplate ? 'Menyiapkan...' : 'Unduh Template Excel'}</span>
                </button>

                <label
                  htmlFor="excel-student-upload"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{parsingExcel ? 'Membaca File...' : 'Impor File Excel'}</span>
                </label>
                <input
                  id="excel-student-upload"
                  type="file"
                  accept=".xlsx,.csv"
                  className="sr-only"
                  onChange={async (e) => {
                    const inputEl = e.currentTarget;
                    const file = inputEl.files?.[0];
                    if (!file) return;
                    setParsingExcel(true);
                    setRegFormMsg(null);
                    try {
                      const buffer = await file.arrayBuffer();
                      const result = await parseStudentsExcelOrCsvFile(
                        file.name,
                        buffer,
                        userEmail || ADMIN_BOOTSTRAP_EMAIL
                      );
                      setExcelFileName(file.name);
                      setExcelPreview(result);
                    } catch (parseErr) {
                      setExcelFileName(file.name);
                      setExcelPreview(null);
                      setRegFormMsg({
                        type: 'error',
                        text:
                          parseErr instanceof Error
                            ? `Gagal membaca file Excel: ${parseErr.message}`
                            : 'Gagal membaca file Excel. Pastikan format file .xlsx valid.',
                      });
                    } finally {
                      setParsingExcel(false);
                      inputEl.value = '';
                    }
                  }}
                />
              </div>
            </div>

            {excelPreview && (
              <div className="border border-teal-200 bg-teal-50/40 rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-slate-900">
                      Pratinjau Impor: {excelFileName}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      <span className="font-semibold text-teal-800">
                        {excelPreview.validRecords.length} baris valid
                      </span>{' '}
                      siap disimpan
                      {excelPreview.errors.length > 0 && (
                        <>
                          {' '}
                          ·{' '}
                          <span className="font-semibold text-red-700">
                            {excelPreview.errors.length} baris dilewati
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setExcelPreview(null);
                        setExcelFileName(null);
                      }}
                      className="inline-flex items-center justify-center px-3 py-1.5 min-h-[38px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={importingExcel || excelPreview.validRecords.length === 0}
                      onClick={async () => {
                        if (excelPreview.validRecords.length === 0) return;
                        setImportingExcel(true);
                        setRegFormMsg(null);
                        try {
                          await onImportRegisteredStudentsBatch(
                            excelPreview.validRecords,
                            excelPreview.credentialIdsByRecordId
                          );
                          const count = excelPreview.validRecords.length;
                          setExcelPreview(null);
                          setExcelFileName(null);
                          setRegFormMsg({
                            type: 'success',
                            text: `Berhasil mengimpor ${count} akun siswa dari Excel ke daftar terdaftar.`,
                          });
                        } catch (batchErr) {
                          setRegFormMsg({
                            type: 'error',
                            text:
                              batchErr instanceof Error
                                ? batchErr.message
                                : 'Gagal menyimpan hasil impor Excel.',
                          });
                        } finally {
                          setImportingExcel(false);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 min-h-[38px] text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {importingExcel
                          ? 'Menyimpan...'
                          : `Simpan ${excelPreview.validRecords.length} Akun Siswa`}
                      </span>
                    </button>
                  </div>
                </div>

                {excelPreview.errors.length > 0 && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-1">
                    <p className="text-xs font-semibold text-red-900">
                      Baris bermasalah (tidak akan diimpor):
                    </p>
                    <ul className="text-xs text-red-800 space-y-0.5 max-h-28 overflow-y-auto list-disc pl-4">
                      {excelPreview.errors.map((err, idx) => (
                        <li key={`${err.rowNumber}-${idx}`}>
                          Baris {err.rowNumber} ({err.nama}): {err.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {excelPreview.previewRows.length > 0 && (
                  <div className="overflow-x-auto max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2 px-3 font-semibold">Baris</th>
                          <th className="py-2 px-3 font-semibold">Nama Lengkap</th>
                          <th className="py-2 px-3 font-semibold">Kelas</th>
                          <th className="py-2 px-3 font-semibold">Username / NISN</th>
                          <th className="py-2 px-3 font-semibold">Email</th>
                          <th className="py-2 px-3 font-semibold">Agama</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {excelPreview.previewRows.map((row) => (
                          <tr key={`${row.rowNumber}-${row.username}`}>
                            <td className="py-2 px-3 font-mono text-slate-500 tabular-nums">
                              {row.rowNumber}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-900">{row.nama}</td>
                            <td className="py-2 px-3 text-slate-700">{row.kelas}</td>
                            <td className="py-2 px-3 font-mono text-slate-800 tabular-nums">
                              {row.username}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {row.email || '-'}
                            </td>
                            <td className="py-2 px-3 text-slate-600">{row.agamaLabel}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          {registeredStudents.length > 0 && (
            <div className="overflow-x-auto border-t border-slate-100 pt-3">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-200">
                    <th className="py-2 pr-4 font-semibold">Nama &amp; Kelas</th>
                    <th className="py-2 pr-4 font-semibold">Username / NISN</th>
                    <th className="py-2 pr-4 font-semibold">Email Google / belajar.id</th>
                    <th className="py-2 pr-4 font-semibold">Agama</th>
                    <th className="py-2 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registeredStudents.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4">
                        <span className="font-semibold text-slate-900">{rec.nama}</span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-slate-600">Kelas {rec.kelas}</span>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-slate-800 tabular-nums">
                        {rec.username}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {rec.email || 'Login via Username & PIN'}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">{rec.agamaLabel}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteRegisteredStudent(rec.id)}
                          aria-label={`Hapus akun siswa ${rec.nama}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Bootstrapped Admin: Kelola Daftar Admin */}
      {isBootstrappedAdmin && onAddAdmin && onRemoveAdmin && (
        <section className="no-print bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Kelola Daftar Guru / Admin Terdaftar
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Admin Utama ({ADMIN_BOOTSTRAP_EMAIL}) dapat mendaftarkan UID akun guru lain ke koleksi admin.
            </p>
          </div>

          {adminFormMsg && (
            <p className="text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
              {adminFormMsg}
            </p>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const err = validateNewAdminInput(newAdminUid, newAdminEmail, newAdminName);
              if (err) {
                setAdminFormMsg(err);
                return;
              }
              setSavingAdmin(true);
              setAdminFormMsg(null);
              try {
                await onAddAdmin({
                  uid: newAdminUid.trim(),
                  email: newAdminEmail.trim(),
                  name: newAdminName.trim(),
                });
                setNewAdminUid('');
                setNewAdminEmail('');
                setNewAdminName('');
                setAdminFormMsg('Admin guru berhasil ditambahkan.');
              } catch (saveErr) {
                setAdminFormMsg(
                  saveErr instanceof Error ? saveErr.message : 'Gagal menambah admin.'
                );
              } finally {
                setSavingAdmin(false);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label htmlFor="admin-uid-input" className="block text-xs font-medium text-slate-700 mb-1">
                UID Firebase Guru
              </label>
              <input
                id="admin-uid-input"
                type="text"
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="Tempel UID guru"
                className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <div>
              <label htmlFor="admin-email-input" className="block text-xs font-medium text-slate-700 mb-1">
                Email Google Guru
              </label>
              <input
                id="admin-email-input"
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="guru@smp.belajar.id"
                className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <div>
              <label htmlFor="admin-name-input" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Guru / Wali Kelas
              </label>
              <input
                id="admin-name-input"
                type="text"
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Contoh: Ibu Siti Rahma"
                className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <button
              type="submit"
              disabled={savingAdmin}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[42px] text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors disabled:opacity-60"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingAdmin ? 'Menyimpan...' : 'Tambah Admin'}</span>
            </button>
          </form>

          {adminRecords.length > 0 && (
            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
              {adminRecords.map((rec) => (
                <div key={rec.uid} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{rec.name}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-slate-600">{rec.email}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="font-mono text-slate-500">{rec.uid}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveAdmin(rec.uid)}
                    aria-label={`Hapus admin ${rec.name}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Confirmation Dialog: Hapus Data Jurnal Siswa */}
      {entryToDelete && onDeleteJournalEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-confirm-delete-entry-title"
          className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <h3
                id="modal-confirm-delete-entry-title"
                className="text-base font-bold text-slate-900"
              >
                Hapus Data Jurnal Siswa?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Jurnal harian{' '}
                <span className="font-semibold text-slate-900">
                  {entryToDelete.studentNama}
                </span>{' '}
                (Kelas {entryToDelete.studentKelas}) pada tanggal{' '}
                <span className="font-semibold text-slate-900">
                  {formatIndonesianDateWithDay(entryToDelete.tanggal)}
                </span>{' '}
                akan dihapus permanen dari laporan admin.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingEntryId === entryToDelete.id}
                onClick={() => setEntryToDelete(null)}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingEntryId === entryToDelete.id}
                onClick={async () => {
                  const target = entryToDelete;
                  setDeletingEntryId(target.id);
                  setReportActionMsg(null);
                  try {
                    await onDeleteJournalEntry(target);
                    setEntryToDelete(null);
                    setReportActionMsg({
                      type: 'success',
                      text: `Data jurnal ${target.studentNama} (${formatIndonesianDateWithDay(
                        target.tanggal
                      )}) berhasil dihapus.`,
                    });
                  } catch (delErr) {
                    setEntryToDelete(null);
                    setReportActionMsg({
                      type: 'error',
                      text:
                        delErr instanceof Error
                          ? delErr.message
                          : 'Gagal menghapus data jurnal siswa.',
                    });
                  } finally {
                    setDeletingEntryId(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-xl transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {deletingEntryId === entryToDelete.id ? 'Menghapus...' : 'Ya, Hapus Jurnal'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Hapus Semua Akun Siswa Terdaftar */}
      {confirmDeleteAllStudents && onDeleteAllRegisteredStudents && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-confirm-delete-all-students-title"
          className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <h3
                id="modal-confirm-delete-all-students-title"
                className="text-base font-bold text-slate-900"
              >
                Hapus Semua Akun Siswa Terdaftar?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Seluruh{' '}
                <span className="font-semibold text-slate-900">
                  {registeredStudents.length} akun siswa terdaftar
                </span>{' '}
                beserta kredensial login Username/NISN dan PIN akan dihapus permanen. Siswa tidak
                bisa login via PIN sebelum didaftarkan ulang oleh Admin.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingAllStudents}
                onClick={() => setConfirmDeleteAllStudents(false)}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingAllStudents}
                onClick={async () => {
                  const ids = registeredStudents.map((r) => r.id);
                  const count = ids.length;
                  setDeletingAllStudents(true);
                  setRegFormMsg(null);
                  try {
                    await onDeleteAllRegisteredStudents(ids);
                    setConfirmDeleteAllStudents(false);
                    setExcelPreview(null);
                    setExcelFileName(null);
                    setRegFormMsg({
                      type: 'success',
                      text: `Semua ${count} akun siswa terdaftar berhasil dihapus.`,
                    });
                  } catch (delAllErr) {
                    setConfirmDeleteAllStudents(false);
                    setRegFormMsg({
                      type: 'error',
                      text:
                        delAllErr instanceof Error
                          ? delAllErr.message
                          : 'Gagal menghapus semua akun siswa.',
                    });
                  } finally {
                    setDeletingAllStudents(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-xl transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {deletingAllStudents
                    ? 'Menghapus...'
                    : `Ya, Hapus Semua (${registeredStudents.length} Akun)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
