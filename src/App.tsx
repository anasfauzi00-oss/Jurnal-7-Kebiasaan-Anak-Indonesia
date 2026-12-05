import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowLeft } from 'lucide-react';
import { AdminRecapView } from './components/AdminRecapView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HostingGuideView } from './components/HostingGuideView';
import { JournalForm } from './components/JournalForm';
import { LoginPortal } from './components/LoginPortal';
import { StudentHistoryView } from './components/StudentHistoryView';
import { StudentIdentityBar } from './components/StudentIdentityBar';
import { TopNav } from './components/TopNav';
import {
  DEMO_STUDENTS,
  buildDemoJournalEntries,
  buildDemoRegisteredStudents,
} from './data/seedData';
import {
  addAdminUser,
  auth,
  checkIsUserAdmin,
  deleteAllRegisteredStudents,
  deleteJournalEntryFromCloud,
  deleteRegisteredStudent,
  fetchAdminUsers,
  fetchAllAdminData,
  fetchPinStudentEntriesForDates,
  fetchRegisteredStudentByEmail,
  fetchStudentCredentialByLogin,
  fetchStudentCredentialByVariants,
  fetchStudentProfile,
  removeAdminUser,
  saveJournalEntryToFirestore,
  savePinJournalEntryToCloud,
  signInWithGoogle,
  signOutUser,
  subscribeAllAdminData,
  subscribeStudentEntries,
  subscribeStudentProfile,
  testFirestoreConnection,
  upsertRegisteredStudent,
  upsertRegisteredStudentsBatch,
  upsertStudentProfile,
  type AdminRecord,
} from './lib/firebase';
import type {
  JournalEntry,
  NavTab,
  RegisteredStudent,
  StudentProfile,
} from './types/journal';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  authenticateRegisteredStudent,
  buildJournalEntryId,
  buildStudentCredentialVariants,
  createEmptyJournalEntry,
  formatFirebaseAuthError,
  getRecentDateList,
  getTodayLocalDate,
  getVisibleTabsForRole,
  isStudentOnlyLinkLocation,
  toStudentProfileFromRegistered,
  validateJournalBeforeSave,
  type UserRole,
} from './utils/journalLogic';

const LS_STUDENTS_KEY = 'jurnal7k_demo_students_v1';
const LS_ENTRIES_KEY = 'jurnal7k_demo_entries_v1';
const LS_REGISTERED_KEY = 'jurnal7k_registered_students_v1';
const LS_ACTIVE_UID_KEY = 'jurnal7k_demo_active_uid_v1';
const LS_PIN_SESSION_KEY = 'jurnal7k_active_pin_session_v1';

interface ActivePinSession {
  uid: string;
  credId: string;
  regId: string;
}

type SessionMode = 'login' | 'demo_student' | 'demo_admin' | 'cloud' | 'hosting_preview';

