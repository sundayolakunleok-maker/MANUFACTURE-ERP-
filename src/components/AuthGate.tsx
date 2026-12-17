import { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  Factory,
  KeyRound,
  Layers,
  LogOut,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { NIGER_SANITARY_DEFAULT_PROFILE, NIGER_SANITARY_LOGO_PATH } from '../lib/companyDefaults';
import { ACTIVE_FIREBASE_PROJECT_ID } from '../lib/firebase';
import {
  DEFAULT_DEPARTMENT_BY_ROLE,
  isInternalPlantEmail,
  PLANT_DEPARTMENTS,
  resolveLoginEmail,
} from '../lib/permissions';
import type { User } from 'firebase/auth';
import type { AccessRequest } from '../types/erp';

interface AuthGateProps {
  user: User | null;
  authLoading: boolean;
  accessRequest: AccessRequest | null;
  isSuspended: boolean;
  onGoogleSignIn: () => Promise<void>;
  onPasswordSignIn: (usernameOrEmail: string, password: string) => Promise<void>;
  onPasswordReset: (usernameOrEmail: string) => Promise<string>;
  onSignOut: () => Promise<void>;
  onSubmitRequest: (
    role: AccessRequest['requestedRole'],
    note: string,
    department: string
  ) => Promise<void>;
}

const HERO_IMAGE = '/src/assets/images/auth_plant_hero_1797427339286.jpg';

function BrandEmblem() {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div className="w-10 h-10 rounded-lg bg-[#0A4DA2] border border-[#D4AF37]/60 text-white flex items-center justify-center shrink-0">
        <Factory className="w-5 h-5 text-[#F9E2AF]" />
      </div>
    );
  }

  return (
    <img
      src={NIGER_SANITARY_LOGO_PATH}
      alt="Niger Sanitary Industry Limited"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="w-10 h-10 rounded-lg object-contain bg-white p-1 border border-[#D4AF37]/75 shrink-0"
    />
  );
}

