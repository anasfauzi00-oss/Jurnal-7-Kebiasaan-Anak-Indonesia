import type {
  DailySortOption,
  DetailedDailyRecapRow,
  HabitStatusSummary,
  JournalEntry,
  ModalEntrySortOption,
  NavTab,
  RegisteredStudent,
  StudentProfile,
  StudentRecapRow,
} from '../types/journal';

export const SCHOOL_NAME = 'SMP NEGERI 1 KEMANGKON';
export const ADMIN_BOOTSTRAP_EMAIL = 'anasfauzi00@admin.smp.belajar.id';

export type UserRole = 'admin' | 'student';

export function getVisibleTabsForRole(
  role: UserRole,
  isStudentLinkMode = false
): NavTab[] {
  if (role === 'admin' && !isStudentLinkMode) {
    return ['admin', 'jurnal', 'riwayat', 'hosting'];
  }
  if (isStudentLinkMode) {
    return ['jurnal', 'riwayat'];
  }
  return ['jurnal', 'riwayat', 'hosting'];
}

export function isStudentOnlyLinkLocation(pathname: string, search: string): boolean {
  const normalizedPath = pathname.replace(/\/+$/, '').toLowerCase();
  if (normalizedPath === '/siswa') return true;
  const params = new URLSearchParams(search);
  return params.get('mode') === 'siswa' || params.get('role') === 'siswa';
}

