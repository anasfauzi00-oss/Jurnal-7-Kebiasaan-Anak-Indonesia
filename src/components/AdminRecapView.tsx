import React, { useMemo, useState } from 'react';
import {
  Check,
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
  JournalEntry,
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
  buildRegisteredStudentDocId,
  buildStudentCredentialVariants,
  buildStudentLinkUrl,
  computeHabitStatus,
  exportRecapToCsv,
  formatIndonesianDate,
  hashStudentPin,
  mergeStudentsWithRegistered,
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
  onPreviewStudentLink,
}: AdminRecapViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [kelasFilter, setKelasFilter] = useState('SEMUA');
  const [tanggalFilter, setTanggalFilter] = useState('');
  const [selectedStudentUid, setSelectedStudentUid] = useState<string | null>(null);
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

  const recapRows = useMemo(
    () =>
      aggregateStudentRecaps(mergedStudents, activeEntries, {
        kelasFilter,
        searchQuery,
        tanggalFilter,
      }),
    [mergedStudents, activeEntries, kelasFilter, searchQuery, tanggalFilter]
  );

  const kpis = useMemo(() => {
    const totalSiswa = recapRows.length;
    const totalJurnal = recapRows.reduce((sum, r) => sum + r.totalHari, 0);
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
  }, [recapRows]);

  const selectedRow: StudentRecapRow | null = useMemo(
    () => recapRows.find((r) => r.student.uid === selectedStudentUid) ?? null,
    [recapRows, selectedStudentUid]
  );

  const handleExportCsv = () => {
    const filteredEntryIds = new Set(
      recapRows.flatMap((r) => r.entries.map((e) => e.id))
    );
    const entriesToExport = activeEntries.filter((e) => filteredEntryIds.has(e.id));
    const csv = exportRecapToCsv(
      recapRows.map((r) => r.student),
      entriesToExport
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-7-kebiasaan-smpn1-kemangkon-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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

          {/* Filters */}
          <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                aria-label="Cari nama siswa, kelas, atau NISN"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama siswa, kelas, atau NISN..."
                className="w-full min-h-[44px] pl-10 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter kelas"
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {availableClasses.map((kls) => (
                  <option key={kls} value={kls}>
                    {kls === 'SEMUA' ? 'Semua Kelas' : `Kelas ${kls}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <input
                type="date"
                aria-label="Filter tanggal tertentu"
                value={tanggalFilter}
                onChange={(e) => setTanggalFilter(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="md:col-span-1 flex items-center">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setKelasFilter('SEMUA');
                  setTanggalFilter('');
                }}
                className="w-full min-h-[44px] px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Recap Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Memuat rekap laporan siswa dari server...
              </div>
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
                      <th className="py-3 px-4">Rata Bangun / Tidur</th>
                      <th className="py-3 px-4 text-right">Skor Rata-Rata</th>
                      <th className="py-3 px-4 text-right no-print">Detail Per Anak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {recapRows.map((row) => (
                      <tr
                        key={row.student.uid}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{row.student.nama}</div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {row.student.nisn ? `NISN ${row.student.nisn}` : 'Tanpa NISN'}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700 tabular-nums">
                          {row.student.kelas}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{row.student.agamaLabel}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          {row.totalHari} hari
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                          {row.rataJamBangun} / {row.rataJamTidur}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-teal-800">
                          {row.rataRataKebiasaan}/7 ({row.persentaseKelengkapan}%)
                        </td>
                        <td className="py-3 px-4 text-right no-print">
                          <button
                            type="button"
                            onClick={() => setSelectedStudentUid(row.student.uid)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Lihat Rekap</span>
                          </button>
                        </td>
                      </tr>
                    ))}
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
          <div className="bg-white w-full sm:max-w-3xl max-h-[90vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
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
              <button
                type="button"
                aria-label="Tutup detail siswa"
                onClick={() => setSelectedStudentUid(null)}
                className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {selectedRow.entries.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Siswa ini belum mengisi catatan jurnal pada rentang filter yang dipilih.
                </p>
              ) : (
                selectedRow.entries.map((entry) => {
                  const status = computeHabitStatus(entry);
                  return (
                    <article
                      key={entry.id}
                      className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-[#FAF9F6]"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                        <h3 className="text-sm font-bold text-slate-900">
                          Tanggal: {formatIndonesianDate(entry.tanggal)}
                        </h3>
                        <span className="text-xs font-mono tabular-nums font-semibold text-teal-800">
                          Skor {status.completedCount}/7 ({status.percentage}%)
                        </span>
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
            <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
              {registeredStudents.length} akun terdaftar
            </span>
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
    </div>
  );
}
