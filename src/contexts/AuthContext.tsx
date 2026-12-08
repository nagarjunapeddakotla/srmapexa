import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AvailabilityStatus,
  CampusSettings,
  FIELD_LIMITS,
  NotificationPreferences,
  UserPrivateInfo,
  UserProfile,
  UserPrivacySettings,
} from '../types/campus';

interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  department: string;
  year: string;
  section: string;
  avatarUrl?: string;
}

interface OnboardingPayload {
  fullName: string;
  department: string;
  year: string;
  section: string;
  avatarUrl?: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  campusSettings: CampusSettings;
  authReady: boolean;
  profileLoading: boolean;
  isAdmin: boolean;
  needsOnboarding: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (payload: RegisterPayload) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  completeGoogleOnboarding: (payload: OnboardingPayload) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  sendResetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateMyProfile: (updates: Partial<UserProfile>) => Promise<void>;
  updateNotificationPrefs: (prefs: NotificationPreferences) => Promise<void>;
  toggleSavedResource: (resourceId: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshCampusSettings: () => Promise<void>;
}

const DEFAULT_PRIVACY: UserPrivacySettings = {
  showDepartment: true,
  showBirthday: true,
  showAvailability: true,
  shareClassroom: false, // Never expose live classroom by default
  profileVisibility: 'campus',
};

const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  friendRequests: true,
  events: true,
  birthdays: true,
  academics: true,
  commentsLikes: true,
  timetable: true,
};

