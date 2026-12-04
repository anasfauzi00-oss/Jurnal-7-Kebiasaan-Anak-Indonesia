import React, { useMemo } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Moon,
  Save,
  Sparkles,
  Sun,
  Users,
  Utensils,
} from 'lucide-react';
import type { AgamaMode, JournalEntry } from '../types/journal';
import {
  computeHabitStatus,
  formatIndonesianDate,
  getTodayLocalDate,
} from '../utils/journalLogic';

interface JournalFormProps {
  entry: JournalEntry;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  onChangeEntry: (updated: JournalEntry) => void;
  onSave: () => Promise<void> | void;
  saving: boolean;
  feedback: { type: 'success' | 'error'; text: string } | null;
}

const OLAHRAGA_PRESETS = ['Lari Pagi', 'Senam Pagi', 'Bersepeda', 'Jalan Santai', 'Futsal / Bola'];
const MEMBACA_PRESETS = [
  'Membaca buku pelajaran',
  'Membaca buku cerita / novel',
  'Latihan soal & merangkum',
  'Membaca artikel edukasi',
];
const MASYARAKAT_PRESETS = [
  'Membantu orang tua di rumah',
  'Kerja bakti lingkungan',
  'Belajar kelompok dengan teman',
  'Menjaga kebersihan sekolah',
];
const NON_ISLAM_AGAMA = ['Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Penghayat'];

function getRecentDates(count: number): string[] {
  const today = getTodayLocalDate();
  const [y, m, d] = today.split('-').map(Number);
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(y, m - 1, d - i);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    result.push(`${yy}-${mm}-${dd}`);
  }
  return result;
}

function getShortDayName(isoDate: string): { day: string; num: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  return { day: days[dt.getDay()] ?? '', num: String(d) };
}

