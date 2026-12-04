import React from 'react';
import { Calendar, Edit3, PlusCircle } from 'lucide-react';
import type { JournalEntry, StudentProfile } from '../types/journal';
import { SCHOOL_NAME, computeHabitStatus, formatIndonesianDate } from '../utils/journalLogic';

interface StudentHistoryViewProps {
  student: StudentProfile;
  entries: JournalEntry[];
  onOpenDate: (tanggal: string) => void;
}

export function StudentHistoryView({
  student,
  entries,
  onOpenDate,
}: StudentHistoryViewProps) {
  const sorted = [...entries].sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-teal-800">
            {SCHOOL_NAME}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">Riwayat Jurnal Saya</h1>
          <p className="text-sm text-slate-600 mt-1">
            {student.nama} · Kelas {student.kelas} · {sorted.length} hari tercatat
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenDate(sorted[0]?.tanggal || new Date().toISOString().slice(0, 10))}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          <span>Isi Jurnal Hari Ini</span>
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
          <Calendar className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">Belum Ada Riwayat Tersimpan</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Mulai isi jurnal 7 kebiasaan hari ini di halaman Jurnal Harian agar perkembanganmu tercatat rapi.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sorted.map((entry) => {
            const status = computeHabitStatus(entry);
            const sholatAktif = [
              entry.ibadahIslam.subuh && 'Subuh',
              entry.ibadahIslam.duhur && 'Duhur',
              entry.ibadahIslam.ashar && 'Ashar',
              entry.ibadahIslam.magrib && 'Magrib',
              entry.ibadahIslam.isya && 'Isya',
            ].filter(Boolean);

            const makanAktif = [
              entry.makanPagi && 'Pagi',
              entry.makanSiang && 'Siang',
              entry.makanMalam && 'Malam',
            ].filter(Boolean);

            return (
              <article
                key={entry.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {formatIndonesianDate(entry.tanggal)}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      Capaian: {status.completedCount}/7 kebiasaan ({status.percentage}%)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDate(entry.tanggal)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors self-start sm:self-auto"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Tanggal Ini</span>
                  </button>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 text-xs">
                  <div>
                    <dt className="text-slate-500">01. Bangun Pagi</dt>
                    <dd className="text-slate-900 font-medium mt-0.5 font-mono tabular-nums">
                      {status.bangunPagi ? `Jam ${entry.bangunPagiJam}` : 'Belum diisi'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">02. Beribadah ({entry.ibadahMode === 'islam' ? 'Islam' : entry.ibadahNonIslam.agama})</dt>
                    <dd className="text-slate-900 font-medium mt-0.5">
                      {entry.ibadahMode === 'islam'
                        ? sholatAktif.length > 0
                          ? sholatAktif.join(', ')
                          : 'Belum diisi'
                        : status.beribadah
                        ? `${entry.ibadahNonIslam.jam ? `${entry.ibadahNonIslam.jam} · ` : ''}${entry.ibadahNonIslam.kegiatan}`
                        : 'Belum diisi'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">03. Berolah Raga</dt>
                    <dd className="text-slate-900 font-medium mt-0.5">
                      {status.berolahraga
                        ? `${formatIndonesianDate(entry.olahragaTanggal)} · ${entry.olahragaKegiatan}`
                        : 'Belum diisi'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">04. Gemar Membaca</dt>
                    <dd className="text-slate-900 font-medium mt-0.5">
                      {status.gemarMembaca
                        ? `${formatIndonesianDate(entry.membacaTanggal)} · ${entry.membacaKegiatan}`
                        : 'Belum diisi'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">05. Makan Sehat</dt>
                    <dd className="text-slate-900 font-medium mt-0.5">
                      {status.makanSehat
                        ? `${formatIndonesianDate(entry.makanTanggal)} · ${makanAktif.join(', ')}`
                        : 'Belum diisi'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">06. Bermasyarakat</dt>
                    <dd className="text-slate-900 font-medium mt-0.5">
                      {status.bermasyarakat
                        ? `${formatIndonesianDate(entry.bermasyarakatTanggal)} · ${entry.bermasyarakatKegiatan}`
                        : 'Belum diisi'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">07. Tidur Cepat</dt>
                    <dd className="text-slate-900 font-medium mt-0.5 font-mono tabular-nums">
                      {status.tidurCepat ? `Jam ${entry.tidurCepatJam}` : 'Belum diisi'}
                    </dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