export function AuthGate({
  user,
  authLoading,
  accessRequest,
  isSuspended,
  onGoogleSignIn,
  onPasswordSignIn,
  onPasswordReset,
  onSignOut,
  onSubmitRequest,
}: AuthGateProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');

  const [requestedRole, setRequestedRole] = useState<AccessRequest['requestedRole']>('Operator');
  const [department, setDepartment] = useState<string>(DEFAULT_DEPARTMENT_BY_ROLE.Operator);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [unauthorizedHost, setUnauthorizedHost] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const resolvedPreview = identifier.trim() ? resolveLoginEmail(identifier) : '';

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F0F7FF] dark:bg-[#07152B] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-9 h-9 border-2 border-[#0A4DA2] border-t-[#D4AF37] rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-[#475569] dark:text-blue-200">
            Verifying plant workspace session...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#07152B] grid grid-cols-1 lg:grid-cols-12">
        {/* Left Architectural Plant Showcase */}
        <div className="relative lg:col-span-7 bg-[#063A7A] text-white flex flex-col justify-between p-8 sm:p-12 overflow-hidden min-h-80">
          {!heroImgFailed && (
            <img
              src={HERO_IMAGE}
              alt="Niger Sanitary manufacturing operations"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-40"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#063A7A] via-[#063A7A]/80 to-[#0A4DA2]/55" />

          <div className="relative z-10 flex items-center gap-3">
            <BrandEmblem />
            <div className="min-w-0">
              <div className="font-display text-base font-bold tracking-tight text-white">
                {NIGER_SANITARY_DEFAULT_PROFILE.name}
              </div>
              <div className="text-[11px] font-medium text-[#F9E2AF]">
                Ogba Industrial Scheme, Lagos · Manufacturing ERP 2.0
              </div>
            </div>
          </div>

          <div className="relative z-10 max-w-2xl space-y-6 my-auto py-12">
            <p className="text-xs font-bold tracking-wider uppercase text-[#F9E2AF]">
              Enterprise Hygienic &amp; Medical Consumables Operations
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12]">
              Unified production control from raw stock to finished yield.
            </h1>
            <p className="text-sm sm:text-base text-blue-100 leading-relaxed max-w-xl">
              Coordinate work orders, multi-level bills of materials, perpetual inventory movements, machine maintenance schedules, and statistical quality control in one auditable workspace.
            </p>
          </div>

          <div className="relative z-10 pt-8 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Layers className="w-3.5 h-3.5 text-[#F9E2AF]" />
                <span>Atomic BOM &amp; Ledger</span>
              </div>
              <p className="text-xs text-blue-100/80 leading-relaxed">
                Automatic raw-material deduction and finished goods receipt on order completion.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <TrendingUp className="w-3.5 h-3.5 text-blue-300" />
                <span>30-Day Burn Forecast</span>
              </div>
              <p className="text-xs text-blue-100/80 leading-relaxed">
                Real-time days-of-supply calculations, reorder thresholds, and price-variance alerts.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FCA5A5]" />
                <span>QC Pareto &amp; Audit</span>
              </div>
              <p className="text-xs text-blue-100/80 leading-relaxed">
                First Pass Yield tracking, 80/20 defect Pareto ranking, and role-governed audit logs.
              </p>
            </div>
          </div>
        </div>

        {/* Right Sign-In Column */}
        <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 bg-[#F8FAFC] dark:bg-[#07152B]">
          <div className="w-full max-w-md bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-2xl p-7 sm:p-9 shadow-[0_1px_3px_rgba(15,45,92,0.06)] space-y-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                {resetMode ? 'Reset Worker Password' : 'Sign in to Plant Workspace'}
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-blue-200 leading-relaxed">
                {resetMode
                  ? 'Enter your work email address to receive a password reset link.'
                  : 'Sign in with your Executive Director assigned username & password, or continue with Google.'}
              </p>
            </div>

            {errorMsg && (
              <div className="text-xs text-[#DC2626] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#7F1D1D]/25 border border-[#FCA5A5] dark:border-[#F06262]/40 rounded-lg px-3.5 py-2.5 space-y-1.5">
                <p className="font-semibold">{errorMsg}</p>
                {unauthorizedHost && (
                  <p className="text-[11px] leading-relaxed text-[#0F172A] dark:text-blue-100">
                    Add <span className="font-mono font-semibold">{unauthorizedHost}</span> under{' '}
                    <span className="font-semibold">
                      Firebase Console ({ACTIVE_FIREBASE_PROJECT_ID}) &rarr; Authentication &rarr; Settings &rarr; Authorized domains
                    </span>
                    , or set your own <span className="font-mono">VITE_FIREBASE_*</span> variables in Vercel.
                  </p>
                )}
              </div>
            )}

            {infoMsg && (
              <div className="text-xs text-[#063A7A] dark:text-[#F9E2AF] bg-[#FFFDF5] dark:bg-[#422006]/35 border border-[#D4AF37]/40 rounded-lg px-3.5 py-2.5">
                {infoMsg}
              </div>
            )}

            {resetMode ? (
              <form
                className="space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setErrorMsg('');
                  setInfoMsg('');
                  setSigningIn(true);
                  try {
                    const sentTo = await onPasswordReset(identifier);
                    setInfoMsg(`Password reset email sent to ${sentTo}. Check your inbox.`);
                    setResetMode(false);
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error ? err.message : 'Unable to send password reset email.'
                    );
                  } finally {
                    setSigningIn(false);
                  }
                }}
              >
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                    Work Email or Username
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="worker@company.com or username"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={signingIn}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] disabled:opacity-50 rounded-xl whitespace-nowrap"
                  >
                    {signingIn ? 'Sending...' : 'Send Reset Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(false);
                      setErrorMsg('');
                    }}
                    className="px-4 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#13294B] rounded-xl"
                  >
                    Back
                  </button>
                </div>
              </form>
            ) : (
              <form
                className="space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setErrorMsg('');
                  setInfoMsg('');
                  setUnauthorizedHost('');
                  setSigningIn(true);
                  try {
                    await onPasswordSignIn(identifier, password);
                  } catch (err) {
                    const errCode =
                      typeof err === 'object' && err !== null && 'code' in err
                        ? String((err as { code?: unknown }).code || '')
                        : '';
                    if (
                      errCode === 'auth/invalid-credential' ||
                      errCode === 'auth/wrong-password' ||
                      errCode === 'auth/user-not-found'
                    ) {
                      setErrorMsg('Invalid username/email or password. Verify credentials with the Executive Director.');
                    } else if (errCode === 'auth/operation-not-allowed') {
                      setErrorMsg(
                        'Email/Password sign-in is disabled in Firebase Console. Ask your Superadmin to enable Authentication -> Sign-in method -> Email/Password.'
                      );
                    } else if (errCode === 'auth/too-many-requests') {
                      setErrorMsg('Too many failed attempts. Wait a moment or reset your password.');
                    } else {
                      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in');
                    }
                  } finally {
                    setSigningIn(false);
                  }
                }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                      Username or Work Email
                    </label>
                    {resolvedPreview && !identifier.includes('@') && (
                      <span className="text-[11px] font-mono text-[#475569] dark:text-blue-300 truncate max-w-48">
                        {resolvedPreview}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. chidi.cnc or chidi@plant.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white placeholder:text-[#475569]/70 focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetMode(true);
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className="text-[11px] font-semibold text-[#0A4DA2] dark:text-[#F9E2AF] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter worker password"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white placeholder:text-[#475569]/70 focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#0F172A] dark:hover:text-white"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] active:bg-[#063A7A] disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4 text-[#F9E2AF] shrink-0" />
                  <span>{signingIn ? 'Signing in...' : 'Sign in with Credentials'}</span>
                </button>
              </form>
            )}

            <div className="relative flex items-center py-0.5">
              <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#1E3A5F]" />
              <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-[#475569] dark:text-slate-400">
                Or Executive / Workspace SSO
              </span>
              <div className="flex-1 border-t border-[#E2E8F0] dark:border-[#1E3A5F]" />
            </div>

            <button
              type="button"
              onClick={async () => {
                setErrorMsg('');
                setInfoMsg('');
                setUnauthorizedHost('');
                try {
                  await onGoogleSignIn();
                } catch (err) {
                  const rawMsg = err instanceof Error ? err.message : 'Unable to sign in';
                  const errCode =
                    typeof err === 'object' && err !== null && 'code' in err
                      ? String((err as { code?: unknown }).code || '')
                      : '';
                  if (
                    errCode === 'auth/unauthorized-domain' ||
                    rawMsg.includes('auth/unauthorized-domain')
                  ) {
                    setUnauthorizedHost(
                      typeof window !== 'undefined' ? window.location.hostname : ''
                    );
                  }
                  setErrorMsg(rawMsg);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-2.5 text-sm font-semibold text-[#063A7A] dark:text-white bg-white dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F0F7FF] dark:hover:bg-[#0A4DA2] rounded-xl transition-colors whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0 text-[#0A4DA2] dark:text-[#F9E2AF]" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>Continue with Google</span>
              <ArrowRight className="w-4 h-4 ml-auto text-[#D4AF37] dark:text-[#F9E2AF]" />
            </button>

            <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E3A5F] space-y-1.5 text-xs text-[#475569] dark:text-slate-400">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>Executive Director provisioned accounts &amp; server-validated RBAC</span>
              </div>
              <p className="text-[11px] text-[#475569] dark:text-slate-400 pl-6">
                Superadmin, Admin Department, Operator, and QC access roles are governed by the plant directory.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const displayEmailOrUser = isInternalPlantEmail(user.email)
    ? `@${user.email?.split('@')[0]}`
    : user.email;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#07152B] flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-2xl p-8 shadow-[0_1px_3px_rgba(15,45,92,0.06)] space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFFDF5] dark:bg-[#D4AF37]/15 text-[#B8860B] dark:text-[#F9E2AF] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                {isSuspended ? 'Workspace Access Suspended' : 'Workspace Approval Required'}
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400 font-mono">
                {displayEmailOrUser}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5] border border-[#FCA5A5] dark:border-[#F06262]/40 hover:bg-[#FEF2F2] dark:hover:bg-[#F06262]/15 rounded-lg whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>

        {isSuspended ? (
          <p className="text-sm text-[#DC2626] dark:text-[#FCA5A5] leading-relaxed">
            Your plant workspace membership is currently suspended or removed. Contact the Executive Director to restore your credentials.
          </p>
        ) : accessRequest ? (
          <div className="border-t border-[#E2E8F0] dark:border-[#1E3A5F] pt-5 space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#475569] dark:text-slate-400">Request status</span>
              <span className="font-semibold text-[#B8860B] dark:text-[#F9E2AF]">
                {accessRequest.status}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#475569] dark:text-slate-400">Requested role</span>
              <span className="font-medium text-[#0F172A] dark:text-white">
                {accessRequest.requestedRole}
              </span>
            </div>
            {accessRequest.department && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#475569] dark:text-slate-400">Department</span>
                <span className="font-medium text-[#0F172A] dark:text-white">
                  {accessRequest.department}
                </span>
              </div>
            )}
            <p className="text-xs text-[#475569] dark:text-slate-400 pt-2">
              Once the Executive Director or Administration approves your request in User Management, refresh this page to enter the workspace.
            </p>
          </div>
        ) : (
          <form
            className="border-t border-[#E2E8F0] dark:border-[#1E3A5F] pt-5 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmitting(true);
              setErrorMsg('');
              try {
                await onSubmitRequest(requestedRole, note, department);
              } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'Failed to submit request');
              } finally {
                setSubmitting(false);
              }
            }}
          >
            <p className="text-sm text-[#475569] dark:text-slate-400">
              Your Google account is verified, but not yet assigned to this manufacturing workspace. Submit a role request for Executive Director / Admin Department approval.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200">
                  Requested Role
                </label>
                <select
                  value={requestedRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as AccessRequest['requestedRole'];
                    setRequestedRole(nextRole);
                    setDepartment(DEFAULT_DEPARTMENT_BY_ROLE[nextRole]);
                  }}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-slate-100"
                >
                  <option value="Operator">Operator (Shop Floor)</option>
                  <option value="QC">QC Inspector (Quality Control)</option>
                  <option value="SalesOfficer">Sales Officer (Commercial &amp; POS)</option>
                  <option value="WarehouseOfficer">Warehouse Officer (Storekeeper)</option>
                  <option value="FinanceOfficer">Finance Officer (Accounts)</option>
                  <option value="Manager">Manager (Production Operations)</option>
                  <option value="Admin">Admin (Administration Dept)</option>
                  <option value="User">User (View &amp; Reports)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200">
                  Department
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-slate-100"
                >
                  {PLANT_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200">
                Workstation / Approval Note
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={400}
                placeholder="e.g. Floor A CNC shift supervisor"
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-slate-100"
              />
            </div>
            {errorMsg && (
              <p className="text-xs text-[#DC2626] dark:text-[#FCA5A5]">{errorMsg}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] disabled:opacity-50 rounded-xl whitespace-nowrap"
            >
              {submitting ? 'Submitting...' : 'Request Workspace Access'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