export function JournalForm({
  entry,
  selectedDate,
  onChangeDate,
  onChangeEntry,
  onSave,
  saving,
  feedback,
}: JournalFormProps) {
  const status = useMemo(() => computeHabitStatus(entry), [entry]);
  const quickDates = useMemo(() => getRecentDates(5), []);

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (status.percentage / 100) * ringCircumference;

  const setIbadahMode = (mode: AgamaMode) => {
    onChangeEntry({
      ...entry,
      ibadahMode: mode,
    });
  };

  const toggleIslamPrayer = (key: 'subuh' | 'duhur' | 'ashar' | 'magrib' | 'isya') => {
    onChangeEntry({
      ...entry,
      ibadahIslam: {
        ...entry.ibadahIslam,
        [key]: !entry.ibadahIslam[key],
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner & Daily Progress Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-teal-800">
                Gerakan Karakter Pelajar SMP Indonesia
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight text-balance">
                Jurnal 7 Kebiasaan Anak Indonesia Hebat SMP NEGERI 1 KEMANGKON
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Catat kebiasaan positifmu setiap hari langsung dari HP agar terpantau guru dan orang tua.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>7 Kebiasaan Inti</span>
              <span aria-hidden="true">·</span>
              <span>Islam &amp; Non-Islam</span>
              <span aria-hidden="true">·</span>
              <span>Rekap Real-Time</span>
            </div>
          </div>
          <div className="md:col-span-5 relative min-h-[180px] md:min-h-full bg-gradient-to-br from-teal-800 via-teal-700 to-amber-700">
            <img
              src="/src/assets/images/hero_smp_hebat_1796197594470.jpg"
              alt="Siswa SMP Negeri 1 Kemangkon berseragam putih biru membaca buku dan peregangan pagi di halaman sekolah"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:h-full"
            />
          </div>
        </div>

        {/* Progress Summary & Date Selector */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Capaian Tanggal</p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {formatIndonesianDate(selectedDate)}
              </p>
              <p className="text-xs text-slate-600 mt-1 tabular-nums">
                <span className="font-semibold text-teal-800">{status.completedCount} dari 7</span> kebiasaan terisi
              </p>
            </div>
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="#0F766E"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-200"
                />
              </svg>
              <span className="absolute text-xs font-bold font-mono tabular-nums text-slate-900">
                {status.percentage}%
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">Pilih Tanggal Jurnal</span>
              <input
                type="date"
                aria-label="Pilih tanggal jurnal"
                value={selectedDate}
                onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                className="text-xs font-mono tabular-nums px-2.5 py-1.5 min-h-[36px] border border-slate-200 rounded-lg bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {quickDates.map((d) => {
                const { day, num } = getShortDayName(d);
                const active = d === selectedDate;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onChangeDate(d)}
                    className={`flex flex-col items-center justify-center py-2 min-h-[48px] rounded-xl text-xs transition-colors ${
                      active
                        ? 'bg-teal-700 text-white font-semibold'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span className="text-[10px] opacity-80">{day}</span>
                    <span className="font-mono tabular-nums text-sm mt-0.5">{num}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Feedback alert */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2.5 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 7 Habits Grid */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
        className="space-y-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 1. Bangun Pagi */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                  <Sun className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">01. Bangun Pagi</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Catat jam bangun pagi (target sehat sebelum 05:30)
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  status.bangunPagi ? 'text-teal-800' : 'text-slate-400'
                }`}
              >
                {status.bangunPagi ? `Terisi · ${entry.bangunPagiJam}` : 'Belum diisi'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  onChangeEntry({
                    ...entry,
                    bangunPagiDone: !entry.bangunPagiDone,
                    bangunPagiJam: !entry.bangunPagiDone && !entry.bangunPagiJam ? '05:00' : entry.bangunPagiJam,
                  })
                }
                aria-pressed={entry.bangunPagiDone}
                className={`flex items-center justify-between px-4 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors ${
                  entry.bangunPagiDone
                    ? 'bg-teal-50 border-teal-700 text-teal-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>Sudah Bangun Pagi</span>
                <span className={`w-5 h-5 rounded-md flex items-center justify-center ${entry.bangunPagiDone ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white'}`}>
                  {entry.bangunPagiDone && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <label htmlFor="jam-bangun" className="text-xs font-medium text-slate-600 shrink-0 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  Jam:
                </label>
                <input
                  id="jam-bangun"
                  type="time"
                  value={entry.bangunPagiJam}
                  onChange={(e) =>
                    onChangeEntry({
                      ...entry,
                      bangunPagiJam: e.target.value,
                      bangunPagiDone: Boolean(e.target.value),
                    })
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Pilih cepat:</span>
              {['04:30', '05:00', '05:30'].map((jam) => (
                <button
                  key={jam}
                  type="button"
                  onClick={() =>
                    onChangeEntry({ ...entry, bangunPagiJam: jam, bangunPagiDone: true })
                  }
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-mono tabular-nums rounded-lg border transition-colors ${
                    entry.bangunPagiJam === jam && entry.bangunPagiDone
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {jam}
                </button>
              ))}
            </div>
          </section>

          {/* 2. Beribadah (Islam & Non-Islam) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">02. Beribadah</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Islam (Subuh, Duhur, Ashar, Magrib, Isya) dan Non-Islam
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap tabular-nums ${
                  status.beribadah ? 'text-teal-800' : 'text-slate-400'
                }`}
              >
                {entry.ibadahMode === 'islam'
                  ? `${status.ibadahDetailCount}/5 waktu`
                  : status.beribadah
                  ? 'Terlaksana'
                  : 'Belum diisi'}
              </span>
            </div>

            {/* Segmented Mode: Islam / Non-Islam */}
            <div className="inline-flex p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setIbadahMode('islam')}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors ${
                  entry.ibadahMode === 'islam'
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Beribadah Islam
              </button>
              <button
                type="button"
                onClick={() => setIbadahMode('non_islam')}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors ${
                  entry.ibadahMode === 'non_islam'
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Non-Islam
              </button>
            </div>

            {entry.ibadahMode === 'islam' ? (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    { key: 'subuh', label: 'Subuh' },
                    { key: 'duhur', label: 'Duhur' },
                    { key: 'ashar', label: 'Ashar' },
                    { key: 'magrib', label: 'Magrib' },
                    { key: 'isya', label: 'Isya' },
                  ] as const
                ).map((sholat) => {
                  const checked = entry.ibadahIslam[sholat.key];
                  return (
                    <button
                      key={sholat.key}
                      type="button"
                      onClick={() => toggleIslamPrayer(sholat.key)}
                      aria-pressed={checked}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl border text-xs font-medium transition-colors ${
                        checked
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      <span>{sholat.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="non-islam-agama" className="block text-xs font-medium text-slate-600 mb-1">
                      Agama
                    </label>
                    <select
                      id="non-islam-agama"
                      value={entry.ibadahNonIslam.agama}
                      onChange={(e) =>
                        onChangeEntry({
                          ...entry,
                          ibadahNonIslam: { ...entry.ibadahNonIslam, agama: e.target.value },
                        })
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                    >
                      {NON_ISLAM_AGAMA.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="non-islam-jam" className="block text-xs font-medium text-slate-600 mb-1">
                      Jam Ibadah
                    </label>
                    <input
                      id="non-islam-jam"
                      type="time"
                      value={entry.ibadahNonIslam.jam}
                      onChange={(e) =>
                        onChangeEntry({
                          ...entry,
                          ibadahNonIslam: { ...entry.ibadahNonIslam, jam: e.target.value },
                        })
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeEntry({
                          ...entry,
                          ibadahNonIslam: {
                            ...entry.ibadahNonIslam,
                            terlaksana: !entry.ibadahNonIslam.terlaksana,
                          },
                        })
                      }
                      aria-pressed={entry.ibadahNonIslam.terlaksana}
                      className={`w-full flex items-center justify-center gap-2 px-3 py-2 min-h-[44px] rounded-xl border text-xs font-medium transition-colors ${
                        entry.ibadahNonIslam.terlaksana
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {entry.ibadahNonIslam.terlaksana && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span>Sudah Beribadah</span>
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="non-islam-kegiatan" className="block text-xs font-medium text-slate-600 mb-1">
                    Kegiatan Ibadah Harian
                  </label>
                  <input
                    id="non-islam-kegiatan"
                    type="text"
                    maxLength={250}
                    value={entry.ibadahNonIslam.kegiatan}
                    onChange={(e) =>
                      onChangeEntry({
                        ...entry,
                        ibadahNonIslam: {
                          ...entry.ibadahNonIslam,
                          kegiatan: e.target.value,
                          terlaksana: e.target.value.trim().length > 0 ? true : entry.ibadahNonIslam.terlaksana,
                        },
                      })
                    }
                    placeholder="Contoh: Doa pagi dan membaca renungan harian / Trisandya"
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>
              </div>
            )}
          </section>

          {/* 3. Berolah Raga */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center shrink-0">
                  <Dumbbell className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">03. Berolah Raga</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tertera tanggal dan jenis kegiatan olahraga
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  status.berolahraga ? 'text-teal-800' : 'text-slate-400'
                }`}
              >
                {status.berolahraga ? 'Terlaksana' : 'Belum diisi'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  onChangeEntry({ ...entry, olahragaDone: !entry.olahragaDone })
                }
                aria-pressed={entry.olahragaDone}
                className={`flex items-center justify-between px-4 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors ${
                  entry.olahragaDone
                    ? 'bg-teal-50 border-teal-700 text-teal-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>Sudah Berolahraga</span>
                <span className={`w-5 h-5 rounded-md flex items-center justify-center ${entry.olahragaDone ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white'}`}>
                  {entry.olahragaDone && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <label htmlFor="olahraga-tanggal" className="text-xs font-medium text-slate-600 shrink-0 flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                  Tanggal:
                </label>
                <input
                  id="olahraga-tanggal"
                  type="date"
                  value={entry.olahragaTanggal}
                  onChange={(e) =>
                    onChangeEntry({ ...entry, olahragaTanggal: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="olahraga-kegiatan" className="block text-xs font-medium text-slate-600 mb-1.5">
                Kegiatan Olahraga
              </label>
              <input
                id="olahraga-kegiatan"
                type="text"
                maxLength={200}
                value={entry.olahragaKegiatan}
                onChange={(e) =>
                  onChangeEntry({
                    ...entry,
                    olahragaKegiatan: e.target.value,
                    olahragaDone: e.target.value.trim().length > 0 ? true : entry.olahragaDone,
                  })
                }
                placeholder="Contoh: Lari pagi 20 menit / Senam kebugaran"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {OLAHRAGA_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onChangeEntry({
                      ...entry,
                      olahragaKegiatan: preset,
                      olahragaDone: true,
                    })
                  }
                  className="px-2.5 py-1.5 min-h-[34px] text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </section>

          {/* 4. Gemar Membaca */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">04. Gemar Membaca</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tertera tanggal dan kegiatan belajar atau membaca
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  status.gemarMembaca ? 'text-teal-800' : 'text-slate-400'
                }`}
              >
                {status.gemarMembaca ? 'Terlaksana' : 'Belum diisi'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  onChangeEntry({ ...entry, membacaDone: !entry.membacaDone })
                }
                aria-pressed={entry.membacaDone}
                className={`flex items-center justify-between px-4 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors ${
                  entry.membacaDone
                    ? 'bg-teal-50 border-teal-700 text-teal-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>Sudah Membaca / Belajar</span>
                <span className={`w-5 h-5 rounded-md flex items-center justify-center ${entry.membacaDone ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white'}`}>
                  {entry.membacaDone && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <label htmlFor="membaca-tanggal" className="text-xs font-medium text-slate-600 shrink-0 flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                  Tanggal:
                </label>
                <input
                  id="membaca-tanggal"
                  type="date"
                  value={entry.membacaTanggal}
                  onChange={(e) =>
                    onChangeEntry({ ...entry, membacaTanggal: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="membaca-kegiatan" className="block text-xs font-medium text-slate-600 mb-1.5">
                Kegiatan Belajar / Judul Bacaan
              </label>
              <input
                id="membaca-kegiatan"
                type="text"
                maxLength={250}
                value={entry.membacaKegiatan}
                onChange={(e) =>
                  onChangeEntry({
                    ...entry,
                    membacaKegiatan: e.target.value,
                    membacaDone: e.target.value.trim().length > 0 ? true : entry.membacaDone,
                  })
                }
                placeholder="Contoh: Membaca buku IPA Bab 3 dan membuat rangkuman"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {MEMBACA_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onChangeEntry({
                      ...entry,
                      membacaKegiatan: preset,
                      membacaDone: true,
                    })
                  }
                  className="px-2.5 py-1.5 min-h-[34px] text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </section>

          {/* 5. Makan Sehat */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-lime-50 border border-lime-200 text-lime-800 flex items-center justify-center shrink-0">
                  <Utensils className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">05. Makan Sehat</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tertera tanggal serta asupan bergizi Pagi, Siang, dan Malam
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label htmlFor="makan-tanggal" className="text-xs font-medium text-slate-600 flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                  Tanggal:
                </label>
                <input
                  id="makan-tanggal"
                  type="date"
                  value={entry.makanTanggal}
                  onChange={(e) =>
                    onChangeEntry({ ...entry, makanTanggal: e.target.value })
                  }
                  className="min-h-[40px] px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
                <span
                  className={`text-xs font-medium whitespace-nowrap tabular-nums ${
                    status.makanSehat ? 'text-teal-800' : 'text-slate-400'
                  }`}
                >
                  {status.makanCount}/3 waktu
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  {
                    flagKey: 'makanPagi',
                    menuKey: 'makanPagiMenu',
                    label: 'Makan Pagi',
                    placeholder: 'Contoh: Nasi, telur dadar, sayur bayam',
                  },
                  {
                    flagKey: 'makanSiang',
                    menuKey: 'makanSiangMenu',
                    label: 'Makan Siang',
                    placeholder: 'Contoh: Nasi, ikan/ayam, sayur sop, buah',
                  },
                  {
                    flagKey: 'makanMalam',
                    menuKey: 'makanMalamMenu',
                    label: 'Makan Malam',
                    placeholder: 'Contoh: Nasi, tempe tahu, tumis kangkung',
                  },
                ] as const
              ).map((meal) => {
                const checked = entry[meal.flagKey];
                const menuVal = entry[meal.menuKey];
                return (
                  <div
                    key={meal.flagKey}
                    className={`p-3.5 rounded-xl border transition-colors space-y-2.5 ${
                      checked ? 'bg-teal-50/50 border-teal-300' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onChangeEntry({ ...entry, [meal.flagKey]: !checked })
                      }
                      aria-pressed={checked}
                      className="w-full flex items-center justify-between min-h-[40px] text-sm font-medium text-slate-900"
                    >
                      <span>{meal.label}</span>
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center ${
                          checked ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      </span>
                    </button>
                    <input
                      type="text"
                      aria-label={`Menu ${meal.label}`}
                      maxLength={120}
                      value={menuVal}
                      onChange={(e) =>
                        onChangeEntry({
                          ...entry,
                          [meal.menuKey]: e.target.value,
                          [meal.flagKey]: e.target.value.trim().length > 0 ? true : checked,
                        })
                      }
                      placeholder={meal.placeholder}
                      className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* 6. Bermasyarakat */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">06. Bermasyarakat</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tertera tanggal dan kegiatan sosial di rumah atau lingkungan
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  status.bermasyarakat ? 'text-teal-800' : 'text-slate-400'
                }`}
              >
                {status.bermasyarakat ? 'Terlaksana' : 'Belum diisi'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  onChangeEntry({ ...entry, bermasyarakatDone: !entry.bermasyarakatDone })
                }
                aria-pressed={entry.bermasyarakatDone}
                className={`flex items-center justify-between px-4 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors ${
                  entry.bermasyarakatDone
                    ? 'bg-teal-50 border-teal-700 text-teal-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>Sudah Bermasyarakat</span>
                <span className={`w-5 h-5 rounded-md flex items-center justify-center ${entry.bermasyarakatDone ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white'}`}>
                  {entry.bermasyarakatDone && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <label htmlFor="masyarakat-tanggal" className="text-xs font-medium text-slate-600 shrink-0 flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                  Tanggal:
                </label>
                <input
                  id="masyarakat-tanggal"
                  type="date"
                  value={entry.bermasyarakatTanggal}
                  onChange={(e) =>
                    onChangeEntry({ ...entry, bermasyarakatTanggal: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="masyarakat-kegiatan" className="block text-xs font-medium text-slate-600 mb-1.5">
                Kegiatan Masyarakat
              </label>
              <input
                id="masyarakat-kegiatan"
                type="text"
                maxLength={250}
                value={entry.bermasyarakatKegiatan}
                onChange={(e) =>
                  onChangeEntry({
                    ...entry,
                    bermasyarakatKegiatan: e.target.value,
                    bermasyarakatDone: e.target.value.trim().length > 0 ? true : entry.bermasyarakatDone,
                  })
                }
                placeholder="Contoh: Membantu orang tua / Gotong royong membersihkan taman"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {MASYARAKAT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onChangeEntry({
                      ...entry,
                      bermasyarakatKegiatan: preset,
                      bermasyarakatDone: true,
                    })
                  }
                  className="px-2.5 py-1.5 min-h-[34px] text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </section>

          {/* 7. Tidur Cepat */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center shrink-0">
                  <Moon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">07. Tidur Cepat</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Catat jam tidur malam (target sehat sebelum 21:30)
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  status.tidurCepat ? 'text-teal-800' : 'text-slate-400'
                }`}
              >
                {status.tidurCepat ? `Terisi · ${entry.tidurCepatJam}` : 'Belum diisi'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  onChangeEntry({
                    ...entry,
                    tidurCepatDone: !entry.tidurCepatDone,
                    tidurCepatJam: !entry.tidurCepatDone && !entry.tidurCepatJam ? '21:00' : entry.tidurCepatJam,
                  })
                }
                aria-pressed={entry.tidurCepatDone}
                className={`flex items-center justify-between px-4 py-2.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors ${
                  entry.tidurCepatDone
                    ? 'bg-teal-50 border-teal-700 text-teal-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>Sudah Tidur Cepat</span>
                <span className={`w-5 h-5 rounded-md flex items-center justify-center ${entry.tidurCepatDone ? 'bg-teal-700 text-white' : 'border border-slate-300 bg-white'}`}>
                  {entry.tidurCepatDone && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <label htmlFor="jam-tidur" className="text-xs font-medium text-slate-600 shrink-0 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  Jam:
                </label>
                <input
                  id="jam-tidur"
                  type="time"
                  value={entry.tidurCepatJam}
                  onChange={(e) =>
                    onChangeEntry({
                      ...entry,
                      tidurCepatJam: e.target.value,
                      tidurCepatDone: Boolean(e.target.value),
                    })
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Pilih cepat:</span>
              {['20:30', '21:00', '21:30'].map((jam) => (
                <button
                  key={jam}
                  type="button"
                  onClick={() =>
                    onChangeEntry({ ...entry, tidurCepatJam: jam, tidurCepatDone: true })
                  }
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-mono tabular-nums rounded-lg border transition-colors ${
                    entry.tidurCepatJam === jam && entry.tidurCepatDone
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {jam}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Feedback near submit button so validation/save status is immediately visible */}
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2.5 border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Submit Action Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Siap menyimpan jurnal tanggal {formatIndonesianDate(selectedDate)}?
            </p>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Total tercatat: {status.completedCount} dari 7 kebiasaan ({status.percentage}%)
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Menyimpan Jurnal...' : 'Simpan Jurnal Hari Ini'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
