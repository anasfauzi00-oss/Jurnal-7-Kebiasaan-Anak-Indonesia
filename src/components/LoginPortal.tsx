import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LogIn,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { ACTIVE_DATABASE_INFO } from '../lib/firebase';
import type { StudentProfile } from '../types/journal';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  buildFirebaseAuthSettingsUrl,
} from '../utils/journalLogic';

interface LoginPortalProps {
  isStudentLinkMode: boolean;
  authLoading: boolean;
  authError: string | null;
  authUnauthorizedDomain?: string | null;
  onLoginStudentGoogle: () => void;
  onLoginStudentCredentials: (identifier: string, pin: string) => Promise<string | null>;
  onLoginAdminGoogle: () => void;
  demoStudents: StudentProfile[];
  onEnterDemoStudent: (uid: string) => void;
  onEnterDemoAdmin: () => void;
  onOpenHostingGuide: () => void;
}

export function LoginPortal({
  isStudentLinkMode,
  authLoading,
  authError,
  authUnauthorizedDomain = null,
  onLoginStudentGoogle,
  onLoginStudentCredentials,
  onLoginAdminGoogle,
  demoStudents,
  onEnterDemoStudent,
  onEnterDemoAdmin,
  onOpenHostingGuide,
}: LoginPortalProps) {
  const [selectedDemoStudentUid, setSelectedDemoStudentUid] = useState(
    demoStudents[0]?.uid ?? ''
  );
  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [checkingCreds, setCheckingCreds] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const handleCopyDomain = async (domain: string) => {
    try {
      await navigator.clipboard.writeText(domain);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2500);
    } catch {
      // ignore in restricted frames
    }
  };

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingCreds(true);
    setCredError(null);
    try {
      const err = await onLoginStudentCredentials(identifier, pin);
      setCredError(err);
    } finally {
      setCheckingCreds(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 flex flex-col justify-between">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <img
              src="/src/assets/images/emblem_tujuh_kebiasaan_1796183476186.jpg"
              alt="Lambang Jurnal 7 Kebiasaan"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
            />
            <span className="text-sm sm:text-lg font-bold font-display text-slate-900 whitespace-nowrap truncate">
              Jurnal 7 Kebiasaan · SMPN 1 Kemangkon
            </span>
          </div>
          {!isStudentLinkMode && (
            <button
              type="button"
              onClick={onOpenHostingGuide}
              className="text-xs sm:text-sm font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0 min-h-[40px] px-2"
            >
              Panduan Hosting HP
            </button>
          )}
        </div>
      </header>

      {/* Main Portal */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Hero Intro */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
            <p className="text-xs font-medium text-teal-800">
              {isStudentLinkMode
                ? 'Portal Khusus Siswa · SMP NEGERI 1 KEMANGKON'
                : 'Portal Masuk Siswa & Guru Admin'}
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 leading-tight text-balance">
              Jurnal 7 Kebiasaan Anak Indonesia Hebat SMP NEGERI 1 KEMANGKON
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              {isStudentLinkMode
                ? 'Masuk menggunakan akun siswa yang telah didaftarkan oleh Guru/Admin sekolah untuk mencatat 7 kebiasaan baikmu setiap hari. Data jurnal otomatis terkirim ke laporan Admin sekolah.'
                : 'Siswa masuk menggunakan akun yang didaftarkan Admin dari HP masing-masing untuk mengisi jurnal harian. Guru atau wali kelas masuk melalui Portal Admin untuk mendaftarkan akun siswa dan melihat rekap laporan.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 pt-1">
              <span>Akun Terdaftar Admin</span>
              <span aria-hidden="true">·</span>
              <span>Ibadah Islam &amp; Non-Islam</span>
              <span aria-hidden="true">·</span>
              <span>
                {isStudentLinkMode ? 'Tersinkron ke Admin Sekolah' : 'Rekap & Export CSV Admin'}
              </span>
            </div>
          </div>
          <div className="lg:col-span-5 min-h-[200px] bg-gradient-to-br from-teal-800 via-teal-700 to-amber-700">
            <img
              src="/src/assets/images/hero_smp_hebat_1796197594470.jpg"
              alt="Siswa SMP Negeri 1 Kemangkon berseragam putih biru membaca buku dan berolahraga pagi di halaman sekolah"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:h-full"
            />
          </div>
        </div>

        {(authError || credError) && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-900 text-sm rounded-xl px-4 py-3 space-y-2.5"
          >
            <p className="font-medium">{credError || authError}</p>
            {!credError && authUnauthorizedDomain && (
              <div className="bg-white/90 border border-red-200 rounded-lg p-3 space-y-2 text-xs text-slate-700">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">Domain untuk didaftarkan:</span>
                  <code className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono text-slate-900 select-all">
                    {authUnauthorizedDomain}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyDomain(authUnauthorizedDomain)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
                  >
                    {copiedDomain ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedDomain ? 'Domain Disalin!' : 'Salin Domain'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <span className="text-slate-600">
                    Buka <strong>Authentication → Settings → Authorized domains → Add domain</strong>, lalu tempel domain di atas. (Siswa tetap bisa langsung login memakai Username/NISN &amp; PIN tanpa menunggu).
                  </span>
                  <a
                    href={buildFirebaseAuthSettingsUrl(ACTIVE_DATABASE_INFO.projectId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Buka Authorized Domains Firebase</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {isStudentLinkMode ? (
          /* Dedicated Student-Only Login View (no Admin login/menu shown) */
          <section
            aria-labelledby="student-only-login-heading"
            className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="student-only-login-heading" className="text-lg font-bold text-slate-900">
                  Masuk Akun Siswa Terdaftar
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Gunakan Username / NISN dan Kode Akses (PIN) dari Guru Admin, atau masuk dengan email Google / belajar.id terdaftar.
                </p>
              </div>
            </div>

            <form onSubmit={handleCredentialSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="student-only-identifier"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Username / NISN atau Email
                  </label>
                  <input
                    id="student-only-identifier"
                    type="text"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (credError) setCredError(null);
                    }}
                    placeholder="Contoh: 0102837401"
                    autoComplete="username"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor="student-only-pin"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Kode Akses (PIN)
                  </label>
                  <div className="relative">
                    <input
                      id="student-only-pin"
                      type={showPin ? 'text' : 'password'}
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value);
                        if (credError) setCredError(null);
                      }}
                      placeholder="Masukkan PIN dari Admin"
                      autoComplete="current-password"
                      className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((prev) => !prev)}
                      aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-lg"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={checkingCreds}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors disabled:opacity-60"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                <span>{checkingCreds ? 'Memeriksa Akun...' : 'Masuk Jurnal Siswa'}</span>
              </button>
              <p className="text-xs text-slate-500">
                Contoh akun demo terdaftar Admin: NISN <span className="font-mono text-slate-700">0102837401</span> · PIN <span className="font-mono text-slate-700">123456</span>
              </p>
            </form>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <p className="text-xs font-medium text-slate-600">
                Untuk sinkronisasi antar-HP langsung ke database sekolah:
              </p>
              <button
                type="button"
                onClick={onLoginStudentGoogle}
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] text-sm font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>
                  {authLoading
                    ? 'Memeriksa Akun Terdaftar...'
                    : 'Masuk dengan Google / belajar.id Terdaftar'}
                </span>
              </button>
            </div>
          </section>
        ) : (
          /* Standard Dual Role Portal (Main URL) */
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Card 1: Login Siswa Terdaftar */}
              <section
                aria-labelledby="login-siswa-heading"
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
                      <GraduationCap className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 id="login-siswa-heading" className="text-lg font-bold text-slate-900">
                        Login Siswa (Akun Terdaftar Admin)
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Masuk pakai Username/NISN &amp; PIN dari Admin, atau akun Google / belajar.id yang sudah didaftarkan
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleCredentialSubmit} className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="portal-student-id"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Username / NISN
                        </label>
                        <input
                          id="portal-student-id"
                          type="text"
                          value={identifier}
                          onChange={(e) => {
                            setIdentifier(e.target.value);
                            if (credError) setCredError(null);
                          }}
                          placeholder="0102837401"
                          autoComplete="username"
                          className="w-full min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="portal-student-pin"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Kode Akses (PIN)
                        </label>
                        <div className="relative">
                          <input
                            id="portal-student-pin"
                            type={showPin ? 'text' : 'password'}
                            value={pin}
                            onChange={(e) => {
                              setPin(e.target.value);
                              if (credError) setCredError(null);
                            }}
                            placeholder="PIN dari Admin"
                            autoComplete="current-password"
                            className="w-full min-h-[42px] pl-3 pr-10 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPin((prev) => !prev)}
                            aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                            className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-lg"
                          >
                            {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={checkingCreds}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors disabled:opacity-60"
                    >
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                      <span>{checkingCreds ? 'Memeriksa Akun...' : 'Masuk Dengan Akun Terdaftar'}</span>
                    </button>
                    <p className="text-[11px] text-slate-500">
                      Contoh akun demo terdaftar: NISN <span className="font-mono text-slate-700">0102837401</span> · PIN <span className="font-mono text-slate-700">123456</span>
                    </p>
                  </form>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={onLoginStudentGoogle}
                    disabled={authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {authLoading ? 'Memproses Login...' : 'Masuk Sebagai Siswa (Google Terdaftar)'}
                    </span>
                  </button>

                  <div className="pt-1 space-y-2">
                    <p className="text-xs font-medium text-slate-500">
                      Atau pilih simulasi cepat per siswa:
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        aria-label="Pilih akun simulasi siswa"
                        value={selectedDemoStudentUid}
                        onChange={(e) => setSelectedDemoStudentUid(e.target.value)}
                        className="flex-1 min-h-[42px] px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
                      >
                        {demoStudents.map((s) => (
                          <option key={s.uid} value={s.uid}>
                            {s.nama} · Kelas {s.kelas} ({s.agamaLabel})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => onEnterDemoStudent(selectedDemoStudentUid)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[42px] text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors whitespace-nowrap"
                      >
                        <span>Simulasi Siswa</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Card 2: Login Admin / Guru */}
              <section
                aria-labelledby="login-admin-heading"
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 id="login-admin-heading" className="text-lg font-bold text-slate-900">
                        Login Admin / Guru
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Daftarkan akun siswa, bagikan link khusus siswa, dan pantau rekap laporan
                      </p>
                    </div>
                  </div>

                  <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5 leading-relaxed">
                    <li>
                      Masuk menggunakan akun Admin sekolah (<span className="font-mono text-xs">{ADMIN_BOOTSTRAP_EMAIL}</span>).
                    </li>
                    <li>Daftarkan akun siswa (Username/NISN, PIN, dan Email Google/belajar.id) serta salin link tampilan khusus siswa.</li>
                    <li>Pantau rekap 7 kebiasaan per siswa, filter kelas, dan unduh laporan CSV.</li>
                  </ul>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={onLoginAdminGoogle}
                    disabled={authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>{authLoading ? 'Memproses Login...' : 'Masuk Sebagai Admin (Google)'}</span>
                  </button>

                  <div className="pt-2 space-y-2">
                    <p className="text-xs font-medium text-slate-500">
                      Atau masuk dashboard Admin mode pratinjau sekolah:
                    </p>
                    <button
                      type="button"
                      onClick={onEnterDemoAdmin}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors"
                    >
                      <span>Simulasi Login Admin</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </section>
            </div>

            {/* Mobile Tip */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-sm text-slate-700">
                <Smartphone className="w-5 h-5 text-teal-800 shrink-0" aria-hidden="true" />
                <span>
                  Ingin membagikan link khusus siswa dan memasang gratis di HP siswa? Lihat panduan hosting &amp; tautan siswa.
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenHostingGuide}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span>Buka Panduan Hosting</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </main>

      <footer className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-slate-200">
        <span>Jurnal 7 Kebiasaan Anak Indonesia Hebat SMP NEGERI 1 KEMANGKON</span>
        <span>
          {isStudentLinkMode
            ? 'Portal Khusus Siswa Terdaftar'
            : 'Login Siswa Per User & Portal Admin Sekolah'}
        </span>
      </footer>
    </div>
  );
}
