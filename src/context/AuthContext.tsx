import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import {
  auth,
  db,
  emailToInviteId,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  listProdiCollection,
  OperationType,
  testConnection,
} from '../firebase';
import {
  type AcademicCalendarItem,
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEGREE_LEVEL,
  INSTITUTION_NAME,
  PRODI_ID,
  PROGRAM_NAME,
  type StudyProgramProfile,
  type SystemSettings,
  type UserAccount,
  type UserRole,
} from '../types/prodi';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  profile: StudyProgramProfile | null;
  settings: SystemSettings | null;
  activeAcademicYear: string;
  activeReportingPeriod: string;
  periodSource: 'kalender' | 'manual';
  isActiveStaff: boolean;
  isSuperAdmin: boolean;
  isAdminOrLeader: boolean;
  canEdit: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshCoreData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  authReady: false,
  firebaseUser: null,
  userAccount: null,
  profile: null,
  settings: null,
  activeAcademicYear: '2025/2026',
  activeReportingPeriod: 'Semester Genap',
  periodSource: 'manual',
  isActiveStaff: false,
  isSuperAdmin: false,
  isAdminOrLeader: false,
  canEdit: false,
  authError: null,
  signInWithGoogle: async () => {},
  signOut: async () => {},
  refreshCoreData: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

function getGoogleAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  const currentHost =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'domain ini';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${currentHost}" belum diizinkan pada Firebase Authentication. Hubungi administrator untuk menambahkan domain tersebut ke menu Authorized Domains di Firebase Console.`;
    case 'auth/popup-closed-by-user':
      return 'Jendela masuk Google ditutup sebelum proses autentikasi selesai. Silakan coba lagi.';
    case 'auth/cancelled-popup-request':
      return 'Permintaan masuk sebelumnya dibatalkan karena ada jendela autentikasi lain yang masih terbuka. Silakan coba kembali.';
    case 'auth/popup-blocked':
      return 'Pop-up login Google diblokir oleh browser Anda. Mohon izinkan pop-up untuk situs ini atau coba kembali.';
    case 'auth/operation-not-allowed':
      return 'Metode masuk dengan Google belum diaktifkan di Firebase Authentication. Hubungi administrator sistem.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah saat menghubungi layanan Google. Periksa jaringan Anda lalu coba lagi.';
    case 'auth/user-disabled':
      return 'Akun Google ini dinonaktifkan pada layanan autentikasi. Hubungi administrator sistem.';
    case 'auth/account-exists-with-different-credential':
      return 'Email ini sudah terdaftar menggunakan metode masuk lain.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan masuk dalam waktu singkat. Silakan tunggu beberapa menit lalu coba kembali.';
    case 'auth/web-storage-unsupported':
      return 'Browser Anda menonaktifkan penyimpanan web atau cookie yang dibutuhkan untuk proses masuk Google.';
    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found':
      return 'Konfigurasi Firebase Web App untuk project epicore-7de00 belum lengkap atau belum valid. Periksa environment variables VITE_FIREBASE_* di Vercel atau file firebase-applet-config.json.';
    default:
      return 'Proses masuk dengan akun Google gagal diproses. Silakan coba beberapa saat lagi.';
  }
}

function formatSemesterLabel(rawSemester: string): string {
  const trimmed = rawSemester.trim();
  if (!trimmed) return 'Semester Genap';
  return trimmed.toLowerCase().startsWith('semester') ? trimmed : `Semester ${trimmed}`;
}

