import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRegisteredStudentsTemplateBuffer,
  normalizeAgamaValue,
  parseStudentRowsMatrix,
  parseStudentsExcelOrCsvFile,
} from './excelStudentImport';
import { verifyStudentPin } from './journalLogic';

test('normalizeAgamaValue maps Islam and Non-Islam labels cleanly', () => {
  assert.deepEqual(normalizeAgamaValue('Islam'), { agamaMode: 'islam', agamaLabel: 'Islam' });
  assert.deepEqual(normalizeAgamaValue(''), { agamaMode: 'islam', agamaLabel: 'Islam' });
  assert.deepEqual(normalizeAgamaValue('Kristen Protestan'), {
    agamaMode: 'non_islam',
    agamaLabel: 'Kristen',
  });
  assert.deepEqual(normalizeAgamaValue('Katholik'), {
    agamaMode: 'non_islam',
    agamaLabel: 'Katolik',
  });
  assert.deepEqual(normalizeAgamaValue('Hindu'), { agamaMode: 'non_islam', agamaLabel: 'Hindu' });
  assert.deepEqual(normalizeAgamaValue('Budha'), { agamaMode: 'non_islam', agamaLabel: 'Buddha' });
});

test('buildRegisteredStudentsTemplateBuffer builds a valid .xlsx parseable back into registered students', async () => {
  const buf = await buildRegisteredStudentsTemplateBuffer();
  assert.ok(buf.byteLength > 1000);

  const parsed = await parseStudentsExcelOrCsvFile(
    'template-siswa.xlsx',
    buf,
    'anasfauzi00@admin.smp.belajar.id'
  );
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.validRecords.length, 2);
  assert.equal(parsed.validRecords[0].nama, 'Nabila Putri Rahayu');
  assert.equal(parsed.validRecords[0].username, '0109988771');
  assert.equal(verifyStudentPin('0109988771', '123456', parsed.validRecords[0].pinHash), true);
  assert.equal(parsed.validRecords[1].agamaMode, 'non_islam');
  assert.equal(parsed.validRecords[1].agamaLabel, 'Katolik');
  const firstId = parsed.validRecords[0].id;
  assert.ok(Array.isArray(parsed.credentialIdsByRecordId[firstId]));
  assert.equal(parsed.credentialIdsByRecordId[firstId].length, 3);
});

test('parseStudentRowsMatrix flags invalid rows and duplicates without rejecting valid rows', () => {
  const matrix = [
    ['Nama Lengkap Siswa', 'Kelas', 'Username / NISN', 'Kode Akses (PIN)', 'Email Google / belajar.id', 'Agama'],
    ['=Sari Wulandari', '7C', '0103344551', '112233', 'sari@smp.belajar.id', 'Islam'],
    ['Siswa Tanpa PIN', '7C', '0103344552', '12', '', 'Islam'],
    ['Duplikat Sari', '7C', '0103344551', '445566', '', 'Islam'],
    ['Ketut Jaya', '8A', '0103344553', '998877', '', 'Hindu'],
  ];

  const result = parseStudentRowsMatrix(matrix, 'admin@smp.belajar.id');
  assert.equal(result.validRecords.length, 2);
  assert.equal(result.errors.length, 2);
  assert.equal(result.validRecords[0].nama, 'Sari Wulandari');
  assert.equal(result.validRecords[1].agamaLabel, 'Hindu');
  assert.equal(result.errors[0].rowNumber, 3);
  assert.equal(result.errors[1].rowNumber, 4);
});

test('parseStudentsExcelOrCsvFile supports semicolon-delimited CSV from Indonesian Excel', async () => {
  const csv = [
    'Nama Lengkap;Kelas;Username / NISN;PIN;Email;Agama',
    'Bagas Prasetyo;9B;0098877661;556677;bagas@smp.belajar.id;Islam',
    'Clara Wijaya;9B;0098877662;778899;;Kristen',
  ].join('\n');
  const bytes = new TextEncoder().encode(csv).buffer;
  const parsed = await parseStudentsExcelOrCsvFile('daftar-siswa.csv', bytes, 'admin@smp.belajar.id');
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.validRecords.length, 2);
  assert.equal(parsed.validRecords[0].email, 'bagas@smp.belajar.id');
  assert.equal(parsed.validRecords[1].agamaMode, 'non_islam');
});
