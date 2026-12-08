import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { compressImageToDataUrl } from '../lib/firebase';
import { CAMPUS_IMAGES, DEPARTMENTS, YEARS } from '../types/campus';

type AuthMode = 'login' | 'register' | 'reset';

export const AuthScreen: React.FC = () => {
  const {
    firebaseUser,
    needsOnboarding,
    campusSettings,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    completeGoogleOnboarding,
    resendVerificationEmail,
    refreshVerificationStatus,
    sendResetPassword,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [year, setYear] = useState<string>(YEARS[1]);
  const [section, setSection] = useState('A');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressImageToDataUrl(file, 360, 80000);
      setAvatarUrl(compressed);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process profile picture.');
    }
  };

  const formatAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). You can use "Continue with Google" right away!';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'Incorrect email or password. Please try again or reset your password.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Please choose a stronger password (at least 6 characters).';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Sign-in popup was closed before completing.';
    }
    return msg;
  };

  // Screen 1: Signed in via Email/Password, waiting for Email Verification
  if (firebaseUser && !firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center mb-5">
            <Mail className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Verify your campus email</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            We sent a verification link to <strong className="text-slate-900">{firebaseUser.email}</strong>. Click the link in your inbox, then refresh below to enter SRMAPEXA.
          </p>

          {errorMsg && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-700">
              {infoMsg}
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg('');
                setInfoMsg('');
                try {
                  const verified = await refreshVerificationStatus();
                  if (!verified) {
                    setInfoMsg('Still waiting for verification. Check your spam folder if needed.');
                  }
                } catch (err) {
                  setErrorMsg(formatAuthError(err));
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 transition-colors disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
              I&apos;ve Verified — Continue
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg('');
                try {
                  await resendVerificationEmail();
                  setInfoMsg('Verification email resent successfully.');
                } catch (err) {
                  setErrorMsg(formatAuthError(err));
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full text-xs font-medium text-slate-500 hover:text-slate-800 py-2"
            >
              Sign out and use a different account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Screen 2: Verified Firebase User (e.g. Google Sign-In) completing SRM Campus Profile Onboarding
  if (firebaseUser && firebaseUser.emailVerified && needsOnboarding) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="text-xs font-semibold text-violet-600">Step 2 of 2</span>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">Set up your student card</h1>
            </div>
            <button
              type="button"
              onClick={logout}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Sign out
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErrorMsg('');
              try {
                await completeGoogleOnboarding({
                  fullName: fullName || firebaseUser.displayName || 'SRM Student',
                  department,
                  year,
                  section,
                  avatarUrl,
                });
              } catch (err) {
                setErrorMsg(formatAuthError(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-violet-50 border border-violet-100 overflow-hidden flex items-center justify-center shrink-0">
                {avatarUrl || firebaseUser.photoURL ? (
                  <img
                    src={avatarUrl || firebaseUser.photoURL || ''}
                    alt="Profile preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-6 h-6 text-violet-400" />
                )}
              </div>
              <div>
                <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Upload Photo (Optional)</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                </label>
                <p className="text-xs text-slate-500 mt-1">Shown on your campus profile &amp; posts.</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Year</label>
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Section</label>
                <input
                  type="text"
                  required
                  maxLength={12}
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g. B2"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 transition-colors disabled:opacity-50"
            >
              <UserCheck className="w-4 h-4" />
              Enter SRMAPEXA Campus
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Screen 3: Primary Login / Registration / Password Reset Experience
  return (
    <div className="min-h-screen bg-white grid lg:grid-cols-12">
      {/* Left Brand & Campus Showcase Column */}
      <div className="lg:col-span-6 bg-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-slate-200/80 p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center font-display font-extrabold text-lg">
              A
            </div>
            <span className="font-display font-extrabold text-xl tracking-tight text-slate-900">
              SRMAPEXA
            </span>
          </div>

          <h1 className="mt-10 text-3xl lg:text-5xl font-extrabold tracking-tight text-slate-900 text-balance leading-[1.12]">
            Your Campus. Your People. Your World.
          </h1>
          <p className="mt-4 text-base text-slate-600 max-w-lg leading-relaxed">
            A calm, joyful home for SRM students to connect with classmates, swap verified notes and PPTs, track attendance, and never miss a campus fest.
          </p>

          <div className="mt-8 rounded-3xl overflow-hidden border border-slate-200/80 bg-white shadow-sm">
            <img
              src={CAMPUS_IMAGES.heroBanner}
              alt="SRM Campus Courtyard"
              referrerPolicy="no-referrer"
              className="w-full h-56 lg:h-64 object-cover"
            />
          </div>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-4 pt-6 border-t border-slate-200/80">
          <div className="rounded-2xl bg-blue-50/70 p-3.5">
            <Users className="w-5 h-5 text-blue-600 mb-1.5" />
            <p className="text-xs font-semibold text-slate-900">Campus Circles</p>
            <p className="text-[11px] text-slate-600 mt-0.5">Find peers by branch &amp; skills</p>
          </div>
          <div className="rounded-2xl bg-emerald-50/70 p-3.5">
            <BookOpen className="w-5 h-5 text-emerald-600 mb-1.5" />
            <p className="text-xs font-semibold text-slate-900">Academic Hub</p>
            <p className="text-[11px] text-slate-600 mt-0.5">Notes, PPTs &amp; AI study help</p>
          </div>
          <div className="rounded-2xl bg-orange-50/70 p-3.5">
            <Calendar className="w-5 h-5 text-orange-600 mb-1.5" />
            <p className="text-xs font-semibold text-slate-900">Attendance &amp; Events</p>
            <p className="text-[11px] text-slate-600 mt-0.5">Manual tracker &amp; fests</p>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'reset' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Reset Password
            </button>
          </div>

          <h2 className="text-2xl font-bold text-slate-900">
            {mode === 'login' && 'Welcome back to campus'}
            {mode === 'register' && 'Join your SRM peers'}
            {mode === 'reset' && 'Reset your password'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {campusSettings.enforceEmailDomain && campusSettings.permittedEmailDomain
              ? `Restricted to @${campusSettings.permittedEmailDomain} emails`
              : 'Use your college email or Google account to continue.'}
          </p>

          {errorMsg && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 leading-relaxed">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{infoMsg}</span>
            </div>
          )}

          {mode !== 'reset' && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg('');
                try {
                  await loginWithGoogle();
                } catch (err) {
                  setErrorMsg(formatAuthError(err));
                } finally {
                  setBusy(false);
                }
              }}
              className="mt-5 w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Continue with Google
            </button>
          )}

          {mode !== 'reset' && (
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-3 text-slate-400">or with college email</span>
              </div>
            </div>
          )}

          {mode === 'login' && (
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setErrorMsg('');
                try {
                  await loginWithEmail(email, password);
                } catch (err) {
                  setErrorMsg(formatAuthError(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">College Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@srmist.edu.in"
                    className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 transition-colors disabled:opacity-50"
              >
                <span>Sign In to SRMAPEXA</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form
              className="space-y-3.5"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setErrorMsg('');
                try {
                  await registerWithEmail({
                    fullName,
                    email,
                    password,
                    department,
                    year,
                    section,
                    avatarUrl,
                  });
                } catch (err) {
                  setErrorMsg(formatAuthError(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-violet-50 border border-violet-100 overflow-hidden flex items-center justify-center shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-5 h-5 text-violet-400" />
                  )}
                </div>
                <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <span>Add Profile Photo (Optional)</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Diya Krishnan"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">College Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="diya@srmist.edu.in"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Year</label>
                  <select
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
                  <input
                    type="text"
                    required
                    maxLength={12}
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="A1"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 transition-colors disabled:opacity-50"
              >
                <span>Create Student Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form
              className="mt-5 space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setErrorMsg('');
                setInfoMsg('');
                try {
                  await sendResetPassword(email);
                  setInfoMsg('Password reset link sent to your email.');
                } catch (err) {
                  setErrorMsg(formatAuthError(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Account Email</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@srmist.edu.in"
                    className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 transition-colors disabled:opacity-50"
              >
                Send Password Reset Link
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Privacy-first campus network. Live classrooms are never shared unless you opt in.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
