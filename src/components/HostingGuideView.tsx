import React, { useState } from 'react';
import { Check, Copy, Database, ExternalLink, Server, Smartphone } from 'lucide-react';
import rtdbRulesRaw from '../../database.rules.json?raw';
import { ACTIVE_DATABASE_INFO } from '../lib/firebase';
import { buildFirebaseAuthSettingsUrl, buildStudentLinkUrl } from '../utils/journalLogic';

export function HostingGuideView() {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://jurnal-7-kebiasaan.web.app';
  const studentShareUrl = buildStudentLinkUrl(origin);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [copiedRtdbRules, setCopiedRtdbRules] = useState(false);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(studentShareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback ignored in restricted frames
    }
  };

  const waMessage = `Assalamu'alaikum / Salam Sejahtera anak-anak.\nSilakan isi *Jurnal 7 Kebiasaan Anak Indonesia Hebat SMP NEGERI 1 KEMANGKON* setiap hari melalui HP masing-masing di link khusus siswa berikut:\n${studentShareUrl}\n\nCara masuk & pasang di HP:\n1. Buka tautan lewat Chrome (Android) atau Safari (iPhone).\n2. Masuk pakai Username/NISN & Kode PIN atau email Google/belajar.id yang didaftarkan Guru Admin.\n3. Pilih menu titik tiga / Bagikan -> "Tambahkan ke Layar Utama" agar seperti aplikasi HP.`;

  const handleCopyWa = async () => {
    try {
      await navigator.clipboard.writeText(waMessage);
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleCopyRtdbRules = async () => {
    try {
      await navigator.clipboard.writeText(rtdbRulesRaw);
      setCopiedRtdbRules(true);
      setTimeout(() => setCopiedRtdbRules(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Emblem */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          <img
            src="/src/assets/images/emblem_tujuh_kebiasaan_1796183476186.jpg"
            alt="Lambang Jurnal 7 Kebiasaan Anak Indonesia Hebat SMP NEGERI 1 KEMANGKON"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
          />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Cara Hosting Web Gratis untuk Siswa Per HP
            </h1>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Panduan praktis agar aplikasi ini bisa diakses gratis oleh seluruh siswa dari HP masing-masing tanpa perlu install APK.
            </p>
          </div>
        </div>
      </div>

      {/* Share Link Box */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <ExternalLink className="w-5 h-5 text-teal-800" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            01. Bagikan Link Khusus Siswa ke Grup WhatsApp Kelas
          </h2>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          Tautan di bawah sudah memakai mode khusus siswa (<strong>?mode=siswa</strong>), sehingga tampilan awal di HP siswa hanya menampilkan login siswa tanpa menu Admin, sementara seluruh data jurnal tetap masuk ke Rekap Admin:
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            type="text"
            readOnly
            aria-label="Tautan khusus siswa"
            value={studentShareUrl}
            className="flex-1 min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
          />
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
          >
            {copiedLink ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
            <span>{copiedLink ? 'Link Siswa Disalin' : 'Salin Link Siswa'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyWa}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors whitespace-nowrap"
          >
            {copiedWa ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
            <span>{copiedWa ? 'Pesan WA Disalin' : 'Salin Pesan WA Siswa'}</span>
          </button>
        </div>
        {origin.includes('localhost') && (
          <p className="text-xs text-slate-500">
            Catatan: Anda sedang membuka pratinjau lokal. Setelah aplikasi dipublikasikan (via tombol Share atau Vercel/Firebase Hosting), kolom ini otomatis menampilkan alamat web publik dengan akhiran <code className="font-mono">/?mode=siswa</code> untuk dibagikan ke HP siswa.
          </p>
        )}
      </section>

      {/* 2 Free Hosting Options */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Option A: Firebase Hosting */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-teal-800" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              02. Hosting Gratis via Firebase Hosting (Spark Plan)
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Karena database &amp; login Google aplikasi ini sudah memakai <strong>Firebase</strong>, Firebase Hosting memberikan kuota gratis (10 GB/bulan) dan domain otomatis ber-HTTPS (<code className="font-mono text-xs">.web.app</code>).
          </p>
          <ol className="space-y-2.5 text-sm text-slate-700 list-decimal pl-5">
            <li>
              Unduh kode aplikasi ini, lalu buka terminal di folder proyek dan pasang Firebase CLI:
              <pre className="mt-1.5 p-3 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto">
                npm install -g firebase-tools
              </pre>
            </li>
            <li>
              Login dan inisialisasi hosting (arahkan folder publik ke <code className="font-mono text-xs">dist</code> dan pilih Single-Page App = Yes):
              <pre className="mt-1.5 p-3 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto">
                firebase login{'\n'}firebase init hosting
              </pre>
            </li>
            <li>
              Bangun aplikasi versi produksi dan unggah ke server gratis Firebase:
              <pre className="mt-1.5 p-3 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto">
                npm run build{'\n'}firebase deploy --only hosting
              </pre>
            </li>
          </ol>
        </section>

        {/* Option B: Vercel / Netlify */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-teal-800" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              03. Hosting Gratis via Vercel atau Netlify
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Alternatif gratis tanpa perintah terminal rumit: cukup unggah kode ke GitHub lalu hubungkan ke <strong>Vercel</strong> atau <strong>Netlify</strong>.
          </p>
          <ol className="space-y-2.5 text-sm text-slate-700 list-decimal pl-5">
            <li>
              Unggah folder proyek ke repositori GitHub sekolah/guru (bisa akun gratis).
            </li>
            <li>
              Masuk ke <strong>vercel.com</strong> atau <strong>app.netlify.com</strong>, klik <em>Add New Project</em>, pilih repositori tersebut:
              <div className="mt-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 space-y-1">
                <div>Build Command: npm run build</div>
                <div>Output Directory: dist</div>
              </div>
            </li>
            <li>
              <strong>Langkah Penting Login Google (Mencegah error auth/unauthorized-domain):</strong> Setelah dapat domain (misal <code className="font-mono text-xs">jurnal-smp.vercel.app</code> atau domain pratinjau <code className="font-mono text-xs">{typeof window !== 'undefined' ? window.location.hostname : 'domain-anda'}</code>), buka{' '}
              <a
                href={buildFirebaseAuthSettingsUrl(ACTIVE_DATABASE_INFO.projectId)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-teal-800 underline hover:text-teal-900"
              >
                Firebase Console &gt; Authentication &gt; Settings &gt; Authorized domains
              </a>
              , lalu klik <strong>Add domain</strong> agar Guru Admin &amp; siswa bisa login Google.
            </li>
          </ol>
        </section>
      </div>

      {/* Add to Home Screen Mobile Guide */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Smartphone className="w-5 h-5 text-teal-800" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            04. Cara Siswa Pasang di Layar Utama HP (Seperti Aplikasi Tanpa Play Store)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-700">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <h3 className="font-semibold text-slate-900">Pengguna HP Android (Google Chrome)</h3>
            <ol className="list-decimal pl-5 space-y-1 text-xs sm:text-sm leading-relaxed">
              <li>Buka link jurnal di aplikasi <strong>Google Chrome</strong>.</li>
              <li>Ketuk ikon titik tiga (<strong>⋮</strong>) di pojok kanan atas layar.</li>
              <li>Pilih menu <strong>&ldquo;Tambahkan ke layar utama&rdquo;</strong> atau <strong>&ldquo;Install app&rdquo;</strong>.</li>
              <li>Ikon <strong>7 Kebiasaan</strong> langsung muncul di menu depan HP siswa.</li>
            </ol>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <h3 className="font-semibold text-slate-900">Pengguna iPhone / iPad (Safari)</h3>
            <ol className="list-decimal pl-5 space-y-1 text-xs sm:text-sm leading-relaxed">
              <li>Buka link jurnal melalui browser <strong>Safari</strong>.</li>
              <li>Ketuk ikon <strong>Bagikan (Share)</strong> di bagian bawah layar.</li>
              <li>Gulir ke bawah dan pilih <strong>&ldquo;Tambah ke Layar Utama&rdquo;</strong>.</li>
              <li>Ketuk <strong>Tambah</strong> agar siswa bisa membuka jurnal satu ketukan setiap hari.</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Firebase Console & Realtime Database Guide */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-teal-800" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              05. Membuka &amp; Memakai Database di Firebase Console (Sinkronisasi Real-Time)
            </h2>
          </div>
          <a
            href={ACTIVE_DATABASE_INFO.consoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Buka Firebase Console Sekarang</span>
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-700">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <h3 className="font-semibold text-slate-900">
              A. Melihat Data Real-Time Bawaan di Firebase Console
            </h3>
            <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm leading-relaxed">
              <li>
                Proyek aktif memakai sinkronisasi real-time pada ID database{' '}
                <code className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-slate-200">
                  {ACTIVE_DATABASE_INFO.firestoreDatabaseId}
                </code>
                .
              </li>
              <li>
                Di Firebase Console, pilih menu <strong>Firestore Database</strong> lalu ganti dropdown database dari{' '}
                <code className="font-mono text-xs">(default)</code> ke{' '}
                <code className="font-mono text-xs">{ACTIVE_DATABASE_INFO.firestoreDatabaseId}</code> agar tabel{' '}
                <strong>students</strong>, <strong>journal_entries</strong>, dan <strong>pin_journal_entries</strong> terlihat.
              </li>
              <li>
                Siswa yang login lewat <strong>Username/NISN &amp; PIN</strong> maupun <strong>Google / belajar.id</strong> langsung tersinkron otomatis ke Firebase Console dan Rekap Admin secara real-time.
              </li>
            </ol>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <h3 className="font-semibold text-slate-900">
              B. Memakai Firebase Realtime Database (RTDB) Sendiri
            </h3>
            <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm leading-relaxed">
              <li>
                Buka Firebase Console &gt; <strong>Realtime Database</strong> &gt; klik <strong>Create Database</strong>, lalu salin URL databasenya (contoh:{' '}
                <code className="font-mono text-xs">https://proyek-default-rtdb.firebaseio.com</code>).
              </li>
              <li>
                Wajib tempel isi aturan terbaru ke tab <strong>Rules</strong> di Realtime Database lalu klik <strong>Publish</strong> agar siswa PIN dapat menyimpan ke <code className="font-mono text-xs">pin_journal_entries</code> dan langsung masuk ke Admin:
              </li>
              <li>
                Tambahkan variabel <code className="font-mono text-xs">VITE_FIREBASE_DATABASE_URL</code> di pengaturan Environment Vercel/Netlify atau file <code className="font-mono text-xs">.env</code>, lalu redeploy.
              </li>
            </ol>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyRtdbRules}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
              >
                {copiedRtdbRules ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{copiedRtdbRules ? 'Aturan RTDB Disalin!' : 'Salin Aturan database.rules.json'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