function loadLocalStudents(): StudentProfile[] {
  try {
    const raw = localStorage.getItem(LS_STUDENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEMO_STUDENTS;
}

function loadLocalEntries(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(LS_ENTRIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return buildDemoJournalEntries();
}

function loadLocalRegisteredStudents(): RegisteredStudent[] {
  try {
    const raw = localStorage.getItem(LS_REGISTERED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return buildDemoRegisteredStudents();
}

function getInitialSessionMode(): SessionMode {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'demo_student';
    }
  }
  return 'login';
}

function getInitialStudentLinkMode(): boolean {
  if (typeof window !== 'undefined') {
    return isStudentOnlyLinkLocation(window.location.pathname, window.location.search);
  }
  return false;
}

function MainApp() {
  const [isStudentLinkMode, setIsStudentLinkMode] = useState<boolean>(getInitialStudentLinkMode);
  const [sessionMode, setSessionMode] = useState<SessionMode>(getInitialSessionMode);
  const [activeTab, setActiveTab] = useState<NavTab>('jurnal');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayLocalDate);
  const intendedRoleRef = useRef<UserRole>('student');

  // Firebase Auth state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authUnauthorizedDomain, setAuthUnauthorizedDomain] = useState<string | null>(null);

  // Demo / Local fallback state (shared between Admin and Student Link in local/preview mode)
  const [demoStudents, setDemoStudents] = useState<StudentProfile[]>(loadLocalStudents);
  const [demoEntries, setDemoEntries] = useState<JournalEntry[]>(loadLocalEntries);
  const [demoRegisteredStudents, setDemoRegisteredStudents] = useState<RegisteredStudent[]>(
    loadLocalRegisteredStudents
  );
  const [activeDemoUid, setActiveDemoUid] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_ACTIVE_UID_KEY) || DEMO_STUDENTS[0].uid;
    } catch {
      return DEMO_STUDENTS[0].uid;
    }
  });
  const [activePinSession, setActivePinSession] = useState<ActivePinSession | null>(() => {
    try {
      const raw = localStorage.getItem(LS_PIN_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ActivePinSession>;
        if (
          typeof parsed.uid === 'string' &&
          typeof parsed.credId === 'string' &&
          typeof parsed.regId === 'string' &&
          /^cred_[a-f0-9]{64}$/.test(parsed.credId)
        ) {
          return { uid: parsed.uid, credId: parsed.credId, regId: parsed.regId };
        }
      }
    } catch {
      // ignore
    }
    return null;
  });

  // Cloud state (when signed in)
  const [cloudProfile, setCloudProfile] = useState<StudentProfile | null>(null);
  const [cloudEntries, setCloudEntries] = useState<JournalEntry[]>([]);
  const [adminStudents, setAdminStudents] = useState<StudentProfile[]>([]);
  const [adminEntries, setAdminEntries] = useState<JournalEntry[]>([]);
  const [adminRegisteredStudents, setAdminRegisteredStudents] = useState<RegisteredStudent[]>([]);
  const [adminRecords, setAdminRecords] = useState<AdminRecord[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminSyncError, setAdminSyncError] = useState<string | null>(null);

  // Form working state
  const [draftEntry, setDraftEntry] = useState<JournalEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isCloudMode = Boolean(firebaseUser);

  // Listen to browser back/forward URL changes for ?mode=siswa
  useEffect(() => {
    const onPopState = () => {
      setIsStudentLinkMode(
        isStudentOnlyLinkLocation(window.location.pathname, window.location.search)
      );
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const activeRole: UserRole = useMemo(() => {
    if (isStudentLinkMode) {
      return 'student';
    }
    if (isCloudMode) {
      return isAdminUser ? 'admin' : 'student';
    }
    return sessionMode === 'demo_admin' ? 'admin' : 'student';
  }, [isStudentLinkMode, isCloudMode, isAdminUser, sessionMode]);

  const visibleTabs = useMemo(
    () => getVisibleTabsForRole(activeRole, isStudentLinkMode),
    [activeRole, isStudentLinkMode]
  );

  // Keep activeTab restricted to visibleTabs (prevents student-link mode from ever landing on admin/hosting)
  useEffect(() => {
    if (!visibleTabs.includes(activeTab)) {
      setActiveTab(visibleTabs[0] ?? 'jurnal');
    }
  }, [visibleTabs, activeTab]);

  const activeStudent: StudentProfile = useMemo(() => {
    if (isCloudMode && cloudProfile) return cloudProfile;
    if (isCloudMode && firebaseUser) {
      return {
        uid: firebaseUser.uid,
        nama: firebaseUser.displayName || 'Siswa Hebat',
        kelas: '7A',
        nisn: '',
        agamaMode: 'islam',
        agamaLabel: 'Islam',
        email: firebaseUser.email || '',
      };
    }
    return demoStudents.find((s) => s.uid === activeDemoUid) ?? demoStudents[0];
  }, [isCloudMode, cloudProfile, firebaseUser, demoStudents, activeDemoUid]);

  const activeStudentEntries = useMemo(() => {
    if (isCloudMode) return cloudEntries;
    return demoEntries.filter((e) => e.studentUid === activeStudent.uid);
  }, [isCloudMode, cloudEntries, demoEntries, activeStudent.uid]);

  // Persist local/shared demo data to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LS_STUDENTS_KEY, JSON.stringify(demoStudents));
    } catch {
      // ignore
    }
  }, [demoStudents]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_ENTRIES_KEY, JSON.stringify(demoEntries));
    } catch {
      // ignore
    }
  }, [demoEntries]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_REGISTERED_KEY, JSON.stringify(demoRegisteredStudents));
    } catch {
      // ignore
    }
  }, [demoRegisteredStudents]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_ACTIVE_UID_KEY, activeDemoUid);
    } catch {
      // ignore
    }
  }, [activeDemoUid]);

  useEffect(() => {
    try {
      if (activePinSession) {
        localStorage.setItem(LS_PIN_SESSION_KEY, JSON.stringify(activePinSession));
      } else {
        localStorage.removeItem(LS_PIN_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [activePinSession]);

  // Initialize Firestore connection test & auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const [adminFlag, existingProfile, registeredReg] = await Promise.all([
            checkIsUserAdmin(user),
            fetchStudentProfile(user.uid),
            user.email ? fetchRegisteredStudentByEmail(user.email) : Promise.resolve(null),
          ]);

          // Enforce Admin-registered student access when logging in as non-admin student
          if (!adminFlag && !registeredReg && !existingProfile) {
            setAuthError(
              `Akun Google (${user.email || 'tanpa email'}) belum didaftarkan oleh Admin SMP NEGERI 1 KEMANGKON. Hubungi Guru/Admin untuk mendaftarkan akun Anda, atau masuk menggunakan Username/NISN dan PIN.`
            );
            setFirebaseUser(null);
            setIsAdminUser(false);
            setCloudProfile(null);
            setSessionMode('login');
            await signOutUser();
            setAuthReady(true);
            return;
          }

          if (!adminFlag && registeredReg && !registeredReg.active) {
            setAuthError(
              'Akun siswa Anda sedang dinonaktifkan oleh Admin SMP NEGERI 1 KEMANGKON.'
            );
            setFirebaseUser(null);
            setIsAdminUser(false);
            setCloudProfile(null);
            setSessionMode('login');
            await signOutUser();
            setAuthReady(true);
            return;
          }

          setFirebaseUser(user);
          setSessionMode('cloud');
          setIsAdminUser(adminFlag);

          if (registeredReg) {
            const syncedProfile: StudentProfile = {
              uid: user.uid,
              nama: registeredReg.nama,
              kelas: registeredReg.kelas,
              nisn: registeredReg.nisn || registeredReg.username,
              agamaMode: registeredReg.agamaMode,
              agamaLabel: registeredReg.agamaLabel,
              email: user.email || registeredReg.email,
            };
            // Ensure /students/{uid} exists and reflects Admin-registered identity
            await upsertStudentProfile(syncedProfile);
            setCloudProfile(syncedProfile);
            setNeedsOnboarding(false);
          } else if (existingProfile) {
            setCloudProfile(existingProfile);
            setNeedsOnboarding(false);
          } else {
            const initial: StudentProfile = {
              uid: user.uid,
              nama: user.displayName || 'Siswa Baru',
              kelas: '7A',
              nisn: '',
              agamaMode: 'islam',
              agamaLabel: 'Islam',
              email: user.email || '',
            };
            setCloudProfile(initial);
            setNeedsOnboarding(!adminFlag);
          }

          const inStudentOnly = isStudentOnlyLinkLocation(
            window.location.pathname,
            window.location.search
          );
          if (inStudentOnly) {
            setActiveTab('jurnal');
          } else if (intendedRoleRef.current === 'admin' && adminFlag) {
            setActiveTab('admin');
          } else {
            setActiveTab(adminFlag ? 'admin' : 'jurnal');
          }
        } catch (err) {
          console.error('Failed loading user profile:', err);
        }
      } else {
        setFirebaseUser(null);
        setIsAdminUser(false);
        setNeedsOnboarding(false);
        setCloudProfile(null);
        setCloudEntries([]);
        setAdminStudents([]);
        setAdminEntries([]);
        setAdminRegisteredStudents([]);
        setAdminRecords([]);
        setAdminSyncError(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe to student's own entries & profile in real time when signed in via Google
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsubEntries = subscribeStudentEntries(
      firebaseUser.uid,
      (entries) => setCloudEntries(entries),
      (err) => {
        console.error(err);
      }
    );
    const unsubProfile = subscribeStudentProfile(
      firebaseUser.uid,
      (profile) => {
        if (profile) {
          setCloudProfile(profile);
          setNeedsOnboarding(false);
        }
      },
      (err) => {
        console.error(err);
      }
    );
    return () => {
      unsubEntries();
      unsubProfile();
    };
  }, [authReady, firebaseUser]);

  // Fetch recent cloud entries for PIN-authenticated students so history stays in sync across devices
  useEffect(() => {
    if (isCloudMode || sessionMode !== 'demo_student' || !activePinSession) return;
    if (activePinSession.uid !== activeStudent.uid) return;
    let cancelled = false;
    const dates = Array.from(
      new Set([...getRecentDateList(getTodayLocalDate(), 14), selectedDate])
    );
    fetchPinStudentEntriesForDates(activePinSession.credId, dates)
      .then((cloudPinEntries) => {
        if (cancelled || cloudPinEntries.length === 0) return;
        setDemoEntries((prev) => {
          const next = [...prev];
          for (const remote of cloudPinEntries) {
            const idx = next.findIndex(
              (e) => e.studentUid === remote.studentUid && e.tanggal === remote.tanggal
            );
            if (idx >= 0) {
              next[idx] = remote;
            } else {
              next.push(remote);
            }
          }
          return next;
        });
      })
      .catch(() => {
        // Ignore transient network errors when refreshing PIN history
      });
    return () => {
      cancelled = true;
    };
  }, [isCloudMode, sessionMode, activePinSession, activeStudent.uid, selectedDate]);

  // Manual refresh / mirror helper for admin data
  const refreshAdminCloudData = useCallback(async () => {
    if (!isCloudMode || !isAdminUser) return;
    const isBootstrapped = firebaseUser?.email === ADMIN_BOOTSTRAP_EMAIL;
    if (!isBootstrapped) return;
    setAdminLoading(true);
    setAdminSyncError(null);
    try {
      const [{ students, entries, registeredStudents }, adminsList] = await Promise.all([
        fetchAllAdminData(),
        fetchAdminUsers(),
      ]);
      setAdminStudents(students);
      setAdminEntries(entries);
      setAdminRegisteredStudents(registeredStudents);
      setAdminRecords(adminsList);
      if (registeredStudents.length > 0) {
        setDemoRegisteredStudents((prev) => {
          const byId = new Map(prev.map((r) => [r.id, r]));
          for (const rec of registeredStudents) {
            byId.set(rec.id, rec);
          }
          return Array.from(byId.values());
        });
      }
    } catch (err) {
      setAdminSyncError(
        err instanceof Error ? err.message : 'Gagal memuat data rekap admin.'
      );
    } finally {
      setAdminLoading(false);
    }
  }, [isCloudMode, isAdminUser, firebaseUser?.email]);

  // Real-time subscription for Admin dashboard (live sync with students & Firebase Console)
  useEffect(() => {
    if (
      !authReady ||
      activeTab !== 'admin' ||
      !isCloudMode ||
      !isAdminUser ||
      isStudentLinkMode
    ) {
      return;
    }
    const isBootstrapped = firebaseUser?.email === ADMIN_BOOTSTRAP_EMAIL;
    setAdminLoading(true);
    setAdminSyncError(null);
    const unsub = subscribeAllAdminData(
      isBootstrapped,
      {
        onStudents: (students) => {
          setAdminStudents(students);
          setAdminLoading(false);
        },
        onEntries: (entries) => {
          setAdminEntries(entries);
          setAdminLoading(false);
          setAdminSyncError(null);
        },
        onRegisteredStudents: (registeredStudents) => {
          setAdminRegisteredStudents(registeredStudents);
          setAdminLoading(false);
          if (registeredStudents.length > 0) {
            setDemoRegisteredStudents((prev) => {
              const byId = new Map(prev.map((r) => [r.id, r]));
              for (const rec of registeredStudents) {
                byId.set(rec.id, rec);
              }
              return Array.from(byId.values());
            });
          }
        },
        onAdmins: (adminsList) => {
          setAdminRecords(adminsList);
        },
      },
      (err) => {
        setAdminLoading(false);
        setAdminSyncError(
          err instanceof Error ? err.message : 'Gagal menyinkronkan data rekap admin.'
        );
      }
    );
    return () => unsub();
  }, [authReady, activeTab, isCloudMode, isAdminUser, isStudentLinkMode, firebaseUser?.email]);

  // Clear feedback only when student or selected date changes
  useEffect(() => {
    setFeedback(null);
  }, [activeStudent.uid, selectedDate]);

  // Sync draftEntry whenever activeStudent, selectedDate, or stored entries change
  useEffect(() => {
    const targetId = buildJournalEntryId(activeStudent.uid, selectedDate);
    const existing = activeStudentEntries.find(
      (e) => e.id === targetId || e.tanggal === selectedDate
    );
    if (existing) {
      setDraftEntry(existing);
    } else {
      setDraftEntry(createEmptyJournalEntry(activeStudent, selectedDate));
    }
  }, [activeStudent, selectedDate, activeStudentEntries]);

  const handleGoogleLogin = async (role: UserRole) => {
    intendedRoleRef.current = role;
    setActivePinSession(null);
    setAuthLoading(true);
    setAuthError(null);
    setAuthUnauthorizedDomain(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const formatted = formatFirebaseAuthError(
        err,
        typeof window !== 'undefined' ? window.location.hostname : ''
      );
      setAuthError(formatted.message);
      setAuthUnauthorizedDomain(formatted.unauthorizedDomain);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLoginStudentCredentials = async (
    identifier: string,
    pin: string
  ): Promise<string | null> => {
    const mergedPoolMap = new Map<string, RegisteredStudent>();
    for (const r of demoRegisteredStudents) mergedPoolMap.set(r.id, r);
    for (const r of adminRegisteredStudents) mergedPoolMap.set(r.id, r);
    const localPool = Array.from(mergedPoolMap.values());

    const localResult = authenticateRegisteredStudent(identifier, pin, localPool);
    let matchedStudent: RegisteredStudent | null = null;
    let cloudCredMatch: { student: RegisteredStudent; credId: string } | null = null;

    if (localResult.ok) {
      matchedStudent = localResult.student;
      const variants = buildStudentCredentialVariants(
        localResult.student.username,
        pin,
        localResult.student.email
      );
      cloudCredMatch = await fetchStudentCredentialByVariants(variants);
    } else if (identifier.trim() && pin.trim()) {
      // Cross-device lookup: SHA-256(identifier:pin) in /student_credentials
      cloudCredMatch = await fetchStudentCredentialByLogin(identifier, pin);
      if (!cloudCredMatch) {
        return localResult.error;
      }
      matchedStudent = cloudCredMatch.student;
    } else {
      return localResult.error;
    }

    let profile: StudentProfile;
    if (cloudCredMatch) {
      const regId = cloudCredMatch.student.id || matchedStudent.id;
      const canonicalUid = `reg_${regId}`;
      profile = {
        uid: canonicalUid,
        nama: matchedStudent.nama || cloudCredMatch.student.nama,
        kelas: matchedStudent.kelas || cloudCredMatch.student.kelas,
        nisn: matchedStudent.nisn || matchedStudent.username,
        agamaMode: matchedStudent.agamaMode,
        agamaLabel: matchedStudent.agamaLabel,
        email: matchedStudent.email || '',
      };
      setActivePinSession({
        uid: canonicalUid,
        credId: cloudCredMatch.credId,
        regId,
      });
    } else {
      profile = toStudentProfileFromRegistered(matchedStudent, demoStudents);
      setActivePinSession(null);
    }

    setDemoStudents((prev) => {
      const exists = prev.some((s) => s.uid === profile.uid);
      if (exists) {
        return prev.map((s) => (s.uid === profile.uid ? profile : s));
      }
      return [...prev, profile];
    });
    setActiveDemoUid(profile.uid);
    setSessionMode('demo_student');
    setActiveTab('jurnal');
    setFeedback(null);
    setAuthError(null);
    setAuthUnauthorizedDomain(null);
    return null;
  };

  const handleExitSession = async () => {
    if (firebaseUser) {
      setAuthLoading(true);
      try {
        await signOutUser();
      } finally {
        setAuthLoading(false);
      }
    }
    setActivePinSession(null);
    setSessionMode('login');
    setFeedback(null);
    setAuthError(null);
    setAuthUnauthorizedDomain(null);
  };

  const handleEnterDemoStudent = (uid: string) => {
    setActivePinSession(null);
    if (uid) setActiveDemoUid(uid);
    setSessionMode('demo_student');
    setActiveTab('jurnal');
    setFeedback(null);
  };

  const handleEnterDemoAdmin = () => {
    setActivePinSession(null);
    setSessionMode('demo_admin');
    setActiveTab('admin');
    setFeedback(null);
  };

  const handlePreviewStudentLink = async () => {
    if (firebaseUser) {
      try {
        await signOutUser();
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', 'siswa');
      window.history.pushState({}, '', url.toString());
    }
    setActivePinSession(null);
    setIsStudentLinkMode(true);
    setSessionMode('login');
    setActiveTab('jurnal');
    setFeedback(null);
    setAuthError(null);
    setAuthUnauthorizedDomain(null);
  };

  const handleSaveProfile = async (updatedProfile: StudentProfile) => {
    if (isCloudMode && firebaseUser) {
      await upsertStudentProfile(updatedProfile);
      setCloudProfile(updatedProfile);
      setNeedsOnboarding(false);
      setFeedback({ type: 'success', text: 'Identitas siswa berhasil disimpan ke cloud.' });
    } else {
      setDemoStudents((prev) =>
        prev.map((s) => (s.uid === updatedProfile.uid ? updatedProfile : s))
      );
      setFeedback({ type: 'success', text: 'Identitas siswa berhasil diperbarui.' });
    }
    if (draftEntry) {
      setDraftEntry({
        ...draftEntry,
        studentNama: updatedProfile.nama,
        studentKelas: updatedProfile.kelas,
        ibadahMode: updatedProfile.agamaMode,
        ibadahNonIslam:
          updatedProfile.agamaMode === 'non_islam'
            ? { ...draftEntry.ibadahNonIslam, agama: updatedProfile.agamaLabel }
            : draftEntry.ibadahNonIslam,
      });
    }
  };

  const hasCloudPinSync = Boolean(
    !isCloudMode && activePinSession && activePinSession.uid === activeStudent.uid
  );

  const handleSaveJournal = async () => {
    if (!draftEntry) return;
    const entryToSave: JournalEntry = {
      ...draftEntry,
      id: buildJournalEntryId(activeStudent.uid, selectedDate),
      studentUid: activeStudent.uid,
      studentNama: activeStudent.nama,
      studentKelas: activeStudent.kelas,
      tanggal: selectedDate,
    };

    const validationError = validateJournalBeforeSave(entryToSave);
    if (validationError) {
      setFeedback({ type: 'error', text: validationError });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      if (isCloudMode && firebaseUser) {
        await saveJournalEntryToFirestore(entryToSave, activeStudent);
        setNeedsOnboarding(false);
        setFeedback({
          type: 'success',
          text: 'Jurnal berhasil disimpan ke database sekolah!',
        });
      } else if (activePinSession && activePinSession.uid === activeStudent.uid) {
        const savedCloudEntry = await savePinJournalEntryToCloud(
          entryToSave,
          activeStudent,
          activePinSession.credId,
          activePinSession.regId
        );
        setDemoEntries((prev) => {
          const idx = prev.findIndex(
            (e) => e.studentUid === savedCloudEntry.studentUid && e.tanggal === savedCloudEntry.tanggal
          );
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = savedCloudEntry;
            return copy;
          }
          return [savedCloudEntry, ...prev];
        });
        setFeedback({
          type: 'success',
          text: 'Jurnal berhasil disimpan ke Firebase & langsung masuk ke Rekap Admin!',
        });
      } else {
        setDemoEntries((prev) => {
          const idx = prev.findIndex(
            (e) => e.id === entryToSave.id || (e.studentUid === entryToSave.studentUid && e.tanggal === entryToSave.tanggal)
          );
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = entryToSave;
            return copy;
          }
          return [entryToSave, ...prev];
        });
        setFeedback({
          type: 'success',
          text: 'Jurnal berhasil disimpan di perangkat ini (mode contoh lokal). Untuk sinkron ke HP Admin, login memakai akun siswa atau Google yang didaftarkan Admin.',
        });
      }
    } catch (err) {
      let detail = '';
      let isPermDenied = false;
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          detail = parsed.error || err.message;
        } catch {
          detail = err.message;
        }
        isPermDenied = /permission_denied|permission-denied|missing or insufficient permissions/i.test(
          detail
        );
      }
      setFeedback({
        type: 'error',
        text: isPermDenied
          ? 'Gagal menyimpan ke Firebase: Izin database (pin_journal_entries) ditolak. Minta Admin memperbarui Rules Realtime Database di Firebase Console (salin dari database.rules.json terbaru lalu klik Publish).'
          : detail
          ? `Gagal menyimpan jurnal ke Firebase: ${detail}`
          : 'Gagal menyimpan jurnal ke server. Pastikan koneksi internet aktif dan coba lagi.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRegisteredStudent = async (
    record: RegisteredStudent,
    credentialIds: string[] = []
  ) => {
    if (isCloudMode && isAdminUser) {
      await upsertRegisteredStudent(record, credentialIds);
      await refreshAdminCloudData();
    }
    setDemoRegisteredStudents((prev) => {
      const idx = prev.findIndex((r) => r.id === record.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = record;
        return copy;
      }
      return [record, ...prev];
    });
    const studentProfile = toStudentProfileFromRegistered(record, demoStudents);
    setDemoStudents((prev) => {
      const idx = prev.findIndex((s) => s.uid === studentProfile.uid);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = studentProfile;
        return copy;
      }
      return [...prev, studentProfile];
    });
  };

  const handleImportRegisteredStudentsBatch = async (
    records: RegisteredStudent[],
    credentialIdsByRecordId: Record<string, string[]> = {}
  ) => {
    if (records.length === 0) return;
    if (isCloudMode && isAdminUser) {
      await upsertRegisteredStudentsBatch(records, credentialIdsByRecordId);
      await refreshAdminCloudData();
    }
    setDemoRegisteredStudents((prev) => {
      const byId = new Map(prev.map((r) => [r.id, r]));
      for (const rec of records) {
        byId.set(rec.id, rec);
      }
      return Array.from(byId.values());
    });
    setDemoStudents((prev) => {
      const next = [...prev];
      for (const rec of records) {
        const profile = toStudentProfileFromRegistered(rec, next);
        const idx = next.findIndex((s) => s.uid === profile.uid);
        if (idx >= 0) {
          next[idx] = profile;
        } else {
          next.push(profile);
        }
      }
      return next;
    });
  };

  const handleDeleteRegisteredStudent = async (id: string) => {
    if (isCloudMode && isAdminUser) {
      await deleteRegisteredStudent(id);
      await refreshAdminCloudData();
    }
    setDemoRegisteredStudents((prev) => prev.filter((r) => r.id !== id));
  };

  const handleDeleteAllRegisteredStudents = async (ids: string[]) => {
    if (ids.length === 0) return;
    if (isCloudMode && isAdminUser) {
      await deleteAllRegisteredStudents(ids);
      await refreshAdminCloudData();
    }
    const idSet = new Set(ids);
    setDemoRegisteredStudents((prev) => prev.filter((r) => !idSet.has(r.id)));
    setDemoStudents((prev) =>
      prev.filter((s) => !s.uid.startsWith('reg_') || !idSet.has(s.uid.slice(4)))
    );
  };

  const handleDeleteJournalEntry = async (entry: JournalEntry) => {
    if (isCloudMode && isAdminUser) {
      await deleteJournalEntryFromCloud(entry.id);
      setAdminEntries((prev) => prev.filter((e) => e.id !== entry.id));
    }
    setDemoEntries((prev) => prev.filter((e) => e.id !== entry.id));
  };

  const handleAddAdmin = async (record: AdminRecord) => {
    await addAdminUser(record);
    await refreshAdminCloudData();
  };

  const handleRemoveAdmin = async (uid: string) => {
    await removeAdminUser(uid);
    await refreshAdminCloudData();
  };

  const handleOpenDateFromHistory = (tanggal: string) => {
    setSelectedDate(tanggal);
    setActiveTab('jurnal');
  };

  const currentEntry = draftEntry ?? createEmptyJournalEntry(activeStudent, selectedDate);

  if (sessionMode === 'hosting_preview' && !isCloudMode && !isStudentLinkMode) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-slate-900 pb-12">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
            <span className="text-sm sm:text-lg font-bold font-display text-slate-900 whitespace-nowrap truncate max-w-[225px] sm:max-w-none">
              Jurnal 7 Kebiasaan · SMPN 1 Kemangkon
            </span>
            <button
              type="button"
              onClick={() => setSessionMode('login')}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kembali ke Login</span>
            </button>
          </div>
        </header>
        <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
          <HostingGuideView />
        </main>
      </div>
    );
  }

  if (sessionMode === 'login' && !isCloudMode) {
    return (
      <LoginPortal
        isStudentLinkMode={isStudentLinkMode}
        authLoading={authLoading}
        authError={authError}
        authUnauthorizedDomain={authUnauthorizedDomain}
        onLoginStudentGoogle={() => handleGoogleLogin('student')}
        onLoginStudentCredentials={handleLoginStudentCredentials}
        onLoginAdminGoogle={() => handleGoogleLogin('admin')}
        demoStudents={demoStudents}
        onEnterDemoStudent={handleEnterDemoStudent}
        onEnterDemoAdmin={handleEnterDemoAdmin}
        onOpenHostingGuide={() => setSessionMode('hosting_preview')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 pb-24 md:pb-12">
      <TopNav
        activeTab={activeTab}
        visibleTabs={visibleTabs}
        onSelectTab={setActiveTab}
        userEmail={firebaseUser?.email ?? null}
        authLoading={authLoading}
        onExitSession={handleExitSession}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {authError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-900 text-xs sm:text-sm rounded-xl px-4 py-3 flex items-center justify-between gap-3"
          >
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="text-xs font-semibold underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {activeTab === 'jurnal' && (
          <>
            <StudentIdentityBar
              student={activeStudent}
              isDemoMode={!isCloudMode}
              hasCloudPinSync={hasCloudPinSync}
              isStudentLinkMode={isStudentLinkMode}
              needsOnboarding={needsOnboarding}
              demoStudents={demoStudents}
              onSwitchDemoStudent={(uid) => {
                setActivePinSession(null);
                setActiveDemoUid(uid);
              }}
              onSaveProfile={handleSaveProfile}
            />
            <JournalForm
              entry={currentEntry}
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
              onChangeEntry={setDraftEntry}
              onSave={handleSaveJournal}
              saving={saving}
              feedback={feedback}
            />
          </>
        )}

        {activeTab === 'riwayat' && (
          <StudentHistoryView
            student={activeStudent}
            entries={activeStudentEntries}
            onOpenDate={handleOpenDateFromHistory}
          />
        )}

        {activeTab === 'admin' && !isStudentLinkMode && (
          <AdminRecapView
            students={isCloudMode ? adminStudents : demoStudents}
            entries={isCloudMode ? adminEntries : demoEntries}
            registeredStudents={isCloudMode ? adminRegisteredStudents : demoRegisteredStudents}
            isCloudMode={isCloudMode}
            isAdminUser={activeRole === 'admin'}
            userEmail={firebaseUser?.email ?? null}
            userUid={firebaseUser?.uid ?? null}
            loading={adminLoading}
            adminSyncError={adminSyncError}
            onRefreshCloud={refreshAdminCloudData}
            demoStudents={demoStudents}
            demoEntries={demoEntries}
            adminRecords={adminRecords}
            onAddAdmin={handleAddAdmin}
            onRemoveAdmin={handleRemoveAdmin}
            onSaveRegisteredStudent={handleSaveRegisteredStudent}
            onImportRegisteredStudentsBatch={handleImportRegisteredStudentsBatch}
            onDeleteRegisteredStudent={handleDeleteRegisteredStudent}
            onDeleteAllRegisteredStudents={handleDeleteAllRegisteredStudents}
            onDeleteJournalEntry={handleDeleteJournalEntry}
            onPreviewStudentLink={handlePreviewStudentLink}
          />
        )}

        {activeTab === 'hosting' && !isStudentLinkMode && <HostingGuideView />}
      </main>

      <footer className="no-print max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-slate-200 mt-10">
        <span>Jurnal 7 Kebiasaan Anak Indonesia Hebat SMP NEGERI 1 KEMANGKON</span>
        <span>
          {activeRole === 'admin' ? 'Mode Admin Sekolah' : `Akun Siswa · ${activeStudent.nama}`}
        </span>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
