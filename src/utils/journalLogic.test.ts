import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateStudentRecaps,
  authenticateRegisteredStudent,
  buildFirebaseConsoleDatabaseUrl,
  buildJournalEntryId,
  buildPinJournalEntryId,
  buildRegisteredStudentDocId,
  buildStudentCredentialId,
  buildStudentCredentialVariants,
  buildStudentLinkUrl,
  computeHabitStatus,
  createEmptyJournalEntry,
  exportRecapToCsv,
  getRecentDateList,
  getVisibleTabsForRole,
  hashStudentPin,
  isStudentOnlyLinkLocation,
  mergeStudentsWithRegistered,
  normalizeEmailDocId,
  resolveFirebaseDatabaseEngine,
  toStudentProfileFromRegistered,
  validateJournalBeforeSave,
  validateNewAdminInput,
  validateRegisteredStudentInput,
  validateStudentProfile,
  verifyStudentPin,
} from './journalLogic';
import type { RegisteredStudent, StudentProfile } from '../types/journal';

const sampleIslamStudent: StudentProfile = {
  uid: 'stu_01',
  nama: 'Ahmad Fauzi',
  kelas: '7A',
  nisn: '0091234567',
  agamaMode: 'islam',
  agamaLabel: 'Islam',
  email: 'ahmad@smp.belajar.id',
};

const sampleNonIslamStudent: StudentProfile = {
  uid: 'stu_02',
  nama: 'Made Wirawan',
  kelas: '7B',
  nisn: '0091234568',
  agamaMode: 'non_islam',
  agamaLabel: 'Hindu',
  email: 'made@smp.belajar.id',
};

test('buildJournalEntryId produces deterministic Firestore-safe IDs', () => {
  assert.equal(buildJournalEntryId('user-123', '2026-12-01'), 'user-123_2026-12-01');
  assert.equal(buildJournalEntryId('a.b@c', '2026-12-01'), 'a_b_c_2026-12-01');
});

test('computeHabitStatus calculates 7/7 for complete Islam student entry', () => {
  const entry = createEmptyJournalEntry(sampleIslamStudent, '2026-12-01');
  entry.bangunPagiDone = true;
  entry.bangunPagiJam = '04:45';
  entry.ibadahIslam = {
    subuh: true,
    duhur: true,
    ashar: true,
    magrib: true,
    isya: true,
  };
  entry.olahragaDone = true;
  entry.olahragaKegiatan = 'Lari pagi 20 menit';
  entry.membacaDone = true;
  entry.membacaKegiatan = 'Membaca buku IPA Bab 3';
  entry.makanPagi = true;
  entry.makanSiang = true;
  entry.makanMalam = true;
  entry.bermasyarakatDone = true;
  entry.bermasyarakatKegiatan = 'Kerja bakti membersihkan selokan';
  entry.tidurCepatDone = true;
  entry.tidurCepatJam = '21:00';

  const status = computeHabitStatus(entry);
  assert.equal(status.completedCount, 7);
  assert.equal(status.percentage, 100);
  assert.equal(status.ibadahDetailCount, 5);
  assert.equal(status.makanCount, 3);
});

test('computeHabitStatus handles Non-Islam student worship properly', () => {
  const entry = createEmptyJournalEntry(sampleNonIslamStudent, '2026-12-01');
  entry.ibadahNonIslam = {
    agama: 'Hindu',
    terlaksana: true,
    kegiatan: 'Trisandya pagi dan sore di merajan',
    jam: '06:00',
  };
  const status = computeHabitStatus(entry);
  assert.equal(status.beribadah, true);
  assert.equal(status.completedCount, 1);

  entry.ibadahNonIslam.kegiatan = '   ';
  const statusIncomplete = computeHabitStatus(entry);
  assert.equal(statusIncomplete.beribadah, false);
  assert.equal(statusIncomplete.completedCount, 0);
});

test('validateStudentProfile and validateJournalBeforeSave catch invalid input', () => {
  assert.ok(validateStudentProfile('A', '7A', 'Islam'));
  assert.ok(validateStudentProfile('Budi', '', 'Islam'));
  assert.equal(validateStudentProfile('Budi Santoso', '7A', 'Islam'), null);

  const emptyEntry = createEmptyJournalEntry(sampleIslamStudent, '2026-12-01');
  assert.ok(validateJournalBeforeSave(emptyEntry));

  emptyEntry.bangunPagiDone = true;
  emptyEntry.bangunPagiJam = 'invalid';
  assert.ok(validateJournalBeforeSave(emptyEntry));

  emptyEntry.bangunPagiJam = '05:10';
  assert.equal(validateJournalBeforeSave(emptyEntry), null);
});