export function buildStudentLinkUrl(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}/?mode=siswa`;
}

export function normalizeEmailDocId(email: string): string {
  return (
    'email_' +
    email
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
  ).slice(0, 140);
}

export function buildRegisteredStudentDocId(username: string, email: string): string {
  if (email.trim().length > 0) {
    return normalizeEmailDocId(email);
  }
  return (
    'user_' +
    username
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
  ).slice(0, 140);
}

// Pure-TS synchronous SHA-256 so student PIN hashing works in both HTTPS, HTTP LAN, and node:test
export function sha256Hex(input: string): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

export function hashStudentPin(username: string, pin: string): string {
  const normalizedUser = username.trim().toLowerCase();
  const normalizedPin = pin.trim();
  if (!normalizedPin) return '';
  return sha256Hex(`smpn1k:${normalizedUser}:${normalizedPin}`);
}

export function verifyStudentPin(
  username: string,
  pin: string,
  expectedHash: string
): boolean {
  if (!expectedHash || !pin.trim()) return false;
  return hashStudentPin(username, pin) === expectedHash;
}

export function buildStudentCredentialId(identifier: string, pin: string): string {
  const cleanId = identifier.trim().toLowerCase();
  const cleanPin = pin.trim();
  return `cred_${sha256Hex(`smpn1k_cred:${cleanId}:${cleanPin}`)}`;
}

export function buildStudentCredentialVariants(
  username: string,
  pin: string,
  email = ''
): string[] {
  const cleanPin = pin.trim();
  if (!cleanPin) return [];
  const identifiers = new Set<string>();
  const cleanUser = username.trim().toLowerCase();
  if (cleanUser) {
    identifiers.add(cleanUser);
    if (/^\d+$/.test(cleanUser)) {
      const noZero = cleanUser.replace(/^0+/, '');
      if (noZero) identifiers.add(noZero);
    }
  }
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail) {
    identifiers.add(cleanEmail);
  }
  return Array.from(identifiers).map((id) => buildStudentCredentialId(id, cleanPin));
}

export function validateRegisteredStudentInput(
  input: {
    username: string;
    nama: string;
    kelas: string;
    email: string;
    pin: string;
    agamaLabel: string;
  },
  requirePin = true
): string | null {
  const uname = input.username.trim();
  if (!/^[a-zA-Z0-9._-]{3,50}$/.test(uname)) {
    return 'Username / NISN wajib 3–50 karakter (huruf, angka, titik, _ atau -).';
  }
  if (input.nama.trim().length < 2) {
    return 'Nama lengkap siswa minimal 2 karakter.';
  }
  if (input.kelas.trim().length < 1) {
    return 'Kelas siswa wajib diisi (contoh: 7A).';
  }
  const email = input.email.trim();
  if (email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Format email Google / belajar.id siswa tidak valid.';
  }
  if (requirePin && input.pin.trim().length < 4) {
    return 'Kode Akses / PIN siswa minimal 4 karakter.';
  }
  if (input.pin.trim().length > 0 && input.pin.trim().length < 4) {
    return 'Kode Akses / PIN siswa minimal 4 karakter.';
  }
  if (input.agamaLabel.trim().length < 1) {
    return 'Agama siswa wajib diisi.';
  }
  return null;
}

export function authenticateRegisteredStudent(
  identifier: string,
  pin: string,
  registeredList: RegisteredStudent[]
):
  | { ok: true; student: RegisteredStudent }
  | { ok: false; error: string } {
  const cleanId = identifier.trim().toLowerCase();
  const cleanPin = pin.trim();
  if (!cleanId) {
    return { ok: false, error: 'Masukkan Username / NISN atau Email yang didaftarkan Admin.' };
  }
  if (!cleanPin) {
    return { ok: false, error: 'Masukkan Kode Akses (PIN) dari Admin.' };
  }

  const numericStripped = /^\d+$/.test(cleanId) ? cleanId.replace(/^0+/, '') : '';

  const activeList = registeredList.filter((r) => r.active);
  let match = activeList.find((r) => {
    const u = r.username.trim().toLowerCase();
    const n = r.nisn.trim().toLowerCase();
    const em = r.email.trim().toLowerCase();
    if (u === cleanId || n === cleanId || (em.length > 0 && em === cleanId)) {
      return true;
    }
    if (numericStripped) {
      const uNoZero = /^\d+$/.test(u) ? u.replace(/^0+/, '') : '';
      const nNoZero = /^\d+$/.test(n) ? n.replace(/^0+/, '') : '';
      if (uNoZero === numericStripped || nNoZero === numericStripped) {
        return true;
      }
    }
    return false;
  });

  if (!match) {
    // Allow login by exact student name when paired with a matching PIN
    const nameMatches = activeList.filter(
      (r) => r.nama.trim().toLowerCase() === cleanId
    );
    if (nameMatches.length > 0) {
      const verifiedNameMatch = nameMatches.find((r) =>
        verifyStudentPin(r.username, cleanPin, r.pinHash)
      );
      if (verifiedNameMatch) {
        return { ok: true, student: verifiedNameMatch };
      }
      return {
        ok: false,
        error: 'Kode Akses (PIN) salah. Hubungi Guru/Admin jika lupa PIN akun Anda.',
      };
    }

    return {
      ok: false,
      error:
        'Akun siswa tidak ditemukan. Pastikan Username/NISN sudah didaftarkan oleh Admin SMP NEGERI 1 KEMANGKON.',
    };
  }
  if (!verifyStudentPin(match.username, cleanPin, match.pinHash)) {
    return {
      ok: false,
      error: 'Kode Akses (PIN) salah. Hubungi Guru/Admin jika lupa PIN akun Anda.',
    };
  }
  return { ok: true, student: match };
}

export function toStudentProfileFromRegistered(
  reg: RegisteredStudent,
  existingStudents: StudentProfile[] = []
): StudentProfile {
  const cleanEmail = reg.email.trim().toLowerCase();
  const cleanNisn = reg.nisn.trim().toLowerCase();
  const cleanUser = reg.username.trim().toLowerCase();
  const matchedExisting = existingStudents.find(
    (s) =>
      (cleanEmail && s.email.trim().toLowerCase() === cleanEmail) ||
      (cleanNisn && s.nisn.trim().toLowerCase() === cleanNisn) ||
      s.uid === `reg_${reg.id}`
  );
  return {
    uid: matchedExisting?.uid ?? `reg_${reg.id}`,
    nama: reg.nama,
    kelas: reg.kelas,
    nisn: reg.nisn || reg.username,
    agamaMode: reg.agamaMode,
    agamaLabel: reg.agamaLabel,
    email: reg.email,
  };
}

export function mergeStudentsWithRegistered(
  students: StudentProfile[],
  registeredList: RegisteredStudent[]
): StudentProfile[] {
  const result = [...students];
  const existingEmails = new Set(
    students.map((s) => s.email.trim().toLowerCase()).filter(Boolean)
  );
  const existingNisns = new Set(
    students.map((s) => s.nisn.trim().toLowerCase()).filter(Boolean)
  );
  const existingUids = new Set(students.map((s) => s.uid));

  for (const reg of registeredList) {
    const email = reg.email.trim().toLowerCase();
    const nisn = reg.nisn.trim().toLowerCase();
    const fallbackUid = `reg_${reg.id}`;
    if (
      (email && existingEmails.has(email)) ||
      (nisn && existingNisns.has(nisn)) ||
      existingUids.has(fallbackUid)
    ) {
      continue;
    }
    result.push({
      uid: fallbackUid,
      nama: reg.nama,
      kelas: reg.kelas,
      nisn: reg.nisn || reg.username,
      agamaMode: reg.agamaMode,
      agamaLabel: reg.agamaLabel,
      email: reg.email,
    });
  }
  return result;
}

export function validateNewAdminInput(
  uid: string,
  email: string,
  name: string
): string | null {
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(uid.trim())) {
    return 'UID Firebase tidak valid (gunakan 4–128 karakter huruf, angka, _ atau -).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Format email guru/admin tidak valid.';
  }
  if (name.trim().length < 2) {
    return 'Nama lengkap guru/admin minimal 2 karakter.';
  }
  return null;
}

export function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildJournalEntryId(studentUid: string, tanggal: string): string {
  const safeUid = studentUid.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeDate = tanggal.replace(/[^0-9-]/g, '');
  return `${safeUid}_${safeDate}`;
}

export function buildPinJournalEntryId(credId: string, tanggal: string): string | null {
  const cleanCred = credId.trim();
  const cleanDate = tanggal.trim();
  if (!/^cred_[a-f0-9]{64}$/.test(cleanCred)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return null;
  return `${cleanCred}_${cleanDate}`;
}

export function isPinJournalEntryId(entryId: string): boolean {
  return /^cred_[a-f0-9]{64}_\d{4}-\d{2}-\d{2}$/.test(entryId.trim());
}

export function resolveJournalEntryCollection(
  entryId: string
): 'pin_journal_entries' | 'journal_entries' {
  return isPinJournalEntryId(entryId) ? 'pin_journal_entries' : 'journal_entries';
}

export function getRecentDateList(baseDate: string, days = 14): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(baseDate)) return [];
  const [y, m, d] = baseDate.split('-').map(Number);
  const count = Math.max(1, Math.min(60, Math.floor(days)));
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(y, m - 1, d - i);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    result.push(`${yy}-${mm}-${dd}`);
  }
  return result;
}

export function createEmptyJournalEntry(
  student: StudentProfile,
  tanggal: string
): JournalEntry {
  return {
    id: buildJournalEntryId(student.uid, tanggal),
    studentUid: student.uid,
    studentNama: student.nama,
    studentKelas: student.kelas,
    tanggal,
    bangunPagiJam: '',
    bangunPagiDone: false,
    ibadahMode: student.agamaMode,
    ibadahIslam: {
      subuh: false,
      duhur: false,
      ashar: false,
      magrib: false,
      isya: false,
    },
    ibadahNonIslam: {
      agama: student.agamaMode === 'non_islam' ? student.agamaLabel : 'Kristen',
      terlaksana: false,
      kegiatan: '',
      jam: '',
    },
    olahragaTanggal: tanggal,
    olahragaKegiatan: '',
    olahragaDone: false,
    membacaTanggal: tanggal,
    membacaKegiatan: '',
    membacaDone: false,
    makanTanggal: tanggal,
    makanPagi: false,
    makanPagiMenu: '',
    makanSiang: false,
    makanSiangMenu: '',
    makanMalam: false,
    makanMalamMenu: '',
    bermasyarakatTanggal: tanggal,
    bermasyarakatKegiatan: '',
    bermasyarakatDone: false,
    tidurCepatJam: '',
    tidurCepatDone: false,
    completedCount: 0,
  };
}

export function isValidTimeFormat(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

export function isValidDateFormat(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

export function computeHabitStatus(entry: JournalEntry): HabitStatusSummary {
  const bangunPagi = entry.bangunPagiDone && isValidTimeFormat(entry.bangunPagiJam);

  let beribadah = false;
  let ibadahDetailCount = 0;
  let ibadahDetailTotal = 1;

  if (entry.ibadahMode === 'islam') {
    const sholatList = [
      entry.ibadahIslam.subuh,
      entry.ibadahIslam.duhur,
      entry.ibadahIslam.ashar,
      entry.ibadahIslam.magrib,
      entry.ibadahIslam.isya,
    ];
    ibadahDetailCount = sholatList.filter(Boolean).length;
    ibadahDetailTotal = 5;
    beribadah = ibadahDetailCount > 0;
  } else {
    ibadahDetailTotal = 1;
    beribadah =
      entry.ibadahNonIslam.terlaksana &&
      entry.ibadahNonIslam.kegiatan.trim().length > 0;
    ibadahDetailCount = beribadah ? 1 : 0;
  }

  const berolahraga =
    entry.olahragaDone &&
    isValidDateFormat(entry.olahragaTanggal) &&
    entry.olahragaKegiatan.trim().length > 0;

  const gemarMembaca =
    entry.membacaDone &&
    isValidDateFormat(entry.membacaTanggal) &&
    entry.membacaKegiatan.trim().length > 0;

  const makanCount = [
    entry.makanPagi,
    entry.makanSiang,
    entry.makanMalam,
  ].filter(Boolean).length;
  const makanSehat = isValidDateFormat(entry.makanTanggal) && makanCount > 0;

  const bermasyarakat =
    entry.bermasyarakatDone &&
    isValidDateFormat(entry.bermasyarakatTanggal) &&
    entry.bermasyarakatKegiatan.trim().length > 0;

  const tidurCepat = entry.tidurCepatDone && isValidTimeFormat(entry.tidurCepatJam);

  const completedCount = [
    bangunPagi,
    beribadah,
    berolahraga,
    gemarMembaca,
    makanSehat,
    bermasyarakat,
    tidurCepat,
  ].filter(Boolean).length;

  return {
    bangunPagi,
    beribadah,
    ibadahDetailCount,
    ibadahDetailTotal,
    berolahraga,
    gemarMembaca,
    makanSehat,
    makanCount,
    bermasyarakat,
    tidurCepat,
    completedCount,
    percentage: Math.round((completedCount / 7) * 100),
  };
}

export function validateStudentProfile(
  nama: string,
  kelas: string,
  agamaLabel: string
): string | null {
  if (nama.trim().length < 2) {
    return 'Nama lengkap siswa minimal 2 karakter.';
  }
  if (kelas.trim().length < 1) {
    return 'Kelas siswa wajib diisi (contoh: 7A).';
  }
  if (agamaLabel.trim().length < 1) {
    return 'Pilihan agama wajib diisi.';
  }
  return null;
}

export function validateJournalBeforeSave(entry: JournalEntry): string | null {
  if (!isValidDateFormat(entry.tanggal)) {
    return 'Tanggal jurnal tidak valid.';
  }
  if (entry.studentNama.trim().length < 2 || entry.studentKelas.trim().length < 1) {
    return 'Lengkapi nama dan kelas siswa terlebih dahulu.';
  }
  if (entry.bangunPagiDone && !isValidTimeFormat(entry.bangunPagiJam)) {
    return 'Isi jam bangun pagi dengan format HH:MM (contoh: 05:00).';
  }
  if (entry.tidurCepatDone && !isValidTimeFormat(entry.tidurCepatJam)) {
    return 'Isi jam tidur cepat dengan format HH:MM (contoh: 21:00).';
  }
  if (entry.olahragaDone && entry.olahragaKegiatan.trim().length === 0) {
    return 'Tuliskan kegiatan olahraga yang dilakukan.';
  }
  if (entry.membacaDone && entry.membacaKegiatan.trim().length === 0) {
    return 'Tuliskan kegiatan belajar atau judul buku yang dibaca.';
  }
  if (entry.bermasyarakatDone && entry.bermasyarakatKegiatan.trim().length === 0) {
    return 'Tuliskan kegiatan bermasyarakat yang dilakukan.';
  }
  if (
    entry.ibadahMode === 'non_islam' &&
    entry.ibadahNonIslam.terlaksana &&
    entry.ibadahNonIslam.kegiatan.trim().length === 0
  ) {
    return 'Tuliskan keterangan kegiatan ibadah Non-Islam.';
  }
  const status = computeHabitStatus(entry);
  if (status.completedCount === 0) {
    return 'Isi minimal satu dari 7 kebiasaan sebelum menyimpan jurnal.';
  }
  return null;
}

function timeToMinutes(hhmm: string): number | null {
  if (!isValidTimeFormat(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMinutes: number): string {
  const rounded = Math.round(totalMinutes) % (24 * 60);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function aggregateStudentRecaps(
  students: StudentProfile[],
  entries: JournalEntry[],
  options?: {
    kelasFilter?: string;
    searchQuery?: string;
    tanggalFilter?: string;
    tanggalDari?: string;
    tanggalSampai?: string;
    studentUidFilter?: string;
  }
): StudentRecapRow[] {
  const kelasFilter = options?.kelasFilter?.trim() || 'SEMUA';
  const searchQuery = options?.searchQuery?.trim().toLowerCase() || '';
  const tanggalFilter = options?.tanggalFilter?.trim() || '';
  const tanggalDari = options?.tanggalDari?.trim() || '';
  const tanggalSampai = options?.tanggalSampai?.trim() || '';
  const studentUidFilter = options?.studentUidFilter?.trim() || 'SEMUA';

  const entriesByUid = new Map<string, JournalEntry[]>();

  for (const entry of entries) {
    if (tanggalFilter && entry.tanggal !== tanggalFilter) {
      continue;
    }
    if (tanggalDari && entry.tanggal < tanggalDari) {
      continue;
    }
    if (tanggalSampai && entry.tanggal > tanggalSampai) {
      continue;
    }
    const list = entriesByUid.get(entry.studentUid) ?? [];
    list.push(entry);
    entriesByUid.set(entry.studentUid, list);
  }

  // Include students present only in entries if profile wasn't synced separately
  const studentMap = new Map<string, StudentProfile>();
  for (const s of students) {
    studentMap.set(s.uid, s);
  }
  for (const entry of entries) {
    if (!studentMap.has(entry.studentUid)) {
      studentMap.set(entry.studentUid, {
        uid: entry.studentUid,
        nama: entry.studentNama,
        kelas: entry.studentKelas,
        nisn: '-',
        agamaMode: entry.ibadahMode,
        agamaLabel: entry.ibadahMode === 'islam' ? 'Islam' : entry.ibadahNonIslam.agama || 'Non-Islam',
        email: '',
      });
    }
  }

  const rows: StudentRecapRow[] = [];

  for (const student of studentMap.values()) {
    if (studentUidFilter !== 'SEMUA' && student.uid !== studentUidFilter) {
      continue;
    }
    if (kelasFilter !== 'SEMUA' && student.kelas !== kelasFilter) {
      continue;
    }
    if (
      searchQuery &&
      !student.nama.toLowerCase().includes(searchQuery) &&
      !student.kelas.toLowerCase().includes(searchQuery) &&
      !student.nisn.toLowerCase().includes(searchQuery)
    ) {
      continue;
    }

    const studentEntries = [...(entriesByUid.get(student.uid) ?? [])].sort((a, b) =>
      b.tanggal.localeCompare(a.tanggal)
    );

    const totalHari = studentEntries.length;
    let totalCompleted = 0;
    let totalSholatTerisi = 0;
    let totalSholatMaksimal = 0;
    const wakeMinutes: number[] = [];
    const sleepMinutes: number[] = [];

    for (const e of studentEntries) {
      const summary = computeHabitStatus(e);
      totalCompleted += summary.completedCount;
      if (e.ibadahMode === 'islam') {
        totalSholatTerisi += summary.ibadahDetailCount;
        totalSholatMaksimal += 5;
      }
      const wake = e.bangunPagiDone ? timeToMinutes(e.bangunPagiJam) : null;
      if (wake !== null) wakeMinutes.push(wake);

      const sleep = e.tidurCepatDone ? timeToMinutes(e.tidurCepatJam) : null;
      if (sleep !== null) {
        // Handle post-midnight sleep times as >= 24:00 for averaging
        sleepMinutes.push(sleep < 360 ? sleep + 24 * 60 : sleep);
      }
    }

    const rataRataKebiasaan =
      totalHari > 0 ? Number((totalCompleted / totalHari).toFixed(1)) : 0;
    const persentaseKelengkapan =
      totalHari > 0 ? Math.round((totalCompleted / (totalHari * 7)) * 100) : 0;

    const rataJamBangun =
      wakeMinutes.length > 0
        ? minutesToTime(wakeMinutes.reduce((a, b) => a + b, 0) / wakeMinutes.length)
        : '-';
    const rataJamTidur =
      sleepMinutes.length > 0
        ? minutesToTime(sleepMinutes.reduce((a, b) => a + b, 0) / sleepMinutes.length)
        : '-';

    rows.push({
      student,
      totalHari,
      rataRataKebiasaan,
      persentaseKelengkapan,
      totalSholatTerisi,
      totalSholatMaksimal,
      rataJamBangun,
      rataJamTidur,
      entries: studentEntries,
      latestEntry: studentEntries[0] ?? null,
    });
  }

  return rows.sort((a, b) => {
    if (a.student.kelas !== b.student.kelas) {
      return a.student.kelas.localeCompare(b.student.kelas);
    }
    return a.student.nama.localeCompare(b.student.nama);
  });
}

export function formatIbadahDetailText(entry: JournalEntry): string {
  if (entry.ibadahMode === 'islam') {
    const donePrayers: string[] = [];
    if (entry.ibadahIslam.subuh) donePrayers.push('Subuh');
    if (entry.ibadahIslam.duhur) donePrayers.push('Duhur');
    if (entry.ibadahIslam.ashar) donePrayers.push('Ashar');
    if (entry.ibadahIslam.magrib) donePrayers.push('Magrib');
    if (entry.ibadahIslam.isya) donePrayers.push('Isya');
    if (donePrayers.length === 0) return 'Belum diisi (0/5)';
    return `${donePrayers.length}/5 (${donePrayers.join(', ')})`;
  }
  if (entry.ibadahNonIslam.terlaksana && entry.ibadahNonIslam.kegiatan.trim().length > 0) {
    const jamPrefix = entry.ibadahNonIslam.jam ? `Jam ${entry.ibadahNonIslam.jam} · ` : '';
    return `${entry.ibadahNonIslam.agama}: ${jamPrefix}${entry.ibadahNonIslam.kegiatan.trim()}`;
  }
  return 'Belum diisi';
}

export function formatMakanDetailText(entry: JournalEntry): string {
  const parts: string[] = [];
  if (entry.makanPagi) {
    parts.push(`Pagi: ${entry.makanPagiMenu.trim() || 'Terlaksana'}`);
  }
  if (entry.makanSiang) {
    parts.push(`Siang: ${entry.makanSiangMenu.trim() || 'Terlaksana'}`);
  }
  if (entry.makanMalam) {
    parts.push(`Malam: ${entry.makanMalamMenu.trim() || 'Terlaksana'}`);
  }
  if (parts.length === 0) return 'Belum diisi';
  return `${parts.length}/3 (${parts.join(' · ')})`;
}

export function sortEntriesList(
  entries: JournalEntry[],
  sortBy: ModalEntrySortOption = 'tanggal_desc'
): JournalEntry[] {
  return [...entries].sort((a, b) => {
    if (sortBy === 'tanggal_asc') {
      return a.tanggal.localeCompare(b.tanggal);
    }
    if (sortBy === 'skor_desc') {
      const diff = computeHabitStatus(b).completedCount - computeHabitStatus(a).completedCount;
      return diff !== 0 ? diff : b.tanggal.localeCompare(a.tanggal);
    }
    if (sortBy === 'skor_asc') {
      const diff = computeHabitStatus(a).completedCount - computeHabitStatus(b).completedCount;
      return diff !== 0 ? diff : b.tanggal.localeCompare(a.tanggal);
    }
    return b.tanggal.localeCompare(a.tanggal);
  });
}

export function buildDetailedDailyRecaps(
  students: StudentProfile[],
  entries: JournalEntry[],
  options?: {
    kelasFilter?: string;
    searchQuery?: string;
    studentUidFilter?: string;
    tanggalFilter?: string;
    tanggalDari?: string;
    tanggalSampai?: string;
    sortBy?: DailySortOption;
  }
): DetailedDailyRecapRow[] {
  const kelasFilter = options?.kelasFilter?.trim() || 'SEMUA';
  const searchQuery = options?.searchQuery?.trim().toLowerCase() || '';
  const studentUidFilter = options?.studentUidFilter?.trim() || 'SEMUA';
  const tanggalFilter = options?.tanggalFilter?.trim() || '';
  const tanggalDari = options?.tanggalDari?.trim() || '';
  const tanggalSampai = options?.tanggalSampai?.trim() || '';
  const sortBy: DailySortOption = options?.sortBy || 'tanggal_desc';

  const studentByUid = new Map<string, StudentProfile>();
  for (const s of students) {
    studentByUid.set(s.uid, s);
  }

  const rows: DetailedDailyRecapRow[] = [];

  for (const entry of entries) {
    if (tanggalFilter && entry.tanggal !== tanggalFilter) continue;
    if (tanggalDari && entry.tanggal < tanggalDari) continue;
    if (tanggalSampai && entry.tanggal > tanggalSampai) continue;

    const student: StudentProfile = studentByUid.get(entry.studentUid) ?? {
      uid: entry.studentUid,
      nama: entry.studentNama,
      kelas: entry.studentKelas,
      nisn: '-',
      agamaMode: entry.ibadahMode,
      agamaLabel:
        entry.ibadahMode === 'islam' ? 'Islam' : entry.ibadahNonIslam.agama || 'Non-Islam',
      email: '',
    };

    if (studentUidFilter !== 'SEMUA' && student.uid !== studentUidFilter) continue;
    if (kelasFilter !== 'SEMUA' && student.kelas !== kelasFilter) continue;

    if (searchQuery) {
      const haystacks = [
        student.nama,
        student.kelas,
        student.nisn,
        entry.olahragaKegiatan,
        entry.membacaKegiatan,
        entry.bermasyarakatKegiatan,
        entry.makanPagiMenu,
        entry.makanSiangMenu,
        entry.makanMalamMenu,
        entry.ibadahNonIslam.kegiatan,
      ];
      const matched = haystacks.some((h) => h && h.toLowerCase().includes(searchQuery));
      if (!matched) continue;
    }

    const status = computeHabitStatus(entry);
    rows.push({
      entry,
      student,
      status,
      ibadahDetailText: formatIbadahDetailText(entry),
      makanDetailText: formatMakanDetailText(entry),
    });
  }

  return rows.sort((a, b) => {
    if (sortBy === 'tanggal_asc') {
      const d = a.entry.tanggal.localeCompare(b.entry.tanggal);
      if (d !== 0) return d;
      const k = a.student.kelas.localeCompare(b.student.kelas);
      return k !== 0 ? k : a.student.nama.localeCompare(b.student.nama);
    }
    if (sortBy === 'siswa_asc') {
      const n = a.student.nama.localeCompare(b.student.nama);
      if (n !== 0) return n;
      return b.entry.tanggal.localeCompare(a.entry.tanggal);
    }
    if (sortBy === 'kelas_asc') {
      const k = a.student.kelas.localeCompare(b.student.kelas);
      if (k !== 0) return k;
      const n = a.student.nama.localeCompare(b.student.nama);
      if (n !== 0) return n;
      return b.entry.tanggal.localeCompare(a.entry.tanggal);
    }
    if (sortBy === 'skor_desc') {
      const s = b.status.completedCount - a.status.completedCount;
      if (s !== 0) return s;
      const d = b.entry.tanggal.localeCompare(a.entry.tanggal);
      return d !== 0 ? d : a.student.nama.localeCompare(b.student.nama);
    }
    if (sortBy === 'skor_asc') {
      const s = a.status.completedCount - b.status.completedCount;
      if (s !== 0) return s;
      const d = b.entry.tanggal.localeCompare(a.entry.tanggal);
      return d !== 0 ? d : a.student.nama.localeCompare(b.student.nama);
    }
    // Default: tanggal_desc (Hari Terbaru -> Terlama)
    const d = b.entry.tanggal.localeCompare(a.entry.tanggal);
    if (d !== 0) return d;
    const k = a.student.kelas.localeCompare(b.student.kelas);
    return k !== 0 ? k : a.student.nama.localeCompare(b.student.nama);
  });
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecapToCsv(
  students: StudentProfile[],
  entries: JournalEntry[],
  options?: { preserveOrder?: boolean }
): string {
  const headers = [
    'Sekolah',
    'Tanggal Jurnal',
    'Nama Siswa',
    'NISN',
    'Kelas',
    'Agama',
    'Bangun Pagi (Jam)',
    'Ibadah Subuh',
    'Ibadah Duhur',
    'Ibadah Ashar',
    'Ibadah Magrib',
    'Ibadah Isya',
    'Ibadah Non-Islam',
    'Olahraga (Tanggal)',
    'Olahraga (Kegiatan)',
    'Gemar Membaca (Tanggal)',
    'Gemar Membaca (Kegiatan Belajar)',
    'Makan Sehat (Tanggal)',
    'Makan Pagi',
    'Makan Siang',
    'Makan Malam',
    'Bermasyarakat (Tanggal)',
    'Bermasyarakat (Kegiatan)',
    'Tidur Cepat (Jam)',
    'Skor Kebiasaan (/7)',
  ];

  const studentByUid = new Map(students.map((s) => [s.uid, s]));
  const sortedEntries = options?.preserveOrder
    ? [...entries]
    : [...entries].sort((a, b) => {
        if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
        return a.studentNama.localeCompare(b.studentNama);
      });

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const e of sortedEntries) {
    const profile = studentByUid.get(e.studentUid);
    const status = computeHabitStatus(e);
    const agamaDisplay =
      e.ibadahMode === 'islam'
        ? 'Islam'
        : e.ibadahNonIslam.agama || profile?.agamaLabel || 'Non-Islam';

    const nonIslamDisplay =
      e.ibadahMode === 'non_islam'
        ? `${e.ibadahNonIslam.terlaksana ? 'Ya' : 'Belum'}${e.ibadahNonIslam.jam ? ` (${e.ibadahNonIslam.jam})` : ''}: ${e.ibadahNonIslam.kegiatan}`
        : '-';

    const row = [
      SCHOOL_NAME,
      e.tanggal,
      e.studentNama,
      profile?.nisn || '-',
      e.studentKelas,
      agamaDisplay,
      e.bangunPagiDone ? e.bangunPagiJam : 'Belum diisi',
      e.ibadahMode === 'islam' ? (e.ibadahIslam.subuh ? 'Ya' : 'Tidak') : '-',
      e.ibadahMode === 'islam' ? (e.ibadahIslam.duhur ? 'Ya' : 'Tidak') : '-',
      e.ibadahMode === 'islam' ? (e.ibadahIslam.ashar ? 'Ya' : 'Tidak') : '-',
      e.ibadahMode === 'islam' ? (e.ibadahIslam.magrib ? 'Ya' : 'Tidak') : '-',
      e.ibadahMode === 'islam' ? (e.ibadahIslam.isya ? 'Ya' : 'Tidak') : '-',
      nonIslamDisplay,
      e.olahragaDone ? e.olahragaTanggal : '-',
      e.olahragaDone ? e.olahragaKegiatan : 'Belum diisi',
      e.membacaDone ? e.membacaTanggal : '-',
      e.membacaDone ? e.membacaKegiatan : 'Belum diisi',
      e.makanTanggal,
      e.makanPagi ? `Ya (${e.makanPagiMenu || 'Menu sehat'})` : 'Tidak',
      e.makanSiang ? `Ya (${e.makanSiangMenu || 'Menu sehat'})` : 'Tidak',
      e.makanMalam ? `Ya (${e.makanMalamMenu || 'Menu sehat'})` : 'Tidak',
      e.bermasyarakatDone ? e.bermasyarakatTanggal : '-',
      e.bermasyarakatDone ? e.bermasyarakatKegiatan : 'Belum diisi',
      e.tidurCepatDone ? e.tidurCepatJam : 'Belum diisi',
      `${status.completedCount}/7`,
    ];

    lines.push(row.map(escapeCsvCell).join(','));
  }

  return '\uFEFF' + lines.join('\n');
}

export function formatIndonesianDate(isoDate: string): string {
  if (!isValidDateFormat(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  return `${d} ${months[m - 1] ?? ''} ${y}`;
}

export function formatIndonesianDateWithDay(isoDate: string): string {
  if (!isValidDateFormat(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  return `${days[dt.getDay()] ?? ''}, ${formatIndonesianDate(isoDate)}`;
}

export type FirebaseDatabaseEngineMode = 'rtdb' | 'firestore';

export function resolveFirebaseDatabaseEngine(
  envDatabaseUrl?: string,
  configDatabaseUrl?: string
): { mode: FirebaseDatabaseEngineMode; rtdbUrl: string | null } {
  const candidates = [envDatabaseUrl, configDatabaseUrl];
  for (const raw of candidates) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (
      trimmed &&
      /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)\/?$/i.test(
        trimmed
      )
    ) {
      return { mode: 'rtdb', rtdbUrl: trimmed.replace(/\/+$/, '') };
    }
  }
  return { mode: 'firestore', rtdbUrl: null };
}

export function buildFirebaseConsoleDatabaseUrl(params: {
  projectId: string;
  firestoreDatabaseId?: string;
  rtdbUrl?: string | null;
}): string {
  const project = params.projectId.trim();
  if (!project) return 'https://console.firebase.google.com/';
  if (params.rtdbUrl) {
    return `https://console.firebase.google.com/project/${encodeURIComponent(project)}/database`;
  }
  const dbId = params.firestoreDatabaseId?.trim() || '(default)';
  return `https://console.firebase.google.com/project/${encodeURIComponent(project)}/firestore/databases/${encodeURIComponent(dbId)}/data`;
}

