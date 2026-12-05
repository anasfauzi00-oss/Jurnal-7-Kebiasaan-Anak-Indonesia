import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  equalTo,
  get as rtdbGet,
  getDatabase,
  onValue,
  orderByChild,
  query as rtdbQuery,
  ref as rtdbRef,
  remove as rtdbRemove,
  serverTimestamp as rtdbServerTimestamp,
  set as rtdbSet,
  update as rtdbUpdate,
  type Database,
} from 'firebase/database';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { JournalEntry, RegisteredStudent, StudentProfile } from '../types/journal';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  buildFirebaseConsoleDatabaseUrl,
  buildPinJournalEntryId,
  buildStudentCredentialId,
  computeHabitStatus,
  isValidDateFormat,
  normalizeEmailDocId,
  resolveFirebaseDatabaseEngine,
  resolveJournalEntryCollection,
} from '../utils/journalLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const rtdbUrlFromEnv =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined)
    : undefined;
const rtdbUrlFromConfig = (firebaseConfig as { databaseURL?: string }).databaseURL;
const engineResolution = resolveFirebaseDatabaseEngine(rtdbUrlFromEnv, rtdbUrlFromConfig);

const rtdb: Database | null =
  engineResolution.mode === 'rtdb' && engineResolution.rtdbUrl
    ? getDatabase(app, engineResolution.rtdbUrl)
    : null;

export const ACTIVE_DATABASE_INFO = {
  mode: engineResolution.mode,
  rtdbUrl: engineResolution.rtdbUrl,
  projectId: firebaseConfig.projectId,
  firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
  consoleUrl: buildFirebaseConsoleDatabaseUrl({
    projectId: firebaseConfig.projectId,
    firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
    rtdbUrl: engineResolution.rtdbUrl,
  }),
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firebase Database Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  if (rtdb) {
    try {
      await rtdbGet(rtdbRef(rtdb, 'test/connection'));
      return true;
    } catch {
      return true;
    }
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === ADMIN_BOOTSTRAP_EMAIL) return true;
  const path = `admins/${user.uid}`;
  try {
    if (rtdb) {
      const snap = await rtdbGet(rtdbRef(rtdb, path));
      return snap.exists();
    }
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    console.warn(`Admin check skipped for ${path}`);
    return false;
  }
}

function mapDocToStudentProfile(data: Record<string, any>, fallbackUid: string): StudentProfile {
  return {
    uid: String(data.uid ?? fallbackUid),
    nama: String(data.nama ?? ''),
    kelas: String(data.kelas ?? ''),
    nisn: String(data.nisn ?? ''),
    agamaMode: data.agamaMode === 'non_islam' ? 'non_islam' : 'islam',
    agamaLabel: String(data.agamaLabel ?? 'Islam'),
    email: String(data.email ?? ''),
  };
}

function mapDocToRegisteredStudent(
  data: Record<string, any>,
  fallbackId: string
): RegisteredStudent {
  return {
    id: String(data.id ?? fallbackId),
    username: String(data.username ?? ''),
    nama: String(data.nama ?? ''),
    kelas: String(data.kelas ?? ''),
    nisn: String(data.nisn ?? ''),
    email: String(data.email ?? ''),
    pinHash: String(data.pinHash ?? ''),
    agamaMode: data.agamaMode === 'non_islam' ? 'non_islam' : 'islam',
    agamaLabel: String(data.agamaLabel ?? 'Islam'),
    active: Boolean(data.active ?? true),
    createdByEmail: String(data.createdByEmail ?? ''),
  };
}

function mapDocToJournalEntry(data: Record<string, any>, fallbackId = ''): JournalEntry {
  return {
    id: String(data.id || fallbackId),
    studentUid: String(data.studentUid ?? ''),
    studentNama: String(data.studentNama ?? ''),
    studentKelas: String(data.studentKelas ?? ''),
    tanggal: String(data.tanggal ?? ''),
    bangunPagiJam: String(data.bangunPagiJam ?? ''),
    bangunPagiDone: Boolean(data.bangunPagiDone),
    ibadahMode: data.ibadahMode === 'non_islam' ? 'non_islam' : 'islam',
    ibadahIslam: {
      subuh: Boolean(data.ibadahIslam?.subuh),
      duhur: Boolean(data.ibadahIslam?.duhur),
      ashar: Boolean(data.ibadahIslam?.ashar),
      magrib: Boolean(data.ibadahIslam?.magrib),
      isya: Boolean(data.ibadahIslam?.isya),
    },
    ibadahNonIslam: {
      agama: String(data.ibadahNonIslam?.agama ?? 'Kristen'),
      terlaksana: Boolean(data.ibadahNonIslam?.terlaksana),
      kegiatan: String(data.ibadahNonIslam?.kegiatan ?? ''),
      jam: String(data.ibadahNonIslam?.jam ?? ''),
    },
    olahragaTanggal: String(data.olahragaTanggal ?? data.tanggal ?? ''),
    olahragaKegiatan: String(data.olahragaKegiatan ?? ''),
    olahragaDone: Boolean(data.olahragaDone),
    membacaTanggal: String(data.membacaTanggal ?? data.tanggal ?? ''),
    membacaKegiatan: String(data.membacaKegiatan ?? ''),
    membacaDone: Boolean(data.membacaDone),
    makanTanggal: String(data.makanTanggal ?? data.tanggal ?? ''),
    makanPagi: Boolean(data.makanPagi),
    makanPagiMenu: String(data.makanPagiMenu ?? ''),
    makanSiang: Boolean(data.makanSiang),
    makanSiangMenu: String(data.makanSiangMenu ?? ''),
    makanMalam: Boolean(data.makanMalam),
    makanMalamMenu: String(data.makanMalamMenu ?? ''),
    bermasyarakatTanggal: String(data.bermasyarakatTanggal ?? data.tanggal ?? ''),
    bermasyarakatKegiatan: String(data.bermasyarakatKegiatan ?? ''),
    bermasyarakatDone: Boolean(data.bermasyarakatDone),
    tidurCepatJam: String(data.tidurCepatJam ?? ''),
    tidurCepatDone: Boolean(data.tidurCepatDone),
    completedCount: Number(data.completedCount ?? 0),
  };
}