function resolveActivePeriod(
  calendars: AcademicCalendarItem[],
  profile: StudyProgramProfile | null,
  settings: SystemSettings | null
): { academicYear: string; reportingPeriod: string; periodSource: 'kalender' | 'manual' } {
  const todayIso = new Date().toLocaleDateString('en-CA');
  const todayMs = new Date(`${todayIso}T00:00:00`).getTime();

  // 1. Exact date range match: startDate <= today <= endDate
  const activeRanges = calendars.filter(
    (c) => c.startDate && c.endDate && c.startDate <= todayIso && todayIso <= c.endDate
  );
  if (activeRanges.length > 0) {
    const sorted = [...activeRanges].sort((a, b) => {
      const spanA = new Date(a.endDate).getTime() - new Date(a.startDate).getTime();
      const spanB = new Date(b.endDate).getTime() - new Date(b.startDate).getTime();
      if (b.startDate !== a.startDate) return b.startDate.localeCompare(a.startDate);
      return spanA - spanB;
    });
    const best = sorted[0];
    return {
      academicYear: best.academicYear,
      reportingPeriod: formatSemesterLabel(best.semester),
      periodSource: 'kalender',
    };
  }

  // 2. Most recent started calendar entry within the last 180 days (milestone-based calendars)
  const recentStarted = calendars
    .filter((c) => {
      if (!c.startDate || c.startDate > todayIso) return false;
      const startMs = new Date(`${c.startDate}T00:00:00`).getTime();
      const diffDays = (todayMs - startMs) / (1000 * 60 * 60 * 24);
      return diffDays >= 0 && diffDays <= 180;
    })
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  if (recentStarted.length > 0) {
    const latest = recentStarted[0];
    return {
      academicYear: latest.academicYear,
      reportingPeriod: formatSemesterLabel(latest.semester),
      periodSource: 'kalender',
    };
  }

  // 3. Fallback to manual Profile / Settings
  return {
    academicYear: profile?.activeAcademicYear || settings?.activeAcademicYear || '2025/2026',
    reportingPeriod: profile?.reportingPeriod || settings?.reportingPeriod || 'Semester Genap',
    periodSource: 'manual',
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<StudyProgramProfile | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [calendars, setCalendars] = useState<AcademicCalendarItem[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  const ensureInitialCoreDocs = useCallback(async (uid: string, canBootstrap: boolean) => {
    const profileRef = doc(db, 'studyProgramProfile', PRODI_ID);
    const settingsRef = doc(db, 'systemSettings', 'main');

    try {
      const profileSnap = await getDoc(profileRef);
      if (profileSnap.exists()) {
        setProfile(profileSnap.data() as StudyProgramProfile);
      } else if (canBootstrap) {
        const defaultProfile = {
          id: PRODI_ID,
          prodiId: PRODI_ID,
          institutionName: INSTITUTION_NAME,
          programName: PROGRAM_NAME,
          degreeLevel: DEGREE_LEVEL,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: uid,
          updatedBy: uid,
        };
        await setDoc(profileRef, defaultProfile);
        const createdSnap = await getDoc(profileRef);
        if (createdSnap.exists()) setProfile(createdSnap.data() as StudyProgramProfile);
      }

      const settingsSnap = await getDoc(settingsRef);
      if (settingsSnap.exists()) {
        setSettings(settingsSnap.data() as SystemSettings);
      } else if (canBootstrap) {
        const defaultSettings = {
          id: 'main',
          prodiId: PRODI_ID,
          logoSize: 'medium',
          activeAcademicYear: '2025/2026',
          reportingPeriod: 'Semester Genap',
          welcomeNote:
            'Sistem Informasi Manajemen Terintegrasi Program Studi D3 Pengawasan Epidemiologi Poltekkes Kemenkes Palembang.',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: uid,
          updatedBy: uid,
        };
        await setDoc(settingsRef, defaultSettings);
        const createdSettingsSnap = await getDoc(settingsRef);
        if (createdSettingsSnap.exists()) setSettings(createdSettingsSnap.data() as SystemSettings);
      }

      try {
        const calList = await listProdiCollection<AcademicCalendarItem>('academicCalendars');
        setCalendars(calList);
      } catch {
        setCalendars([]);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'studyProgramProfile');
    }
  }, []);

  const loadUserAndCore = useCallback(
    async (user: User) => {
      setAuthError(null);
      const isBootstrapAdmin =
        user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

      const userRef = doc(db, 'users', user.uid);
      const dirRef = doc(db, 'userDirectory', user.uid);

      try {
        let pendingInviteId: string | null = null;
        let pendingInviteRole: UserRole | null = null;
        if (!isBootstrapAdmin && user.emailVerified && user.email) {
          try {
            const candidateId = await emailToInviteId(user.email);
            const inviteSnap = await getDoc(doc(db, 'userInvitations', candidateId));
            if (inviteSnap.exists() && inviteSnap.data().status === 'pending') {
              pendingInviteId = candidateId;
              pendingInviteRole = inviteSnap.data().role as UserRole;
            }
          } catch {
            // Non-blocking: fall back to standard pending flow if no invite exists
          }
        }

        const userSnap = await getDoc(userRef);
        let account: UserAccount | null = null;

        if (!userSnap.exists()) {
          const initialRole: UserRole = isBootstrapAdmin
            ? 'Super Admin'
            : pendingInviteRole || 'Dosen/Tim';
          const initialStatus = isBootstrapAdmin || pendingInviteId ? 'active' : 'pending';
          const displayName = (user.displayName || user.email || 'Pengguna').slice(0, 120);
          const payload = {
            uid: user.uid,
            prodiId: PRODI_ID,
            email: (user.email || '').slice(0, 160),
            displayName,
            role: initialRole,
            status: initialStatus,
            assignedModules: [],
            ...(pendingInviteId ? { inviteId: pendingInviteId } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
            updatedBy: user.uid,
          };
          const dirPayload = {
            uid: user.uid,
            prodiId: PRODI_ID,
            displayName,
            role: initialRole,
            status: initialStatus,
            assignedModules: [],
            ...(pendingInviteId ? { inviteId: pendingInviteId } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
            updatedBy: user.uid,
          };

          if (pendingInviteId) {
            const batch = writeBatch(db);
            batch.set(userRef, payload);
            batch.set(dirRef, dirPayload);
            batch.update(doc(db, 'userInvitations', pendingInviteId), {
              status: 'claimed',
              claimedUid: user.uid,
              updatedAt: serverTimestamp(),
              updatedBy: user.uid,
            });
            await batch.commit();
          } else {
            await setDoc(userRef, payload);
            await setDoc(dirRef, dirPayload);
          }

          const refreshed = await getDoc(userRef);
          account = refreshed.exists() ? (refreshed.data() as UserAccount) : null;
        } else {
          account = userSnap.data() as UserAccount;
          if (!isBootstrapAdmin && account.status === 'pending' && pendingInviteId && pendingInviteRole) {
            const batch = writeBatch(db);
            batch.update(userRef, {
              role: pendingInviteRole,
              status: 'active',
              inviteId: pendingInviteId,
              updatedAt: serverTimestamp(),
              updatedBy: user.uid,
            });
            batch.update(dirRef, {
              role: pendingInviteRole,
              status: 'active',
              inviteId: pendingInviteId,
              updatedAt: serverTimestamp(),
              updatedBy: user.uid,
            });
            batch.update(doc(db, 'userInvitations', pendingInviteId), {
              status: 'claimed',
              claimedUid: user.uid,
              updatedAt: serverTimestamp(),
              updatedBy: user.uid,
            });
            await batch.commit();
            const refreshed = await getDoc(userRef);
            if (refreshed.exists()) account = refreshed.data() as UserAccount;
          }
        }

        setUserAccount(account);

        const active =
          isBootstrapAdmin || (account?.status === 'active' && Boolean(user.emailVerified));
        if (active) {
          const canBootstrap =
            isBootstrapAdmin ||
            ['Super Admin', 'Admin Program Studi', 'Kaprodi', 'Sekretaris Prodi'].includes(
              account?.role || ''
            );
          await ensureInitialCoreDocs(user.uid, canBootstrap);
        }
      } catch (error) {
        setAuthError(
          error instanceof Error ? error.message : 'Gagal memuat profil pengguna dari database.'
        );
      }
    },
    [ensureInitialCoreDocs]
  );

  useEffect(() => {
    if (!auth || !isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }

    void testConnection();
    void getRedirectResult(auth).catch((error) => {
      setAuthError(getGoogleAuthErrorMessage(error));
    });

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await loadUserAndCore(user);
      } else {
        setUserAccount(null);
        setProfile(null);
        setSettings(null);
        setCalendars([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserAndCore]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    if (!auth || !isFirebaseConfigured) {
      setAuthError(
        'Konfigurasi Firebase Web App untuk project epicore-7de00 belum diisi. Lengkapi variabel VITE_FIREBASE_* di Vercel atau isi firebase-applet-config.json.'
      );
      return;
    }

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';

      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectError) {
          setAuthError(getGoogleAuthErrorMessage(redirectError));
          return;
        }
      }

      setAuthError(getGoogleAuthErrorMessage(error));
    }
  };

  const signOut = async () => {
    if (!auth) return;
    await fbSignOut(auth);
  };

  const refreshCoreData = async () => {
    if (firebaseUser) {
      await loadUserAndCore(firebaseUser);
    }
  };

  const isBootstrapped =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  const isActiveStaff =
    Boolean(firebaseUser?.emailVerified) &&
    (isBootstrapped || userAccount?.status === 'active');

  const effectiveRole: UserRole = isBootstrapped
    ? 'Super Admin'
    : userAccount?.role || 'Dosen/Tim';

  const isSuperAdmin = isActiveStaff && effectiveRole === 'Super Admin';
  const isAdminOrLeader =
    isActiveStaff &&
    ['Super Admin', 'Admin Program Studi', 'Kaprodi', 'Sekretaris Prodi'].includes(effectiveRole);
  const canEdit = isActiveStaff && effectiveRole !== 'Reviewer/Pimpinan';

  const resolvedPeriod = resolveActivePeriod(calendars, profile, settings);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userAccount,
        profile,
        settings,
        activeAcademicYear: resolvedPeriod.academicYear,
        activeReportingPeriod: resolvedPeriod.reportingPeriod,
        periodSource: resolvedPeriod.periodSource,
        isActiveStaff,
        isSuperAdmin,
        isAdminOrLeader,
        canEdit,
        authError,
        signInWithGoogle,
        signOut,
        refreshCoreData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
