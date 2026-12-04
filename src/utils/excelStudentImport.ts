import ExcelJS from 'exceljs';
import type { AgamaMode, RegisteredStudent } from '../types/journal';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  buildRegisteredStudentDocId,
  buildStudentCredentialVariants,
  hashStudentPin,
  validateRegisteredStudentInput,
} from './journalLogic';

export const MAX_EXCEL_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_EXCEL_IMPORT_ROWS = 500;

export interface ExcelImportPreviewRow {
  rowNumber: number;
  nama: string;
  kelas: string;
  username: string;
  email: string;
  agamaLabel: string;
}

export interface ExcelImportRowError {
  rowNumber: number;
  nama: string;
  message: string;
}

export interface ExcelStudentImportResult {
  validRecords: RegisteredStudent[];
  credentialIdsByRecordId: Record<string, string[]>;
  previewRows: ExcelImportPreviewRow[];
  errors: ExcelImportRowError[];
  totalRowsScanned: number;
}

type ColumnKey = 'nama' | 'kelas' | 'username' | 'pin' | 'email' | 'agama';

const HEADER_ALIASES: Record<ColumnKey, string[]> = {
  nama: ['nama', 'nama lengkap', 'nama siswa', 'nama lengkap siswa', 'name', 'student name'],
  kelas: ['kelas', 'rombel', 'class', 'tingkat'],
  username: ['username', 'nisn', 'username / nisn', 'username/nisn', 'nis', 'id siswa', 'no absen'],
  pin: ['pin', 'kode akses', 'kode akses (pin)', 'kode', 'password', 'sandi', 'kode pin'],
  email: [
    'email',
    'email google',
    'email belajar.id',
    'email google / belajar.id',
    'email google/belajar.id',
    'belajar.id',
    'surel',
  ],
  agama: ['agama', 'religion', 'kepercayaan'],
};

function sanitizeCellString(raw: string): string {
  const withoutControls = raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
  // Prevent accidental spreadsheet formula strings from leaking into fields
  return withoutControls.replace(/^[=]+/, '').trim();
}

function extractExcelCellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return sanitizeCellString(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return sanitizeCellString(String(value));
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (value instanceof Date) return value.toISOString().slice(0, 10);

  if (typeof value === 'object') {
    if ('richText' in value && Array.isArray(value.richText)) {
      return sanitizeCellString(value.richText.map((part) => part.text ?? '').join(''));
    }
    if ('text' in value && typeof value.text === 'string') {
      return sanitizeCellString(value.text);
    }
    if ('hyperlink' in value && typeof value.hyperlink === 'string') {
      return sanitizeCellString(value.hyperlink.replace(/^mailto:/i, ''));
    }
    if ('result' in value && value.result !== undefined && value.result !== null) {
      if (typeof value.result === 'object' && 'error' in value.result) {
        return '';
      }
      return extractExcelCellText(value.result as ExcelJS.CellValue);
    }
  }
  return '';
}

function normalizeHeaderLabel(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function detectHeaderMapping(rowValues: string[]): Partial<Record<ColumnKey, number>> | null {
  const mapping: Partial<Record<ColumnKey, number>> = {};
  rowValues.forEach((cellText, idx) => {
    const normalized = normalizeHeaderLabel(cellText);
    if (!normalized) return;
    (Object.keys(HEADER_ALIASES) as ColumnKey[]).forEach((key) => {
      if (mapping[key] !== undefined) return;
      if (HEADER_ALIASES[key].some((alias) => normalized === alias || normalized.startsWith(alias + ' ('))) {
        mapping[key] = idx;
      }
    });
  });

  if (
    mapping.nama !== undefined &&
    mapping.kelas !== undefined &&
    mapping.username !== undefined &&
    mapping.pin !== undefined
  ) {
    return mapping;
  }
  return null;
}

export function normalizeAgamaValue(raw: string): {
  agamaMode: AgamaMode;
  agamaLabel: string;
} {
  const clean = sanitizeCellString(raw);
  if (!clean || clean.toLowerCase() === 'islam') {
    return { agamaMode: 'islam', agamaLabel: 'Islam' };
  }
  const lower = clean.toLowerCase();
  if (lower.includes('kristen') || lower.includes('protestan')) {
    return { agamaMode: 'non_islam', agamaLabel: 'Kristen' };
  }
  if (lower.includes('katolik') || lower.includes('katholik')) {
    return { agamaMode: 'non_islam', agamaLabel: 'Katolik' };
  }
  if (lower.includes('hindu')) {
    return { agamaMode: 'non_islam', agamaLabel: 'Hindu' };
  }
  if (lower.includes('budha') || lower.includes('buddha')) {
    return { agamaMode: 'non_islam', agamaLabel: 'Buddha' };
  }
  if (lower.includes('konghucu') || lower.includes('khonghucu')) {
    return { agamaMode: 'non_islam', agamaLabel: 'Konghucu' };
  }
  if (lower.includes('penghayat')) {
    return { agamaMode: 'non_islam', agamaLabel: 'Penghayat' };
  }
  return { agamaMode: 'non_islam', agamaLabel: clean.slice(0, 40) };
}

function parseDelimitedTextRows(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const firstLine = cleaned.split(/\r?\n/)[0] ?? '';
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const semiCount = (firstLine.match(/;/g) ?? []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(sanitizeCellString(currentCell));
      currentCell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i++;
      currentRow.push(sanitizeCellString(currentCell));
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }
  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(sanitizeCellString(currentCell));
    rows.push(currentRow);
  }
  return rows;
}

