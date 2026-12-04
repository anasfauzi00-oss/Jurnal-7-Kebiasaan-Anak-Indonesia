import React, { useState, useEffect } from 'react';
import { Check, PencilLine, UserCheck } from 'lucide-react';
import type { AgamaMode, StudentProfile } from '../types/journal';
import { validateStudentProfile } from '../utils/journalLogic';

interface StudentIdentityBarProps {
  student: StudentProfile;
  isDemoMode: boolean;
  hasCloudPinSync?: boolean;
  isStudentLinkMode?: boolean;
  needsOnboarding?: boolean;
  demoStudents?: StudentProfile[];
  onSwitchDemoStudent?: (uid: string) => void;
  onSaveProfile: (profile: StudentProfile) => Promise<void> | void;
}

const NON_ISLAM_OPTIONS = ['Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Penghayat'];

export function StudentIdentityBar({
  student,
  isDemoMode,
  hasCloudPinSync = false,
  isStudentLinkMode = false,
  needsOnboarding = false,
  demoStudents = [],
  onSwitchDemoStudent,
  onSaveProfile,
}: StudentIdentityBarProps) {
  const [isEditing, setIsEditing] = useState(needsOnboarding);
  const [nama, setNama] = useState(student.nama);
  const [kelas, setKelas] = useState(student.kelas);
  const [nisn, setNisn] = useState(student.nisn);
  const [agamaMode, setAgamaMode] = useState<AgamaMode>(student.agamaMode);
  const [agamaLabel, setAgamaLabel] = useState(student.agamaLabel);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (needsOnboarding) {
      setIsEditing(true);
    }
  }, [needsOnboarding]);

  useEffect(() => {
    setNama(student.nama);
    setKelas(student.kelas);
    setNisn(student.nisn);
    setAgamaMode(student.agamaMode);
    setAgamaLabel(student.agamaLabel);
  }, [student]);

  const handleModeChange = (mode: AgamaMode) => {
    setAgamaMode(mode);
    if (mode === 'islam') {
      setAgamaLabel('Islam');
    } else if (agamaLabel === 'Islam' || !agamaLabel) {
      setAgamaLabel('Kristen');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateStudentProfile(nama, kelas, agamaLabel);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      await onSaveProfile({
        ...student,
        nama: nama.trim(),
        kelas: kelas.trim(),
        nisn: nisn.trim(),
        agamaMode,
        agamaLabel: agamaMode === 'islam' ? 'Islam' : agamaLabel.trim(),
      });
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Identitas Siswa"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0 text-teal-800">
            <UserCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-base font-semibold text-slate-900 truncate">
                {student.nama}
              </h2>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-sm text-slate-600 tabular-nums">Kelas {student.kelas}</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-sm text-slate-600">{student.agamaLabel}</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {hasCloudPinSync
                ? `Tersinkronisasi Cloud · ${student.nisn ? `NISN ${student.nisn} · ` : ''}Data langsung masuk ke Firebase & Rekap Admin`
                : isDemoMode
                  ? isStudentLinkMode
                    ? `Belum tersinkron Cloud · ${student.nisn ? `NISN ${student.nisn} · ` : ''}Minta Admin menyimpan ulang akun/PIN Anda atau memperbarui Rules database`
                    : 'Mode Pratinjau Lokal (Masuk akun terdaftar / Google untuk sinkronisasi ke database sekolah)'
                  : `Tersinkronisasi Cloud · ${student.email || 'Akun Siswa'}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          {isDemoMode && !isStudentLinkMode && demoStudents.length > 0 && onSwitchDemoStudent && (
            <label className="flex-1 sm:flex-initial flex items-center text-xs text-slate-600 min-w-0">
              <span className="sr-only">Pilih contoh siswa</span>
              <select
                aria-label="Pilih contoh profil siswa"
                value={student.uid}
                onChange={(e) => onSwitchDemoStudent(e.target.value)}
                className="w-full min-h-[44px] px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700 truncate"
              >
                {demoStudents.map((s) => (
                  <option key={s.uid} value={s.uid}>
                    {s.nama} ({s.kelas} · {s.agamaLabel})
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => setIsEditing((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEditing ? 'Tutup' : 'Ubah Identitas'}</span>
          </button>
        </div>
      </div>

      {isEditing && (
        <form onSubmit={handleSubmit} className="mt-5 pt-5 border-t border-slate-100 space-y-4">
          {needsOnboarding && (
            <p className="text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
              Selamat datang! Lengkapi Nama Lengkap, Kelas, dan pilihan Agama Anda sebelum mulai mengisi jurnal.
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="student-nama" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nama Lengkap Siswa
              </label>
              <input
                id="student-nama"
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Bintang Pratama"
                maxLength={100}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="student-kelas" className="block text-xs font-medium text-slate-700 mb-1.5">
                Kelas
              </label>
              <input
                id="student-kelas"
                type="text"
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                placeholder="Contoh: 7A / 8B / 9C"
                maxLength={30}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="student-nisn" className="block text-xs font-medium text-slate-700 mb-1.5">
                NISN / No. Absen (Opsional)
              </label>
              <input
                id="student-nisn"
                type="text"
                value={nisn}
                onChange={(e) => setNisn(e.target.value)}
                placeholder="Contoh: 0102837401"
                maxLength={30}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  Format Kebiasaan Beribadah
                </span>
                <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleModeChange('islam')}
                    className={`px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors ${
                      agamaMode === 'islam'
                        ? 'bg-white text-teal-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Islam (5 Waktu)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange('non_islam')}
                    className={`px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors ${
                      agamaMode === 'non_islam'
                        ? 'bg-white text-teal-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Non-Islam
                  </button>
                </div>
              </div>

              {agamaMode === 'non_islam' && (
                <div>
                  <label htmlFor="student-agama-label" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Agama / Kepercayaan
                  </label>
                  <select
                    id="student-agama-label"
                    value={agamaLabel}
                    onChange={(e) => setAgamaLabel(e.target.value)}
                    className="min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                  >
                    {NON_ISLAM_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors disabled:opacity-60"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Identitas'}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
