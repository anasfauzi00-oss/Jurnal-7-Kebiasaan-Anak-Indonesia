export type AgamaMode = 'islam' | 'non_islam';

export type NavTab = 'jurnal' | 'riwayat' | 'admin' | 'hosting';

export interface StudentProfile {
  uid: string;
  nama: string;
  kelas: string;
  nisn: string;
  agamaMode: AgamaMode;
  agamaLabel: string;
  email: string;
}

export interface RegisteredStudent {
  id: string;
  username: string;
  nama: string;
  kelas: string;
  nisn: string;
  email: string;
  pinHash: string;
  agamaMode: AgamaMode;
  agamaLabel: string;
  active: boolean;
  createdByEmail: string;
}

export interface IbadahIslam {
  subuh: boolean;
  duhur: boolean;
  ashar: boolean;
  magrib: boolean;
  isya: boolean;
}

export interface IbadahNonIslam {
  agama: string;
  terlaksana: boolean;
  kegiatan: string;
  jam: string;
}

export interface JournalEntry {
  id: string;
  studentUid: string;
  studentNama: string;
  studentKelas: string;
  tanggal: string; // YYYY-MM-DD

  // 1. Bangun Pagi
  bangunPagiJam: string; // HH:MM
  bangunPagiDone: boolean;

  // 2. Beribadah
  ibadahMode: AgamaMode;
  ibadahIslam: IbadahIslam;
  ibadahNonIslam: IbadahNonIslam;

  // 3. Berolah Raga
  olahragaTanggal: string;
  olahragaKegiatan: string;
  olahragaDone: boolean;

  // 4. Gemar Membaca
  membacaTanggal: string;
  membacaKegiatan: string;
  membacaDone: boolean;

  // 5. Makan Sehat
  makanTanggal: string;
  makanPagi: boolean;
  makanPagiMenu: string;
  makanSiang: boolean;
  makanSiangMenu: string;
  makanMalam: boolean;
  makanMalamMenu: string;

  // 6. Bermasyarakat
  bermasyarakatTanggal: string;
  bermasyarakatKegiatan: string;
  bermasyarakatDone: boolean;

  // 7. Tidur Cepat
  tidurCepatJam: string; // HH:MM
  tidurCepatDone: boolean;

  completedCount: number;
  updatedAtIso?: string;
}

export interface HabitStatusSummary {
  bangunPagi: boolean;
  beribadah: boolean;
  ibadahDetailCount: number;
  ibadahDetailTotal: number;
  berolahraga: boolean;
  gemarMembaca: boolean;
  makanSehat: boolean;
  makanCount: number;
  bermasyarakat: boolean;
  tidurCepat: boolean;
  completedCount: number;
  percentage: number;
}

export interface StudentRecapRow {
  student: StudentProfile;
  totalHari: number;
  rataRataKebiasaan: number;
  persentaseKelengkapan: number;
  totalSholatTerisi: number;
  totalSholatMaksimal: number;
  rataJamBangun: string;
  rataJamTidur: string;
  entries: JournalEntry[];
  latestEntry: JournalEntry | null;
}

export type DailySortOption =
  | 'tanggal_desc'
  | 'tanggal_asc'
  | 'siswa_asc'
  | 'kelas_asc'
  | 'skor_desc'
  | 'skor_asc';

export type ModalEntrySortOption =
  | 'tanggal_desc'
  | 'tanggal_asc'
  | 'skor_desc'
  | 'skor_asc';

export interface DetailedDailyRecapRow {
  entry: JournalEntry;
  student: StudentProfile;
  status: HabitStatusSummary;
  ibadahDetailText: string;
  makanDetailText: string;
}