export function parseStudentRowsMatrix(
  matrix: string[][],
  createdByEmail: string
): ExcelStudentImportResult {
  if (matrix.length === 0) {
    return {
      validRecords: [],
      credentialIdsByRecordId: {},
      previewRows: [],
      errors: [
        {
          rowNumber: 1,
          nama: '-',
          message: 'File kosong. Gunakan template Excel daftar siswa yang disediakan.',
        },
      ],
      totalRowsScanned: 0,
    };
  }

  let headerRowIndex = -1;
  let mapping: Partial<Record<ColumnKey, number>> | null = null;
  const scanLimit = Math.min(matrix.length, 5);

  for (let i = 0; i < scanLimit; i++) {
    const detected = detectHeaderMapping(matrix[i]);
    if (detected) {
      headerRowIndex = i;
      mapping = detected;
      break;
    }
  }

  if (!mapping) {
    return {
      validRecords: [],
      credentialIdsByRecordId: {},
      previewRows: [],
      errors: [
        {
          rowNumber: 1,
          nama: '-',
          message:
            'Kolom header wajib memuat: Nama Lengkap, Kelas, Username / NISN, dan PIN. Unduh template Excel terlebih dahulu.',
        },
      ],
      totalRowsScanned: 0,
    };
  }

  const validRecords: RegisteredStudent[] = [];
  const credentialIdsByRecordId: Record<string, string[]> = {};
  const previewRows: ExcelImportPreviewRow[] = [];
  const errors: ExcelImportRowError[] = [];
  const seenIds = new Set<string>();
  const seenUsernames = new Set<string>();
  const seenEmails = new Set<string>();
  let totalRowsScanned = 0;

  for (let i = headerRowIndex + 1; i < matrix.length; i++) {
    const row = matrix[i];
    const rowNumber = i + 1;
    const isBlankRow = row.every((cell) => cell.trim() === '');
    if (isBlankRow) continue;

    totalRowsScanned++;
    if (totalRowsScanned > MAX_EXCEL_IMPORT_ROWS) {
      errors.push({
        rowNumber,
        nama: '-',
        message: `Batas maksimal ${MAX_EXCEL_IMPORT_ROWS} baris siswa per impor Excel terlampaui. Bagi file menjadi beberapa bagian.`,
      });
      break;
    }

    const nama = sanitizeCellString(row[mapping.nama!] ?? '').slice(0, 100);
    const kelas = sanitizeCellString(row[mapping.kelas!] ?? '').slice(0, 30);
    const username = sanitizeCellString(row[mapping.username!] ?? '').slice(0, 50);
    const pin = sanitizeCellString(row[mapping.pin!] ?? '').slice(0, 20);
    const email =
      mapping.email !== undefined
        ? sanitizeCellString(row[mapping.email] ?? '').toLowerCase().slice(0, 150)
        : '';
    const rawAgama =
      mapping.agama !== undefined ? sanitizeCellString(row[mapping.agama] ?? '') : 'Islam';
    const { agamaMode, agamaLabel } = normalizeAgamaValue(rawAgama);

    const validationError = validateRegisteredStudentInput(
      {
        username,
        nama,
        kelas,
        email,
        pin,
        agamaLabel,
      },
      true
    );

    if (validationError) {
      errors.push({
        rowNumber,
        nama: nama || '(Tanpa Nama)',
        message: validationError,
      });
      continue;
    }

    const id = buildRegisteredStudentDocId(username, email);
    const unameKey = username.toLowerCase();
    if (seenIds.has(id) || seenUsernames.has(unameKey) || (email && seenEmails.has(email))) {
      errors.push({
        rowNumber,
        nama,
        message: `Data duplikat dalam file (Username/NISN "${username}" atau Email sudah tercantum di baris sebelumnya).`,
      });
      continue;
    }

    seenIds.add(id);
    seenUsernames.add(unameKey);
    if (email) seenEmails.add(email);

    const record: RegisteredStudent = {
      id,
      username,
      nama,
      kelas,
      nisn: username.slice(0, 30),
      email,
      pinHash: hashStudentPin(username, pin),
      agamaMode,
      agamaLabel,
      active: true,
      createdByEmail: (createdByEmail || ADMIN_BOOTSTRAP_EMAIL).slice(0, 150),
    };

    validRecords.push(record);
    credentialIdsByRecordId[record.id] = buildStudentCredentialVariants(username, pin, email);
    previewRows.push({
      rowNumber,
      nama: record.nama,
      kelas: record.kelas,
      username: record.username,
      email: record.email,
      agamaLabel: record.agamaLabel,
    });
  }

  if (totalRowsScanned === 0) {
    errors.push({
      rowNumber: headerRowIndex + 2,
      nama: '-',
      message: 'Belum ada baris data siswa di bawah baris header.',
    });
  }

  return {
    validRecords,
    credentialIdsByRecordId,
    previewRows,
    errors,
    totalRowsScanned,
  };
}