const DEFAULT_CAMPUS_SETTINGS: CampusSettings = {
  campusName: 'SRM Campus',
  permittedEmailDomain: '',
  enforceEmailDomain: false,
  updatedAt: null,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [campusSettings, setCampusSettings] = useState<CampusSettings>(DEFAULT_CAMPUS_SETTINGS);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const loadCampusSettings = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'settings', 'campus'));
      if (snap.exists()) {
        setCampusSettings(snap.data() as CampusSettings);
      }
    } catch {
      // Non-fatal before initialization or if not yet seeded
    }
  }, []);

  const validatePermittedDomain = useCallback(
    async (email: string) => {
      let currentSettings = campusSettings;
      try {
        const snap = await getDoc(doc(db, 'settings', 'campus'));
        if (snap.exists()) {
          currentSettings = snap.data() as CampusSettings;
          setCampusSettings(currentSettings);
        }
      } catch {
        // Proceed with cached settings
      }

      const domain = currentSettings.permittedEmailDomain?.trim().toLowerCase();
      if (currentSettings.enforceEmailDomain && domain) {
        const normalizedEmail = email.trim().toLowerCase();
        const atIdx = normalizedEmail.lastIndexOf('@');
        const emailDomain = atIdx >= 0 ? normalizedEmail.slice(atIdx + 1) : '';
        if (emailDomain !== domain && normalizedEmail !== BOOTSTRAPPED_ADMIN_EMAIL) {
          throw new Error(
            `Registration is currently restricted to @${domain} email addresses.`,
          );
        }
      }
    },
    [campusSettings],
  );

  const loadUserRecords = useCallback(async (user: User) => {
    setProfileLoading(true);
    try {
      const [profileSnap, privateSnap, adminSnap] = await Promise.all([
        user.emailVerified
          ? getDoc(doc(db, 'users', user.uid))
          : Promise.resolve(null),
        getDoc(doc(db, 'users', user.uid, 'private', 'info')),
        user.emailVerified
          ? getDoc(doc(db, 'admins', user.uid)).catch(() => null)
          : Promise.resolve(null),
      ]);

      const isBootstrappedAdmin =
        user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
      setIsAdmin(Boolean(isBootstrappedAdmin || adminSnap?.exists()));

      if (privateSnap.exists()) {
        setPrivateInfo(privateSnap.data() as UserPrivateInfo);
      } else {
        setPrivateInfo(null);
      }

      if (profileSnap && profileSnap.exists()) {
        setProfile(profileSnap.data() as UserProfile);
        setNeedsOnboarding(false);
      } else if (user.emailVerified) {
        setProfile(null);
        setNeedsOnboarding(true);
      } else {
        setProfile(null);
        setNeedsOnboarding(false);
      }
    } catch (error) {
      console.error('Error loading user records:', error);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampusSettings();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await loadUserRecords(user);
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setIsAdmin(false);
        setNeedsOnboarding(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadCampusSettings, loadUserRecords]);

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (payload: RegisterPayload) => {
    await validatePermittedDomain(payload.email);
    const cred = await createUserWithEmailAndPassword(
      auth,
      payload.email.trim(),
      payload.password,
    );
    await updateProfile(cred.user, {
      displayName: payload.fullName.trim().slice(0, FIELD_LIMITS.fullNameMax),
    });

    // Save private PII record immediately (allowed before email verification for owner)
    const privatePath = `users/${cred.user.uid}/private/info`;
    try {
      await setDoc(doc(db, 'users', cred.user.uid, 'private', 'info'), {
        uid: cred.user.uid,
        email: payload.email.trim().slice(0, 120),
        notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
        savedResourceIds: [],
        registeredEventIds: [],
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }

    // Store pending onboarding details locally until email verification completes
    localStorage.setItem(
      `srmapexa_pending_profile_${cred.user.uid}`,
      JSON.stringify({
        fullName: payload.fullName.trim().slice(0, FIELD_LIMITS.fullNameMax),
        department: payload.department.trim().slice(0, FIELD_LIMITS.departmentMax),
        year: payload.year.trim().slice(0, 20),
        section: payload.section.trim().slice(0, FIELD_LIMITS.sectionMax),
        avatarUrl: payload.avatarUrl || '',
      }),
    );

    await sendEmailVerification(cred.user);
  };

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    if (cred.user.email) {
      try {
        await validatePermittedDomain(cred.user.email);
      } catch (err) {
        await signOut(auth);
        throw err;
      }
    }
  };

  const completeGoogleOnboarding = async (payload: OnboardingPayload) => {
    const user = auth.currentUser;
    if (!user) throw new Error('You must be signed in.');
    if (!user.emailVerified) throw new Error('Please verify your email address first.');

    const cleanName = payload.fullName.trim().slice(0, FIELD_LIMITS.fullNameMax);
    const cleanDept = payload.department.trim().slice(0, FIELD_LIMITS.departmentMax);
    const cleanYear = payload.year.trim().slice(0, 20);
    const cleanSection = payload.section.trim().slice(0, FIELD_LIMITS.sectionMax);

    const profileData = {
      uid: user.uid,
      fullName: cleanName,
      department: cleanDept,
      year: cleanYear,
      section: cleanSection,
      avatarUrl: payload.avatarUrl || user.photoURL || '',
      bio: '',
      interests: [],
      skills: [],
      helpSubjects: [],
      birthday: '',
      availabilityStatus: 'available' as AvailabilityStatus,
      currentClassroom: '',
      privacy: DEFAULT_PRIVACY,
      blockedUids: [],
      isBanned: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', user.uid), profileData);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
    }

    const privateSnap = await getDoc(doc(db, 'users', user.uid, 'private', 'info'));
    if (!privateSnap.exists()) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
          uid: user.uid,
          email: (user.email || '').slice(0, 120),
          notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
          savedResourceIds: [],
          registeredEventIds: [],
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}/private/info`);
      }
    }

    localStorage.removeItem(`srmapexa_pending_profile_${user.uid}`);
    await loadUserRecords(user);
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) throw new Error('No signed-in user.');
    await sendEmailVerification(auth.currentUser);
  };

  const refreshVerificationStatus = async (): Promise<boolean> => {
    const user = auth.currentUser;
    if (!user) return false;
    await reload(user);
    const refreshed = auth.currentUser;
    if (refreshed?.emailVerified) {
      setFirebaseUser({ ...refreshed });
      const pendingRaw = localStorage.getItem(`srmapexa_pending_profile_${refreshed.uid}`);
      if (pendingRaw) {
        try {
          const pending = JSON.parse(pendingRaw) as OnboardingPayload;
          await completeGoogleOnboarding(pending);
          return true;
        } catch {
          // Fall through to normal onboarding
        }
      }
      await loadUserRecords(refreshed);
      return true;
    }
    return false;
  };

  const sendResetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updateMyProfile = async (updates: Partial<UserProfile>) => {
    const user = auth.currentUser;
    if (!user || !profile) return;
    const nextPrivacy = updates.privacy ?? profile.privacy;
    const sanitizedUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.fullName !== undefined) {
      sanitizedUpdates.fullName = updates.fullName.trim().slice(0, FIELD_LIMITS.fullNameMax);
    }
    if (updates.department !== undefined) {
      sanitizedUpdates.department = updates.department.trim().slice(0, FIELD_LIMITS.departmentMax);
    }
    if (updates.year !== undefined) {
      sanitizedUpdates.year = updates.year.trim().slice(0, 20);
    }
    if (updates.section !== undefined) {
      sanitizedUpdates.section = updates.section.trim().slice(0, FIELD_LIMITS.sectionMax);
    }
    if (updates.avatarUrl !== undefined) {
      sanitizedUpdates.avatarUrl = updates.avatarUrl.slice(0, 150000);
    }
    if (updates.bio !== undefined) {
      sanitizedUpdates.bio = updates.bio.trim().slice(0, FIELD_LIMITS.bioMax);
    }
    if (updates.interests !== undefined) {
      sanitizedUpdates.interests = updates.interests.slice(0, FIELD_LIMITS.maxTagArray);
    }
    if (updates.skills !== undefined) {
      sanitizedUpdates.skills = updates.skills.slice(0, FIELD_LIMITS.maxTagArray);
    }
    if (updates.helpSubjects !== undefined) {
      sanitizedUpdates.helpSubjects = updates.helpSubjects.slice(0, FIELD_LIMITS.maxTagArray);
    }
    if (updates.birthday !== undefined) {
      sanitizedUpdates.birthday = updates.birthday.trim().slice(0, 10);
    }
    if (updates.availabilityStatus !== undefined) {
      sanitizedUpdates.availabilityStatus = updates.availabilityStatus;
    }
    if (updates.privacy !== undefined) {
      sanitizedUpdates.privacy = updates.privacy;
    }
    if (updates.blockedUids !== undefined) {
      sanitizedUpdates.blockedUids = updates.blockedUids.slice(0, 50);
    }
    // Enforce classroom privacy rule
    if (!nextPrivacy.shareClassroom) {
      sanitizedUpdates.currentClassroom = '';
    } else if (updates.currentClassroom !== undefined) {
      sanitizedUpdates.currentClassroom = updates.currentClassroom
        .trim()
        .slice(0, FIELD_LIMITS.classroomMax);
    }

    try {
      await updateDoc(doc(db, 'users', user.uid), sanitizedUpdates);
      await loadUserRecords(user);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const updateNotificationPrefs = async (prefs: NotificationPreferences) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        notificationPrefs: prefs,
        updatedAt: serverTimestamp(),
      });
      await loadUserRecords(user);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}/private/info`);
    }
  };

  const toggleSavedResource = async (resourceId: string) => {
    const user = auth.currentUser;
    if (!user || !privateInfo) return;
    const exists = privateInfo.savedResourceIds.includes(resourceId);
    const updated = exists
      ? privateInfo.savedResourceIds.filter((id) => id !== resourceId)
      : [resourceId, ...privateInfo.savedResourceIds].slice(0, 100);
    try {
      await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        savedResourceIds: updated,
        updatedAt: serverTimestamp(),
      });
      setPrivateInfo({ ...privateInfo, savedResourceIds: updated });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}/private/info`);
    }
  };

  const refreshProfile = async () => {
    if (auth.currentUser) {
      await loadUserRecords(auth.currentUser);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        privateInfo,
        campusSettings,
        authReady,
        profileLoading,
        isAdmin,
        needsOnboarding,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        completeGoogleOnboarding,
        resendVerificationEmail,
        refreshVerificationStatus,
        sendResetPassword,
        logout,
        updateMyProfile,
        updateNotificationPrefs,
        toggleSavedResource,
        refreshProfile,
        refreshCampusSettings: loadCampusSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