export function buildFirebaseAuthSettingsUrl(projectId: string): string {
  const clean = projectId.trim();
  if (!clean) return 'https://console.firebase.google.com/';
  return `https://console.firebase.google.com/project/${encodeURIComponent(clean)}/authentication/settings`;
}

export interface FormattedAuthError {
  message: string;
  unauthorizedDomain: string | null;
}

export function formatFirebaseAuthError(
  error: unknown,
  hostname?: string
): FormattedAuthError {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const combined = `${code} ${raw}`.toLowerCase();
  const cleanHost = (hostname ?? '').trim();

  if (combined.includes('auth/unauthorized-domain')) {
    return {
      unauthorizedDomain: cleanHost || null,
      message: cleanHost
        ? `Domain "${cleanHost}" belum diizinkan untuk Login Google di Firebase. Tambahkan domain ini pada menu Firebase Console → Authentication → Settings → Authorized domains.`
        : 'Domain situs ini belum diizinkan untuk Login Google di Firebase. Tambahkan domain situs pada menu Firebase Console → Authentication → Settings → Authorized domains.',
    };
  }
  if (combined.includes('auth/popup-blocked')) {
    return {
      unauthorizedDomain: null,
      message:
        'Pop-up Login Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.',
    };
  }
  if (
    combined.includes('auth/popup-closed-by-user') ||
    combined.includes('auth/cancelled-popup-request')
  ) {
    return {
      unauthorizedDomain: null,
      message:
        'Jendela Login Google ditutup sebelum proses masuk selesai. Klik tombol masuk untuk mencoba lagi.',
    };
  }
  if (combined.includes('auth/network-request-failed')) {
    return {
      unauthorizedDomain: null,
      message:
        'Koneksi internet terputus saat menghubungi Google. Periksa koneksi Anda lalu coba lagi.',
    };
  }

  return {
    unauthorizedDomain: null,
    message: raw || 'Login Google dibatalkan atau pop-up diblokir browser.',
  };
}