export async function parseStudentsExcelOrCsvFile(
  fileName: string,
  buffer: ArrayBuffer,
  createdByEmail: string
): Promise<ExcelStudentImportResult> {
  if (buffer.byteLength > MAX_EXCEL_FILE_BYTES) {
    return {
      validRecords: [],
      credentialIdsByRecordId: {},
      previewRows: [],
      errors: [
        {
          rowNumber: 1,
          nama: '-',
          message: 'Ukuran file terlalu besar (maksimal 5 MB).',
        },
      ],
      totalRowsScanned: 0,
    };
  }

  const lowerName = fileName.trim().toLowerCase();
  if (lowerName.endsWith('.csv')) {
    const text = new TextDecoder('utf-8').decode(buffer);
    const matrix = parseDelimitedTextRows(text);
    return parseStudentRowsMatrix(matrix, createdByEmail);
  }

  if (!lowerName.endsWith('.xlsx')) {
    return {
      validRecords: [],
      credentialIdsByRecordId: {},
      previewRows: [],
      errors: [
        {
          rowNumber: 1,
          nama: '-',
          message:
            'Format file tidak didukung. Gunakan file Excel (.xlsx) atau CSV (.csv). Jika file Anda .xls lama, simpan ulang sebagai .xlsx di Excel.',
        },
      ],
      totalRowsScanned: 0,
    };
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    return {
      validRecords: [],
      credentialIdsByRecordId: {},
      previewRows: [],
      errors: [
        {
          rowNumber: 1,
          nama: '-',
          message: 'Worksheet Excel tidak ditemukan.',
        },
      ],
      totalRowsScanned: 0,
    };
  }

  const matrix: string[][] = [];
  const maxCols = Math.min(Math.max(worksheet.columnCount || 6, 6), 20);
  worksheet.eachRow({ includeEmpty: false }, (row) => {
    const rowArr: string[] = [];
    for (let col = 1; col <= maxCols; col++) {
      rowArr.push(extractExcelCellText(row.getCell(col).value));
    }
    matrix.push(rowArr);
  });

  return parseStudentRowsMatrix(matrix, createdByEmail);
}

export async function buildRegisteredStudentsTemplateBuffer(): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SMP NEGERI 1 KEMANGKON';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Daftar Siswa');
  sheet.columns = [
    { header: 'Nama Lengkap', key: 'nama', width: 28 },
    { header: 'Kelas', key: 'kelas', width: 12 },
    { header: 'Username / NISN', key: 'username', width: 22, style: { numFmt: '@' } },
    { header: 'PIN', key: 'pin', width: 14, style: { numFmt: '@' } },
    { header: 'Email Google / belajar.id', key: 'email', width: 34 },
    { header: 'Agama', key: 'agama', width: 16 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F766E' },
  };
  headerRow.alignment = { vertical: 'middle' };
  headerRow.height = 24;

  sheet.addRow({
    nama: 'Nabila Putri Rahayu',
    kelas: '7A',
    username: '0109988771',
    pin: '123456',
    email: 'nabila.putri@smp.belajar.id',
    agama: 'Islam',
  });
  sheet.addRow({
    nama: 'Yohanes Pratama',
    kelas: '8B',
    username: '0109988772',
    pin: '654321',
    email: '',
    agama: 'Katolik',
  });

  // Force string cell format on Username & PIN example rows
  [2, 3].forEach((r) => {
    sheet.getRow(r).getCell(3).numFmt = '@';
    sheet.getRow(r).getCell(4).numFmt = '@';
  });

  const buffer = await workbook.xlsx.writeBuffer();
  if (buffer instanceof ArrayBuffer) {
    return buffer;
  }
  const uint8 = new Uint8Array(buffer as ArrayLike<number>);
  return uint8.buffer.slice(uint8.byteOffset, uint8.byteOffset + uint8.byteLength);
}