export async function fetchStudentProfile(uid: string): Promise<StudentProfile | null> {
  const path = `students/${uid}`;
  try {
    if (rtdb) {
      const snap = await rtdbGet(rtdbRef(rtdb, path));
      if (!snap.exists()) return null;
      return mapDocToStudentProfile(snap.val() as Record<string, any>, uid);
    }
    const snap = await getDoc(doc(db, 'students', uid));
    if (!snap.exists()) return null;
    return mapDocToStudentProfile(snap.data(), uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeStudentProfile(
  uid: string,
  onData: (profile: StudentProfile | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `students/${uid}`;
  if (rtdb) {
    return onValue(
      rtdbRef(rtdb, path),
      (snap) => {
        if (!snap.exists()) {
          onData(null);
          return;
        }
        onData(mapDocToStudentProfile(snap.val() as Record<string, any>, uid));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  }

  return onSnapshot(
    doc(db, 'students', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapDocToStudentProfile(snap.data(), uid));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function upsertStudentProfile(profile: StudentProfile): Promise<void> {
  const path = `students/${profile.uid}`;
  try {
    if (rtdb) {
      const targetRef = rtdbRef(rtdb, path);
      const existing = await rtdbGet(targetRef);
      const createdAtValue = existing.exists()
        ? existing.val().createdAt
        : rtdbServerTimestamp();
      await rtdbSet(targetRef, {
        uid: existing.exists() ? existing.val().uid : profile.uid,
        nama: profile.nama.trim().slice(0, 100),
        kelas: profile.kelas.trim().slice(0, 30),
        nisn: profile.nisn.trim().slice(0, 30),
        agamaMode: profile.agamaMode,
        agamaLabel: profile.agamaLabel.trim().slice(0, 40),
        email: profile.email.trim().slice(0, 150),
        createdAt: createdAtValue,
        updatedAt: rtdbServerTimestamp(),
      });
      return;
    }

    const ref = doc(db, 'students', profile.uid);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: profile.uid,
        nama: profile.nama.trim().slice(0, 100),
        kelas: profile.kelas.trim().slice(0, 30),
        nisn: profile.nisn.trim().slice(0, 30),
        agamaMode: profile.agamaMode,
        agamaLabel: profile.agamaLabel.trim().slice(0, 40),
        email: profile.email.trim().slice(0, 150),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          uid: existing.data().uid,
          nama: profile.nama.trim().slice(0, 100),
          kelas: profile.kelas.trim().slice(0, 30),
          nisn: profile.nisn.trim().slice(0, 30),
          agamaMode: profile.agamaMode,
          agamaLabel: profile.agamaLabel.trim().slice(0, 40),
          email: profile.email.trim().slice(0, 150),
          createdAt: existing.data().createdAt,
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveJournalEntryToFirestore(
  entry: JournalEntry,
  profile: StudentProfile
): Promise<void> {
  await upsertStudentProfile(profile);

  const path = `journal_entries/${entry.id}`;
  const status = computeHabitStatus(entry);
  try {
    const basePayload = {
      id: entry.id,
      studentUid: entry.studentUid,
      studentNama: profile.nama.trim().slice(0, 100),
      studentKelas: profile.kelas.trim().slice(0, 30),
      tanggal: entry.tanggal,
      bangunPagiJam: entry.bangunPagiJam.slice(0, 10),
      bangunPagiDone: Boolean(entry.bangunPagiDone),
      ibadahMode: entry.ibadahMode,
      ibadahIslam: {
        subuh: Boolean(entry.ibadahIslam.subuh),
        duhur: Boolean(entry.ibadahIslam.duhur),
        ashar: Boolean(entry.ibadahIslam.ashar),
        magrib: Boolean(entry.ibadahIslam.magrib),
        isya: Boolean(entry.ibadahIslam.isya),
      },
      ibadahNonIslam: {
        agama: entry.ibadahNonIslam.agama.trim().slice(0, 40),
        terlaksana: Boolean(entry.ibadahNonIslam.terlaksana),
        kegiatan: entry.ibadahNonIslam.kegiatan.trim().slice(0, 250),
        jam: entry.ibadahNonIslam.jam.trim().slice(0, 10),
      },
      olahragaTanggal: entry.olahragaTanggal.slice(0, 10),
      olahragaKegiatan: entry.olahragaKegiatan.trim().slice(0, 200),
      olahragaDone: Boolean(entry.olahragaDone),
      membacaTanggal: entry.membacaTanggal.slice(0, 10),
      membacaKegiatan: entry.membacaKegiatan.trim().slice(0, 250),
      membacaDone: Boolean(entry.membacaDone),
      makanTanggal: entry.makanTanggal.slice(0, 10),
      makanPagi: Boolean(entry.makanPagi),
      makanPagiMenu: entry.makanPagiMenu.trim().slice(0, 120),
      makanSiang: Boolean(entry.makanSiang),
      makanSiangMenu: entry.makanSiangMenu.trim().slice(0, 120),
      makanMalam: Boolean(entry.makanMalam),
      makanMalamMenu: entry.makanMalamMenu.trim().slice(0, 120),
      bermasyarakatTanggal: entry.bermasyarakatTanggal.slice(0, 10),
      bermasyarakatKegiatan: entry.bermasyarakatKegiatan.trim().slice(0, 250),
      bermasyarakatDone: Boolean(entry.bermasyarakatDone),
      tidurCepatJam: entry.tidurCepatJam.slice(0, 10),
      tidurCepatDone: Boolean(entry.tidurCepatDone),
      completedCount: status.completedCount,
    };

    if (rtdb) {
      const targetRef = rtdbRef(rtdb, path);
      const existing = await rtdbGet(targetRef);
      await rtdbSet(targetRef, {
        ...basePayload,
        createdAt: existing.exists() ? existing.val().createdAt : rtdbServerTimestamp(),
        updatedAt: rtdbServerTimestamp(),
      });
      return;
    }

    const ref = doc(db, 'journal_entries', entry.id);
    const existing = await getDoc(ref);
    await setDoc(ref, {
      ...basePayload,
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeStudentEntries(
  studentUid: string,
  onData: (entries: JournalEntry[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'journal_entries';
  if (rtdb) {
    const q = rtdbQuery(rtdbRef(rtdb, path), orderByChild('studentUid'), equalTo(studentUid));
    return onValue(
      q,
      (snapshot) => {
        if (!snapshot.exists()) {
          onData([]);
          return;
        }
        const val = snapshot.val() as Record<string, Record<string, any>>;
        const list = Object.values(val).map((d) => mapDocToJournalEntry(d));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  }

  const q = query(collection(db, path), where('studentUid', '==', studentUid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapDocToJournalEntry(d.data()));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchRegisteredStudentByEmail(
  email: string
): Promise<RegisteredStudent | null> {
  const cleanEmail = email.trim();
  if (!cleanEmail) return null;
  const regId = normalizeEmailDocId(cleanEmail);
  const path = `registered_students/${regId}`;
  try {
    if (rtdb) {
      const snap = await rtdbGet(rtdbRef(rtdb, path));
      if (!snap.exists()) return null;
      return mapDocToRegisteredStudent(snap.val() as Record<string, any>, regId);
    }
    const snap = await getDoc(doc(db, 'registered_students', regId));
    if (!snap.exists()) return null;
    return mapDocToRegisteredStudent(snap.data(), snap.id);
  } catch (error) {
    console.warn(`Registered student lookup skipped for ${path}`, error);
    return null;
  }
}

export async function fetchRegisteredStudents(): Promise<RegisteredStudent[]> {
  const path = 'registered_students';
  try {
    if (rtdb) {
      const snap = await rtdbGet(rtdbRef(rtdb, path));
      if (!snap.exists()) return [];
      const val = snap.val() as Record<string, Record<string, any>>;
      return Object.entries(val).map(([id, data]) => mapDocToRegisteredStudent(data, id));
    }
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => mapDocToRegisteredStudent(d.data(), d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface StudentCredentialAuthResult {
  student: RegisteredStudent;
  credId: string;
}

function mapCredentialDocToStudent(
  data: Record<string, any>,
  credId: string
): RegisteredStudent {
  return {
    id: String(data.regId ?? data.id ?? credId),
    username: String(data.username ?? ''),
    nama: String(data.nama ?? ''),
    kelas: String(data.kelas ?? ''),
    nisn: String(data.nisn ?? data.username ?? ''),
    email: '',
    pinHash: '',
    agamaMode: data.agamaMode === 'non_islam' ? 'non_islam' : 'islam',
    agamaLabel: String(data.agamaLabel ?? 'Islam'),
    active: Boolean(data.active ?? true),
    createdByEmail: ADMIN_BOOTSTRAP_EMAIL,
  };
}

export async function fetchStudentCredentialByVariants(
  credIds: string[]
): Promise<StudentCredentialAuthResult | null> {
  const uniqueIds = Array.from(
    new Set(credIds.filter((cid) => /^cred_[a-f0-9]{64}$/.test(cid)))
  );
  for (const credId of uniqueIds) {
    try {
      if (rtdb) {
        const snap = await rtdbGet(rtdbRef(rtdb, `student_credentials/${credId}`));
        if (snap.exists()) {
          const data = snap.val() as Record<string, any>;
          if (data.active === false) continue;
          return {
            credId,
            student: mapCredentialDocToStudent(data, credId),
          };
        }
        continue;
      }

      const snap = await getDoc(doc(db, 'student_credentials', credId));
      if (snap.exists()) {
        const data = snap.data();
        if (data.active === false) continue;
        return {
          credId,
          student: mapCredentialDocToStudent(data, credId),
        };
      }
    } catch {
      // Non-existent doc with resource != null check returns permission-denied; treat as no match
    }
  }
  return null;
}

export async function fetchStudentCredentialByLogin(
  identifier: string,
  pin: string
): Promise<StudentCredentialAuthResult | null> {
  const cleanId = identifier.trim().toLowerCase();
  const cleanPin = pin.trim();
  if (!cleanId || !cleanPin) return null;

  const candidateIds = new Set<string>([cleanId]);
  if (/^\d+$/.test(cleanId)) {
    const noZero = cleanId.replace(/^0+/, '');
    if (noZero) candidateIds.add(noZero);
  }

  const credIds = Array.from(candidateIds).map((cand) =>
    buildStudentCredentialId(cand, cleanPin)
  );
  return fetchStudentCredentialByVariants(credIds);
}

export async function savePinJournalEntryToCloud(
  entry: JournalEntry,
  profile: StudentProfile,
  credId: string,
  regId: string
): Promise<JournalEntry> {
  const cleanCredId = credId.trim();
  const cleanRegId = regId.trim().slice(0, 160);
  const pinEntryId = buildPinJournalEntryId(cleanCredId, entry.tanggal);
  if (!pinEntryId || !cleanRegId) {
    throw new Error('Kredensial akun siswa tidak valid untuk sinkronisasi server.');
  }

  const path = `pin_journal_entries/${pinEntryId}`;
  const status = computeHabitStatus(entry);
  const canonicalStudentUid = `reg_${cleanRegId}`;
  const safeNama = profile.nama.trim().slice(0, 100);
  const safeKelas = profile.kelas.trim().slice(0, 30);

  const basePayload = {
    id: pinEntryId,
    credId: cleanCredId,
    regId: cleanRegId,
    studentUid: canonicalStudentUid,
    studentNama: safeNama.length >= 2 ? safeNama : 'Siswa',
    studentKelas: safeKelas.length >= 1 ? safeKelas : '7A',
    tanggal: entry.tanggal,
    bangunPagiJam: entry.bangunPagiJam.slice(0, 10),
    bangunPagiDone: Boolean(entry.bangunPagiDone),
    ibadahMode: entry.ibadahMode,
    ibadahIslam: {
      subuh: Boolean(entry.ibadahIslam.subuh),
      duhur: Boolean(entry.ibadahIslam.duhur),
      ashar: Boolean(entry.ibadahIslam.ashar),
      magrib: Boolean(entry.ibadahIslam.magrib),
      isya: Boolean(entry.ibadahIslam.isya),
    },
    ibadahNonIslam: {
      agama: entry.ibadahNonIslam.agama.trim().slice(0, 40),
      terlaksana: Boolean(entry.ibadahNonIslam.terlaksana),
      kegiatan: entry.ibadahNonIslam.kegiatan.trim().slice(0, 250),
      jam: entry.ibadahNonIslam.jam.trim().slice(0, 10),
    },
    olahragaTanggal: (isValidDateFormat(entry.olahragaTanggal) ? entry.olahragaTanggal : entry.tanggal).slice(0, 10),
    olahragaKegiatan: entry.olahragaKegiatan.trim().slice(0, 200),
    olahragaDone: Boolean(entry.olahragaDone),
    membacaTanggal: (isValidDateFormat(entry.membacaTanggal) ? entry.membacaTanggal : entry.tanggal).slice(0, 10),
    membacaKegiatan: entry.membacaKegiatan.trim().slice(0, 250),
    membacaDone: Boolean(entry.membacaDone),
    makanTanggal: (isValidDateFormat(entry.makanTanggal) ? entry.makanTanggal : entry.tanggal).slice(0, 10),
    makanPagi: Boolean(entry.makanPagi),
    makanPagiMenu: entry.makanPagiMenu.trim().slice(0, 120),
    makanSiang: Boolean(entry.makanSiang),
    makanSiangMenu: entry.makanSiangMenu.trim().slice(0, 120),
    makanMalam: Boolean(entry.makanMalam),
    makanMalamMenu: entry.makanMalamMenu.trim().slice(0, 120),
    bermasyarakatTanggal: (isValidDateFormat(entry.bermasyarakatTanggal) ? entry.bermasyarakatTanggal : entry.tanggal).slice(0, 10),
    bermasyarakatKegiatan: entry.bermasyarakatKegiatan.trim().slice(0, 250),
    bermasyarakatDone: Boolean(entry.bermasyarakatDone),
    tidurCepatJam: entry.tidurCepatJam.slice(0, 10),
    tidurCepatDone: Boolean(entry.tidurCepatDone),
    completedCount: status.completedCount,
  };

  try {
    if (rtdb) {
      const targetRef = rtdbRef(rtdb, path);
      let createdAtValue: unknown = rtdbServerTimestamp();
      try {
        const existing = await rtdbGet(targetRef);
        if (existing.exists() && existing.val()?.createdAt) {
          createdAtValue = existing.val().createdAt;
        }
      } catch {
        // Non-existent node in RTDB may throw permission-denied on pre-read
      }
      await rtdbSet(targetRef, {
        ...basePayload,
        createdAt: createdAtValue,
        updatedAt: rtdbServerTimestamp(),
      });
      return mapDocToJournalEntry(basePayload);
    }

    const ref = doc(db, 'pin_journal_entries', pinEntryId);
    const existing = await getDoc(ref);
    await setDoc(ref, {
      ...basePayload,
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return mapDocToJournalEntry(basePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPinStudentEntriesForDates(
  credId: string,
  dates: string[]
): Promise<JournalEntry[]> {
  const cleanCredId = credId.trim();
  if (!/^cred_[a-f0-9]{64}$/.test(cleanCredId)) return [];
  const validDates = Array.from(new Set(dates.filter((d) => isValidDateFormat(d))));
  if (validDates.length === 0) return [];

  const results = await Promise.all(
    validDates.map(async (tanggal) => {
      const pinEntryId = buildPinJournalEntryId(cleanCredId, tanggal);
      if (!pinEntryId) return null;
      try {
        if (rtdb) {
          const snap = await rtdbGet(rtdbRef(rtdb, `pin_journal_entries/${pinEntryId}`));
          if (!snap.exists()) return null;
          return mapDocToJournalEntry(snap.val() as Record<string, any>);
        }
        const snap = await getDoc(doc(db, 'pin_journal_entries', pinEntryId));
        if (!snap.exists()) return null;
        return mapDocToJournalEntry(snap.data());
      } catch {
        return null;
      }
    })
  );

  return results.filter((item): item is JournalEntry => item !== null);
}

export async function upsertRegisteredStudent(
  record: RegisteredStudent,
  credentialIds: string[] = []
): Promise<void> {
  const path = `registered_students/${record.id}`;
  try {
    if (rtdb) {
      const existing = await rtdbGet(rtdbRef(rtdb, path));
      const regCreatedAt = existing.exists()
        ? existing.val().createdAt
        : rtdbServerTimestamp();
      const updates: Record<string, unknown> = {
        [path]: {
          id: record.id.trim().slice(0, 160),
          username: record.username.trim().slice(0, 50),
          nama: record.nama.trim().slice(0, 100),
          kelas: record.kelas.trim().slice(0, 30),
          nisn: record.nisn.trim().slice(0, 30),
          email: record.email.trim().slice(0, 150),
          pinHash: record.pinHash.trim().slice(0, 128),
          agamaMode: record.agamaMode,
          agamaLabel: record.agamaLabel.trim().slice(0, 40),
          active: Boolean(record.active),
          createdByEmail: record.createdByEmail.trim().slice(0, 150),
          createdAt: regCreatedAt,
          updatedAt: rtdbServerTimestamp(),
        },
      };

      for (const credId of credentialIds) {
        if (!/^cred_[a-f0-9]{64}$/.test(credId)) continue;
        const credPath = `student_credentials/${credId}`;
        const existingCred = await rtdbGet(rtdbRef(rtdb, credPath));
        updates[credPath] = {
          id: credId,
          regId: record.id.trim().slice(0, 160),
          username: record.username.trim().slice(0, 50),
          nama: record.nama.trim().slice(0, 100),
          kelas: record.kelas.trim().slice(0, 30),
          nisn: record.nisn.trim().slice(0, 30),
          agamaMode: record.agamaMode,
          agamaLabel: record.agamaLabel.trim().slice(0, 40),
          active: Boolean(record.active),
          createdAt: existingCred.exists()
            ? existingCred.val().createdAt
            : rtdbServerTimestamp(),
          updatedAt: rtdbServerTimestamp(),
        };
      }
      await rtdbUpdate(rtdbRef(rtdb), updates);
      return;
    }

    const ref = doc(db, 'registered_students', record.id);
    const existing = await getDoc(ref);
    const createdAtValue = existing.exists() ? existing.data().createdAt : serverTimestamp();
    await setDoc(ref, {
      id: record.id.trim().slice(0, 160),
      username: record.username.trim().slice(0, 50),
      nama: record.nama.trim().slice(0, 100),
      kelas: record.kelas.trim().slice(0, 30),
      nisn: record.nisn.trim().slice(0, 30),
      email: record.email.trim().slice(0, 150),
      pinHash: record.pinHash.trim().slice(0, 128),
      agamaMode: record.agamaMode,
      agamaLabel: record.agamaLabel.trim().slice(0, 40),
      active: Boolean(record.active),
      createdByEmail: record.createdByEmail.trim().slice(0, 150),
      createdAt: createdAtValue,
      updatedAt: serverTimestamp(),
    });

    for (const credId of credentialIds) {
      if (!/^cred_[a-f0-9]{64}$/.test(credId)) continue;
      const credRef = doc(db, 'student_credentials', credId);
      const existingCred = await getDoc(credRef);
      await setDoc(credRef, {
        id: credId,
        regId: record.id.trim().slice(0, 160),
        username: record.username.trim().slice(0, 50),
        nama: record.nama.trim().slice(0, 100),
        kelas: record.kelas.trim().slice(0, 30),
        nisn: record.nisn.trim().slice(0, 30),
        agamaMode: record.agamaMode,
        agamaLabel: record.agamaLabel.trim().slice(0, 40),
        active: Boolean(record.active),
        createdAt: existingCred.exists() ? existingCred.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertRegisteredStudentsBatch(
  records: RegisteredStudent[],
  credentialIdsByRecordId: Record<string, string[]> = {}
): Promise<void> {
  if (records.length === 0) return;
  const path = 'registered_students';
  try {
    if (rtdb) {
      const regSnaps = await Promise.all(
        records.map((r) => rtdbGet(rtdbRef(rtdb, `registered_students/${r.id}`)))
      );
      const allCredIds: string[] = [];
      for (const rec of records) {
        for (const cid of credentialIdsByRecordId[rec.id] ?? []) {
          if (/^cred_[a-f0-9]{64}$/.test(cid)) allCredIds.push(cid);
        }
      }
      const credSnaps = await Promise.all(
        allCredIds.map((cid) => rtdbGet(rtdbRef(rtdb, `student_credentials/${cid}`)))
      );
      const credCreatedMap = new Map<string, unknown>();
      credSnaps.forEach((snap, idx) => {
        if (snap.exists()) credCreatedMap.set(allCredIds[idx], snap.val().createdAt);
      });

      const updates: Record<string, unknown> = {};
      records.forEach((record, idx) => {
        const existingReg = regSnaps[idx];
        const regCreatedAt = existingReg.exists()
          ? existingReg.val().createdAt
          : rtdbServerTimestamp();
        updates[`registered_students/${record.id}`] = {
          id: record.id.trim().slice(0, 160),
          username: record.username.trim().slice(0, 50),
          nama: record.nama.trim().slice(0, 100),
          kelas: record.kelas.trim().slice(0, 30),
          nisn: record.nisn.trim().slice(0, 30),
          email: record.email.trim().slice(0, 150),
          pinHash: record.pinHash.trim().slice(0, 128),
          agamaMode: record.agamaMode,
          agamaLabel: record.agamaLabel.trim().slice(0, 40),
          active: Boolean(record.active),
          createdByEmail: record.createdByEmail.trim().slice(0, 150),
          createdAt: regCreatedAt,
          updatedAt: rtdbServerTimestamp(),
        };

        for (const credId of credentialIdsByRecordId[record.id] ?? []) {
          if (!/^cred_[a-f0-9]{64}$/.test(credId)) continue;
          updates[`student_credentials/${credId}`] = {
            id: credId,
            regId: record.id.trim().slice(0, 160),
            username: record.username.trim().slice(0, 50),
            nama: record.nama.trim().slice(0, 100),
            kelas: record.kelas.trim().slice(0, 30),
            nisn: record.nisn.trim().slice(0, 30),
            agamaMode: record.agamaMode,
            agamaLabel: record.agamaLabel.trim().slice(0, 40),
            active: Boolean(record.active),
            createdAt: credCreatedMap.get(credId) ?? rtdbServerTimestamp(),
            updatedAt: rtdbServerTimestamp(),
          };
        }
      });

      await rtdbUpdate(rtdbRef(rtdb), updates);
      return;
    }

    const ops: Array<{
      ref: ReturnType<typeof doc>;
      payload: Record<string, unknown>;
    }> = [];

    const regSnaps = await Promise.all(
      records.map((r) => getDoc(doc(db, 'registered_students', r.id)))
    );

    const allCredIds: string[] = [];
    for (const rec of records) {
      for (const cid of credentialIdsByRecordId[rec.id] ?? []) {
        if (/^cred_[a-f0-9]{64}$/.test(cid)) allCredIds.push(cid);
      }
    }
    const credSnaps = await Promise.all(
      allCredIds.map((cid) => getDoc(doc(db, 'student_credentials', cid)))
    );
    const credCreatedMap = new Map<string, unknown>();
    credSnaps.forEach((snap, idx) => {
      if (snap.exists()) credCreatedMap.set(allCredIds[idx], snap.data().createdAt);
    });

    records.forEach((record, idx) => {
      const existingReg = regSnaps[idx];
      const regCreatedAt = existingReg.exists() ? existingReg.data().createdAt : serverTimestamp();
      ops.push({
        ref: doc(db, 'registered_students', record.id),
        payload: {
          id: record.id.trim().slice(0, 160),
          username: record.username.trim().slice(0, 50),
          nama: record.nama.trim().slice(0, 100),
          kelas: record.kelas.trim().slice(0, 30),
          nisn: record.nisn.trim().slice(0, 30),
          email: record.email.trim().slice(0, 150),
          pinHash: record.pinHash.trim().slice(0, 128),
          agamaMode: record.agamaMode,
          agamaLabel: record.agamaLabel.trim().slice(0, 40),
          active: Boolean(record.active),
          createdByEmail: record.createdByEmail.trim().slice(0, 150),
          createdAt: regCreatedAt,
          updatedAt: serverTimestamp(),
        },
      });

      for (const credId of credentialIdsByRecordId[record.id] ?? []) {
        if (!/^cred_[a-f0-9]{64}$/.test(credId)) continue;
        ops.push({
          ref: doc(db, 'student_credentials', credId),
          payload: {
            id: credId,
            regId: record.id.trim().slice(0, 160),
            username: record.username.trim().slice(0, 50),
            nama: record.nama.trim().slice(0, 100),
            kelas: record.kelas.trim().slice(0, 30),
            nisn: record.nisn.trim().slice(0, 30),
            agamaMode: record.agamaMode,
            agamaLabel: record.agamaLabel.trim().slice(0, 40),
            active: Boolean(record.active),
            createdAt: credCreatedMap.get(credId) ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }
    });

    const CHUNK_SIZE = 400;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        batch.set(op.ref, op.payload);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRegisteredStudent(id: string): Promise<void> {
  const path = `registered_students/${id}`;
  try {
    if (rtdb) {
      await rtdbRemove(rtdbRef(rtdb, path));
      try {
        const q = rtdbQuery(
          rtdbRef(rtdb, 'student_credentials'),
          orderByChild('regId'),
          equalTo(id)
        );
        const snap = await rtdbGet(q);
        if (snap.exists()) {
          const val = snap.val() as Record<string, unknown>;
          const updates: Record<string, null> = {};
          for (const credId of Object.keys(val)) {
            updates[`student_credentials/${credId}`] = null;
          }
          await rtdbUpdate(rtdbRef(rtdb), updates);
        }
      } catch {
        // Ignore credential cleanup if secondary admin cannot query list
      }
      return;
    }

    await deleteDoc(doc(db, 'registered_students', id));
    try {
      const q = query(collection(db, 'student_credentials'), where('regId', '==', id));
      const snap = await getDocs(q);
      await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
    } catch {
      // Secondary admins cannot list student_credentials; ignore cleanup safely
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllRegisteredStudents(ids: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return;
  const idSet = new Set(uniqueIds);
  const path = 'registered_students';

  try {
    if (rtdb) {
      const pathsToRemove: string[] = uniqueIds.map((id) => `registered_students/${id}`);
      try {
        const credSnap = await rtdbGet(rtdbRef(rtdb, 'student_credentials'));
        if (credSnap.exists()) {
          const val = credSnap.val() as Record<string, { regId?: unknown }>;
          for (const [credId, data] of Object.entries(val)) {
            if (data?.regId && idSet.has(String(data.regId))) {
              pathsToRemove.push(`student_credentials/${credId}`);
            }
          }
        }
      } catch {
        // Ignore credential list cleanup if rules restrict reading student_credentials list
      }

      const CHUNK_SIZE = 300;
      for (let i = 0; i < pathsToRemove.length; i += CHUNK_SIZE) {
        const chunk = pathsToRemove.slice(i, i + CHUNK_SIZE);
        const updates: Record<string, null> = {};
        for (const p of chunk) {
          updates[p] = null;
        }
        await rtdbUpdate(rtdbRef(rtdb), updates);
      }
      return;
    }

    const refsToDelete: Array<ReturnType<typeof doc>> = uniqueIds.map((id) =>
      doc(db, 'registered_students', id)
    );

    try {
      const credSnap = await getDocs(collection(db, 'student_credentials'));
      for (const d of credSnap.docs) {
        const regId = String(d.data().regId ?? '');
        if (idSet.has(regId)) {
          refsToDelete.push(d.ref);
        }
      }
    } catch {
      // Secondary admins cannot list student_credentials; ignore cleanup safely
    }

    const CHUNK_SIZE = 400;
    for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
      const chunk = refsToDelete.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteJournalEntryFromCloud(entryId: string): Promise<void> {
  const cleanId = entryId.trim();
  if (!cleanId) {
    throw new Error('ID jurnal tidak valid untuk dihapus.');
  }
  const collectionName = resolveJournalEntryCollection(cleanId);
  const path = `${collectionName}/${cleanId}`;
  try {
    if (rtdb) {
      await rtdbRemove(rtdbRef(rtdb, path));
      return;
    }
    await deleteDoc(doc(db, collectionName, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface AdminRecord {
  uid: string;
  email: string;
  name: string;
}

export interface AdminDataCallbacks {
  onStudents: (students: StudentProfile[]) => void;
  onEntries: (entries: JournalEntry[]) => void;
  onRegisteredStudents: (registeredStudents: RegisteredStudent[]) => void;
  onAdmins?: (admins: AdminRecord[]) => void;
}

function mergeJournalEntryLists(
  primary: JournalEntry[],
  secondary: JournalEntry[]
): JournalEntry[] {
  const byKey = new Map<string, JournalEntry>();
  for (const e of secondary) {
    byKey.set(`${e.studentUid}::${e.tanggal}`, e);
  }
  for (const e of primary) {
    byKey.set(`${e.studentUid}::${e.tanggal}`, e);
  }
  return Array.from(byKey.values());
}

export function subscribeAllAdminData(
  isBootstrappedAdmin: boolean,
  callbacks: AdminDataCallbacks,
  onError: (error: Error) => void
): Unsubscribe {
  if (!isBootstrappedAdmin) {
    callbacks.onStudents([]);
    callbacks.onEntries([]);
    callbacks.onRegisteredStudents([]);
    callbacks.onAdmins?.([]);
    return () => {};
  }

  let googleEntries: JournalEntry[] = [];
  let pinEntries: JournalEntry[] = [];
  const emitMergedEntries = () => {
    callbacks.onEntries(mergeJournalEntryLists(googleEntries, pinEntries));
  };

  if (rtdb) {
    const unsubs: Unsubscribe[] = [];
    unsubs.push(
      onValue(
        rtdbRef(rtdb, 'students'),
        (snap) => {
          if (!snap.exists()) {
            callbacks.onStudents([]);
            return;
          }
          const val = snap.val() as Record<string, Record<string, any>>;
          callbacks.onStudents(
            Object.entries(val).map(([id, data]) => mapDocToStudentProfile(data, id))
          );
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'students');
          } catch (wrapped) {
            onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      )
    );

    unsubs.push(
      onValue(
        rtdbRef(rtdb, 'journal_entries'),
        (snap) => {
          if (!snap.exists()) {
            googleEntries = [];
            emitMergedEntries();
            return;
          }
          const val = snap.val() as Record<string, Record<string, any>>;
          googleEntries = Object.entries(val).map(([id, data]) => mapDocToJournalEntry(data, id));
          emitMergedEntries();
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'journal_entries');
          } catch (wrapped) {
            onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      )
    );

    unsubs.push(
      onValue(
        rtdbRef(rtdb, 'pin_journal_entries'),
        (snap) => {
          if (!snap.exists()) {
            pinEntries = [];
            emitMergedEntries();
            return;
          }
          const val = snap.val() as Record<string, Record<string, any>>;
          pinEntries = Object.entries(val).map(([id, data]) => mapDocToJournalEntry(data, id));
          emitMergedEntries();
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'pin_journal_entries');
          } catch (wrapped) {
            onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      )
    );

    unsubs.push(
      onValue(
        rtdbRef(rtdb, 'registered_students'),
        (snap) => {
          if (!snap.exists()) {
            callbacks.onRegisteredStudents([]);
            return;
          }
          const val = snap.val() as Record<string, Record<string, any>>;
          callbacks.onRegisteredStudents(
            Object.entries(val).map(([id, data]) => mapDocToRegisteredStudent(data, id))
          );
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'registered_students');
          } catch (wrapped) {
            onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      )
    );

    if (callbacks.onAdmins) {
      unsubs.push(
        onValue(
          rtdbRef(rtdb, 'admins'),
          (snap) => {
            if (!snap.exists()) {
              callbacks.onAdmins?.([]);
              return;
            }
            const val = snap.val() as Record<string, Record<string, any>>;
            callbacks.onAdmins?.(
              Object.entries(val).map(([id, data]) => ({
                uid: String(data.uid ?? id),
                email: String(data.email ?? ''),
                name: String(data.name ?? ''),
              }))
            );
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, 'admins');
            } catch (wrapped) {
              onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
            }
          }
        )
      );
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }

  const unsubs: Unsubscribe[] = [];
  unsubs.push(
    onSnapshot(
      collection(db, 'students'),
      (snap) => {
        callbacks.onStudents(snap.docs.map((d) => mapDocToStudentProfile(d.data(), d.id)));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'students');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'journal_entries'),
      (snap) => {
        googleEntries = snap.docs.map((d) => mapDocToJournalEntry(d.data(), d.id));
        emitMergedEntries();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'journal_entries');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'pin_journal_entries'),
      (snap) => {
        pinEntries = snap.docs.map((d) => mapDocToJournalEntry(d.data(), d.id));
        emitMergedEntries();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'pin_journal_entries');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'registered_students'),
      (snap) => {
        callbacks.onRegisteredStudents(
          snap.docs.map((d) => mapDocToRegisteredStudent(d.data(), d.id))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'registered_students');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    )
  );

  if (callbacks.onAdmins) {
    unsubs.push(
      onSnapshot(
        collection(db, 'admins'),
        (snap) => {
          callbacks.onAdmins?.(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                uid: String(data.uid ?? d.id),
                email: String(data.email ?? ''),
                name: String(data.name ?? ''),
              };
            })
          );
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'admins');
          } catch (wrapped) {
            onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      )
    );
  }

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

export async function fetchAllAdminData(): Promise<{
  students: StudentProfile[];
  entries: JournalEntry[];
  registeredStudents: RegisteredStudent[];
}> {
  const studentsPath = 'students';
  const entriesPath = 'journal_entries';
  const pinEntriesPath = 'pin_journal_entries';
  let students: StudentProfile[] = [];
  let googleEntries: JournalEntry[] = [];
  let pinEntries: JournalEntry[] = [];
  let registeredStudents: RegisteredStudent[] = [];

  if (rtdb) {
    try {
      const sSnap = await rtdbGet(rtdbRef(rtdb, studentsPath));
      if (sSnap.exists()) {
        const val = sSnap.val() as Record<string, Record<string, any>>;
        students = Object.entries(val).map(([id, data]) => mapDocToStudentProfile(data, id));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, studentsPath);
    }

    try {
      const eSnap = await rtdbGet(rtdbRef(rtdb, entriesPath));
      if (eSnap.exists()) {
        const val = eSnap.val() as Record<string, Record<string, any>>;
        googleEntries = Object.entries(val).map(([id, data]) => mapDocToJournalEntry(data, id));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, entriesPath);
    }

    try {
      const pSnap = await rtdbGet(rtdbRef(rtdb, pinEntriesPath));
      if (pSnap.exists()) {
        const val = pSnap.val() as Record<string, Record<string, any>>;
        pinEntries = Object.entries(val).map(([id, data]) => mapDocToJournalEntry(data, id));
      }
    } catch {
      pinEntries = [];
    }

    try {
      registeredStudents = await fetchRegisteredStudents();
    } catch {
      registeredStudents = [];
    }

    return {
      students,
      entries: mergeJournalEntryLists(googleEntries, pinEntries),
      registeredStudents,
    };
  }

  try {
    const sSnap = await getDocs(collection(db, studentsPath));
    students = sSnap.docs.map((d) => mapDocToStudentProfile(d.data(), d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, studentsPath);
  }

  try {
    const eSnap = await getDocs(collection(db, entriesPath));
    googleEntries = eSnap.docs.map((d) => mapDocToJournalEntry(d.data(), d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, entriesPath);
  }

  try {
    const pSnap = await getDocs(collection(db, pinEntriesPath));
    pinEntries = pSnap.docs.map((d) => mapDocToJournalEntry(d.data(), d.id));
  } catch {
    pinEntries = [];
  }

  try {
    registeredStudents = await fetchRegisteredStudents();
  } catch {
    registeredStudents = [];
  }

  return {
    students,
    entries: mergeJournalEntryLists(googleEntries, pinEntries),
    registeredStudents,
  };
}

export async function fetchAdminUsers(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    if (rtdb) {
      const snap = await rtdbGet(rtdbRef(rtdb, path));
      if (!snap.exists()) return [];
      const val = snap.val() as Record<string, Record<string, any>>;
      return Object.entries(val).map(([id, data]) => ({
        uid: String(data.uid ?? id),
        email: String(data.email ?? ''),
        name: String(data.name ?? ''),
      }));
    }
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        email: String(data.email ?? ''),
        name: String(data.name ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminUser(record: AdminRecord): Promise<void> {
  const path = `admins/${record.uid}`;
  try {
    if (rtdb) {
      await rtdbSet(rtdbRef(rtdb, path), {
        uid: record.uid.trim(),
        email: record.email.trim().slice(0, 150),
        name: record.name.trim().slice(0, 100),
        createdAt: rtdbServerTimestamp(),
      });
      return;
    }
    await setDoc(doc(db, 'admins', record.uid), {
      uid: record.uid.trim(),
      email: record.email.trim().slice(0, 150),
      name: record.name.trim().slice(0, 100),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    if (rtdb) {
      await rtdbRemove(rtdbRef(rtdb, path));
      return;
    }
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