test('aggregateStudentRecaps aggregates per-child metrics and filters accurately', () => {
  const e1 = createEmptyJournalEntry(sampleIslamStudent, '2026-12-01');
  e1.bangunPagiDone = true;
  e1.bangunPagiJam = '05:00';
  e1.ibadahIslam.subuh = true;
  e1.ibadahIslam.duhur = true;
  e1.tidurCepatDone = true;
  e1.tidurCepatJam = '21:00';

  const e2 = createEmptyJournalEntry(sampleNonIslamStudent, '2026-12-01');
  e2.olahragaDone = true;
  e2.olahragaKegiatan = 'Bersepeda';

  const all = aggregateStudentRecaps(
    [sampleIslamStudent, sampleNonIslamStudent],
    [e1, e2]
  );
  assert.equal(all.length, 2);
  assert.equal(all[0].student.nama, 'Ahmad Fauzi');
  assert.equal(all[0].totalSholatTerisi, 2);
  assert.equal(all[0].rataJamBangun, '05:00');
  assert.equal(all[0].rataJamTidur, '21:00');

  const filteredByClass = aggregateStudentRecaps(
    [sampleIslamStudent, sampleNonIslamStudent],
    [e1, e2],
    { kelasFilter: '7B' }
  );
  assert.equal(filteredByClass.length, 1);
  assert.equal(filteredByClass[0].student.nama, 'Made Wirawan');
});

test('exportRecapToCsv generates valid CSV with all 7 habit columns', () => {
  const e1 = createEmptyJournalEntry(sampleIslamStudent, '2026-12-01');
  e1.bangunPagiDone = true;
  e1.bangunPagiJam = '05:00';
  e1.olahragaDone = true;
  e1.olahragaKegiatan = 'Senam pagi, jalan sehat';

  const csv = exportRecapToCsv([sampleIslamStudent], [e1]);
  assert.ok(csv.includes('SMP NEGERI 1 KEMANGKON'));
  assert.ok(csv.includes('Bangun Pagi (Jam)'));
  assert.ok(csv.includes('Ibadah Subuh'));
  assert.ok(csv.includes('Ibadah Non-Islam'));
  assert.ok(csv.includes('"Senam pagi, jalan sehat"'));
  assert.ok(csv.includes('05:00'));
});

test('getVisibleTabsForRole separates student, student-link, and admin navigation', () => {
  const studentTabs = getVisibleTabsForRole('student');
  assert.deepEqual(studentTabs, ['jurnal', 'riwayat', 'hosting']);
  assert.equal(studentTabs.includes('admin'), false);

  const studentLinkTabs = getVisibleTabsForRole('student', true);
  assert.deepEqual(studentLinkTabs, ['jurnal', 'riwayat']);
  assert.equal(studentLinkTabs.includes('admin'), false);
  assert.equal(studentLinkTabs.includes('hosting'), false);

  const adminTabs = getVisibleTabsForRole('admin');
  assert.deepEqual(adminTabs, ['admin', 'jurnal', 'riwayat', 'hosting']);
});

test('validateNewAdminInput enforces valid UID, email, and name', () => {
  assert.ok(validateNewAdminInput('ab', 'guru@sekolah.id', 'Ibu Sari'));
  assert.ok(validateNewAdminInput('uid_guru_01', 'bukan-email', 'Ibu Sari'));
  assert.ok(validateNewAdminInput('uid_guru_01', 'guru@sekolah.id', 'A'));
  assert.equal(validateNewAdminInput('uid_guru_01', 'guru@sekolah.id', 'Ibu Sari'), null);
});

test('student-only link detection and URL builder work consistently', () => {
  assert.equal(buildStudentLinkUrl('https://smpn1.web.app/'), 'https://smpn1.web.app/?mode=siswa');
  assert.equal(isStudentOnlyLinkLocation('/', '?mode=siswa'), true);
  assert.equal(isStudentOnlyLinkLocation('/siswa', ''), true);
  assert.equal(isStudentOnlyLinkLocation('/', '?role=siswa'), true);
  assert.equal(isStudentOnlyLinkLocation('/', ''), false);
});

