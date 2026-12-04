import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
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
  buildStudentCredentialId,
  computeHabitStatus,
  normalizeEmailDocId,
} from '../utils/journalLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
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
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    // Non-admin users may receive permission denied if reading someone else's,
    // though owner get is allowed; fail safely to false.
    console.warn(`Admin check skipped for ${path}`);
    return false;
  }
}

export async function fetchStudentProfile(uid: string): Promise<StudentProfile | null> {
  const path = `students/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'students', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      nama: String(data.nama ?? ''),
      kelas: String(data.kelas ?? ''),
      nisn: String(data.nisn ?? ''),
      agamaMode: data.agamaMode === 'non_islam' ? 'non_islam' : 'islam',
      agamaLabel: String(data.agamaLabel ?? 'Islam'),
      email: String(data.email ?? ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertStudentProfile(profile: StudentProfile): Promise<void> {
  const path = `students/${profile.uid}`;
  try {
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
  // Ensure parent student document exists first (required by Firestore security rule exists(...))
  await upsertStudentProfile(profile);

  const path = `journal_entries/${entry.id}`;
  const status = computeHabitStatus(entry);
  try {
    const ref = doc(db, 'journal_entries', entry.id);
    const existing = await getDoc(ref);
    const payload = {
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
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mapDocToJournalEntry(data: Record<string, any>): JournalEntry {
  return {
    id: String(data.id ?? ''),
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

export function subscribeStudentEntries(
  studentUid: string,
  onData: (entries: JournalEntry[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'journal_entries';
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
    const snap = await getDoc(doc(db, 'registered_students', regId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: String(data.id ?? snap.id),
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
  } catch (error) {
    console.warn(`Registered student lookup skipped for ${path}`, error);
    return null;
  }
}

export async function fetchRegisteredStudents(): Promise<RegisteredStudent[]> {
  const path = 'registered_students';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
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
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentCredentialByLogin(
  identifier: string,
  pin: string
): Promise<RegisteredStudent | null> {
  const cleanId = identifier.trim().toLowerCase();
  const cleanPin = pin.trim();
  if (!cleanId || !cleanPin) return null;

  const candidateIds = new Set<string>([cleanId]);
  if (/^\d+$/.test(cleanId)) {
    const noZero = cleanId.replace(/^0+/, '');
    if (noZero) candidateIds.add(noZero);
  }

  for (const cand of candidateIds) {
    const credId = buildStudentCredentialId(cand, cleanPin);
    try {
      const snap = await getDoc(doc(db, 'student_credentials', credId));
      if (snap.exists()) {
        const data = snap.data();
        if (data.active === false) continue;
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
    } catch {
      // Non-existent doc with resource != null check returns permission-denied; treat as no match
    }
  }
  return null;
}

export async function upsertRegisteredStudent(
  record: RegisteredStudent,
  credentialIds: string[] = []
): Promise<void> {
  const path = `registered_students/${record.id}`;
  try {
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
    const ops: Array<{
      ref: ReturnType<typeof doc>;
      payload: Record<string, unknown>;
    }> = [];

    // Fetch existing docs individually (works for both bootstrapped and secondary admins)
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

export async function fetchAllAdminData(): Promise<{
  students: StudentProfile[];
  entries: JournalEntry[];
  registeredStudents: RegisteredStudent[];
}> {
  const studentsPath = 'students';
  const entriesPath = 'journal_entries';
  let students: StudentProfile[] = [];
  let entries: JournalEntry[] = [];
  let registeredStudents: RegisteredStudent[] = [];

  try {
    const sSnap = await getDocs(collection(db, studentsPath));
    students = sSnap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        nama: String(data.nama ?? ''),
        kelas: String(data.kelas ?? ''),
        nisn: String(data.nisn ?? ''),
        agamaMode: data.agamaMode === 'non_islam' ? 'non_islam' : 'islam',
        agamaLabel: String(data.agamaLabel ?? 'Islam'),
        email: String(data.email ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, studentsPath);
  }

  try {
    const eSnap = await getDocs(collection(db, entriesPath));
    entries = eSnap.docs.map((d) => mapDocToJournalEntry(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, entriesPath);
  }

  try {
    registeredStudents = await fetchRegisteredStudents();
  } catch {
    registeredStudents = [];
  }

  return { students, entries, registeredStudents };
}

export interface AdminRecord {
  uid: string;
  email: string;
  name: string;
}

export async function fetchAdminUsers(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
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
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