test('PIN hashing, doc ID normalization, and admin-registered student auth work properly', () => {
  assert.equal(normalizeEmailDocId('Budi.7A@smp.belajar.id'), 'email_budi_7a_smp_belajar_id');
  assert.equal(buildRegisteredStudentDocId('budi7a', ''), 'user_budi7a');
  assert.equal(buildRegisteredStudentDocId('budi7a', 'budi@smp.id'), 'email_budi_smp_id');

  const pinHash = hashStudentPin('0102837401', '654321');
  assert.equal(pinHash.length, 64);
  assert.equal(verifyStudentPin('0102837401', '654321', pinHash), true);
  assert.equal(verifyStudentPin('0102837401', '000000', pinHash), false);

  assert.ok(
    validateRegisteredStudentInput({
      username: 'x',
      nama: 'Budi',
      kelas: '7A',
      email: '',
      pin: '1234',
      agamaLabel: 'Islam',
    })
  );
  assert.equal(
    validateRegisteredStudentInput({
      username: 'budi7a',
      nama: 'Budi Santoso',
      kelas: '7A',
      email: 'budi@smp.belajar.id',
      pin: '123456',
      agamaLabel: 'Islam',
    }),
    null
  );

  const regList: RegisteredStudent[] = [
    {
      id: 'email_budi_smp_belajar_id',
      username: '0102837499',
      nama: 'Budi Santoso',
      kelas: '7A',
      nisn: '0102837499',
      email: 'budi@smp.belajar.id',
      pinHash: hashStudentPin('0102837499', '654321'),
      agamaMode: 'islam',
      agamaLabel: 'Islam',
      active: true,
      createdByEmail: 'anasfauzi00@admin.smp.belajar.id',
    },
  ];

  const okRes = authenticateRegisteredStudent('0102837499', '654321', regList);
  assert.equal(okRes.ok, true);

  const wrongPin = authenticateRegisteredStudent('budi@smp.belajar.id', '999999', regList);
  assert.equal(wrongPin.ok, false);

  const missingUser = authenticateRegisteredStudent('tidakada', '654321', regList);
  assert.equal(missingUser.ok, false);

  const merged = mergeStudentsWithRegistered([sampleIslamStudent], regList);
  assert.equal(merged.length, 2);
  const matchedProfile = toStudentProfileFromRegistered(regList[0], [sampleIslamStudent]);
  assert.equal(matchedProfile.uid, 'reg_email_budi_smp_belajar_id');
});

test('buildStudentCredentialId, variants, leading-zero NISN, and exact-name login work accurately', () => {
  const idExact = buildStudentCredentialId('0102837401', '654321');
  assert.match(idExact, /^cred_[a-f0-9]{64}$/);
  assert.equal(idExact, buildStudentCredentialId(' 0102837401 ', ' 654321 '));

  const variants = buildStudentCredentialVariants('0102837401', '654321', 'Budi@SMP.belajar.id');
  assert.equal(variants.length, 3);
  assert.ok(variants.includes(buildStudentCredentialId('0102837401', '654321')));
  assert.ok(variants.includes(buildStudentCredentialId('102837401', '654321')));
  assert.ok(variants.includes(buildStudentCredentialId('budi@smp.belajar.id', '654321')));

  const regList: RegisteredStudent[] = [
    {
      id: 'user_0102837401',
      username: '0102837401',
      nama: 'Budi Santoso',
      kelas: '7A',
      nisn: '0102837401',
      email: '',
      pinHash: hashStudentPin('0102837401', '654321'),
      agamaMode: 'islam',
      agamaLabel: 'Islam',
      active: true,
      createdByEmail: 'anasfauzi00@admin.smp.belajar.id',
    },
    {
      id: 'user_109988776',
      username: '109988776',
      nama: 'Citra Kirana',
      kelas: '9B',
      nisn: '109988776',
      email: '',
      pinHash: hashStudentPin('109988776', '556677'),
      agamaMode: 'islam',
      agamaLabel: 'Islam',
      active: true,
      createdByEmail: 'anasfauzi00@admin.smp.belajar.id',
    },
  ];

  // Leading zero stripped on login (e.g. Excel dropped leading 0 or student omitted it)
  const noZeroLogin = authenticateRegisteredStudent('102837401', '654321', regList);
  assert.equal(noZeroLogin.ok, true);
  if (noZeroLogin.ok) {
    assert.equal(noZeroLogin.student.nama, 'Budi Santoso');
  }

  // Leading zero typed on login when Excel stripped it during import
  const zeroPaddedLogin = authenticateRegisteredStudent('0109988776', '556677', regList);
  assert.equal(zeroPaddedLogin.ok, true);
  if (zeroPaddedLogin.ok) {
    assert.equal(zeroPaddedLogin.student.nama, 'Citra Kirana');
  }

  // Exact full name + valid PIN
  const nameLoginOk = authenticateRegisteredStudent('  citra kirana ', '556677', regList);
  assert.equal(nameLoginOk.ok, true);
  if (nameLoginOk.ok) {
    assert.equal(nameLoginOk.student.kelas, '9B');
  }

  // Exact full name + wrong PIN reports PIN error, not missing account
  const nameLoginWrongPin = authenticateRegisteredStudent('Citra Kirana', '000000', regList);
  assert.equal(nameLoginWrongPin.ok, false);
  if (!nameLoginWrongPin.ok) {
    assert.match(nameLoginWrongPin.error, /Kode Akses \(PIN\) salah/);
  }
});

test('resolveFirebaseDatabaseEngine and buildFirebaseConsoleDatabaseUrl handle Firestore and RTDB accurately', () => {
  assert.deepEqual(resolveFirebaseDatabaseEngine(undefined, undefined), {
    mode: 'firestore',
    rtdbUrl: null,
  });
  assert.deepEqual(resolveFirebaseDatabaseEngine('http://insecure.example.com', ''), {
    mode: 'firestore',
    rtdbUrl: null,
  });
  assert.deepEqual(
    resolveFirebaseDatabaseEngine('https://smpn1k-default-rtdb.firebaseio.com/', ''),
    {
      mode: 'rtdb',
      rtdbUrl: 'https://smpn1k-default-rtdb.firebaseio.com',
    }
  );
  assert.deepEqual(
    resolveFirebaseDatabaseEngine(
      undefined,
      'https://smpn1k-default-rtdb.asia-southeast1.firebasedatabase.app'
    ),
    {
      mode: 'rtdb',
      rtdbUrl: 'https://smpn1k-default-rtdb.asia-southeast1.firebasedatabase.app',
    }
  );

  assert.equal(
    buildFirebaseConsoleDatabaseUrl({
      projectId: 'gen-lang-client-0270647476',
      firestoreDatabaseId: 'ai-studio-1f8aa282-e1e8-4142-9ee7-c566dde8b54e',
      rtdbUrl: null,
    }),
    'https://console.firebase.google.com/project/gen-lang-client-0270647476/firestore/databases/ai-studio-1f8aa282-e1e8-4142-9ee7-c566dde8b54e/data'
  );
  assert.equal(
    buildFirebaseConsoleDatabaseUrl({
      projectId: 'gen-lang-client-0270647476',
      firestoreDatabaseId: 'ai-studio-1f8aa282-e1e8-4142-9ee7-c566dde8b54e',
      rtdbUrl: 'https://smpn1k-default-rtdb.firebaseio.com',
    }),
    'https://console.firebase.google.com/project/gen-lang-client-0270647476/database'
  );
});

test('buildPinJournalEntryId and getRecentDateList produce exact 80-char PIN doc IDs and descending date windows', () => {
  const credId = buildStudentCredentialId('0102837401', '123456');
  const pinEntryId = buildPinJournalEntryId(credId, '2026-12-03');
  assert.ok(pinEntryId);
  assert.equal(pinEntryId.length, 80);
  assert.equal(pinEntryId.slice(0, 69), credId);
  assert.equal(pinEntryId.slice(70, 80), '2026-12-03');

  assert.equal(buildPinJournalEntryId('invalid-cred', '2026-12-03'), null);
  assert.equal(buildPinJournalEntryId(credId, 'bad-date'), null);

  const dates = getRecentDateList('2026-03-02', 4);
  assert.deepEqual(dates, ['2026-03-02', '2026-03-01', '2026-02-28', '2026-02-27']);
  assert.deepEqual(getRecentDateList('bad-date', 4), []);
});



