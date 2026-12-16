import { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Factory,
  Layers,
  LogOut,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AccessRequest } from '../types/erp';

interface AuthGateProps {
  user: User | null;
  authLoading: boolean;
  accessRequest: AccessRequest | null;
  isSuspended: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSubmitRequest: (role: 'Manager' | 'Operator' | 'User', note: string) => Promise<void>;
}

const HERO_IMAGE = '/src/assets/images/auth_plant_hero_1797427339286.jpg';
const BRAND_MARK = '/src/assets/images/brand_industrial_mark_1797427340687.jpg';

function BrandEmblem() {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div className="w-10 h-10 rounded-lg bg-[#1D4ED8] border border-[#F3C64F]/40 text-white flex items-center justify-center shrink-0">
        <Factory className="w-5 h-5 text-[#F3C64F]" />
      </div>
    );
  }

  return (
    <img
      src={BRAND_MARK}
      alt="Manufacturing ERP Mark"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="w-10 h-10 rounded-lg object-cover border border-[#1E3356] shrink-0"
    />
  );
}

export function AuthGate({
  user,
  authLoading,
  accessRequest,
  isSuspended,
  onGoogleSignIn,
  onSignOut,
  onSubmitRequest,
}: AuthGateProps) {
  const [requestedRole, setRequestedRole] = useState<'Manager' | 'Operator' | 'User'>('Operator');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#0A1526] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-9 h-9 border-2 border-[#1D4ED8] border-t-[#D49A1A] rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-[#5B6B84] dark:text-blue-200">
            Verifying plant workspace session...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0A1526] grid grid-cols-1 lg:grid-cols-12">
        {/* Left Architectural Plant Showcase */}
        <div className="relative lg:col-span-7 bg-[#0F2D5C] text-white flex flex-col justify-between p-8 sm:p-12 overflow-hidden min-h-80">
          {!heroImgFailed && (
            <img
              src={HERO_IMAGE}
              alt="Precision CNC manufacturing floor"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-45"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F2D5C] via-[#0F2D5C]/80 to-[#0F2D5C]/55" />

          <div className="relative z-10 flex items-center gap-3">
            <BrandEmblem />
            <span className="font-display text-base font-bold tracking-tight text-white">
              Manufacturing ERP 2.0
            </span>
          </div>

          <div className="relative z-10 max-w-2xl space-y-6 my-auto py-12">
            <p className="text-xs font-bold tracking-wider uppercase text-[#F3C64F]">
              Enterprise Industrial Operations Platform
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
                <Layers className="w-3.5 h-3.5 text-[#F3C64F]" />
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
        <div className="lg:col-span-5 flex items-center justify-center p-8 sm:p-12 bg-[#F6F8FC] dark:bg-[#0A1526]">
          <div className="w-full max-w-md bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-2xl p-8 sm:p-10 shadow-[0_1px_3px_rgba(15,45,92,0.06)] space-y-7">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold text-[#0F2442] dark:text-white tracking-tight">
                Sign in to Plant Workspace
              </h2>
              <p className="text-sm text-[#5B6B84] dark:text-blue-200 leading-relaxed">
                Authenticate with your Google workspace account to access shop-floor schedules, stock ledgers, and plant reports.
              </p>
            </div>

            {errorMsg && (
              <div className="text-xs text-[#D94848] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-rose-950/40 border border-[#FCA5A5] rounded-lg px-3.5 py-2.5">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={async () => {
                setErrorMsg('');
                try {
                  await onGoogleSignIn();
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in');
                }
              }}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] active:bg-[#0F2D5C] rounded-xl transition-colors whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>Continue with Google</span>
              <ArrowRight className="w-4 h-4 ml-auto text-[#F3C64F]" />
            </button>

            <div className="pt-5 border-t border-[#DCE5F2] dark:border-[#1E3356] space-y-2.5 text-xs text-[#5B6B84] dark:text-slate-400">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#D49A1A] shrink-0" />
                <span>Role-based access control &amp; server-validated mutations</span>
              </div>
              <p className="text-[11px] text-[#5B6B84] dark:text-slate-400 pl-6">
                New plant operators can request role approval immediately after signing in.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#0A1526] flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-2xl p-8 shadow-[0_1px_3px_rgba(15,45,92,0.06)] space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FEF9E7] dark:bg-[#D49A1A]/15 text-[#B47B09] dark:text-[#F3C64F] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F2442] dark:text-white">
                {isSuspended ? 'Workspace Access Suspended' : 'Workspace Approval Required'}
              </h2>
              <p className="text-xs text-[#5B6B84] dark:text-slate-400 font-mono">
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#D94848] dark:text-[#FCA5A5] border border-[#FCA5A5] dark:border-[#F06262]/40 hover:bg-[#FEF2F2] dark:hover:bg-[#F06262]/15 rounded-lg whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>

        {isSuspended ? (
          <p className="text-sm text-[#D94848] dark:text-[#FCA5A5] leading-relaxed">
            Your plant workspace membership is currently suspended. Contact your plant administrator to restore access.
          </p>
        ) : accessRequest ? (
          <div className="border-t border-[#DCE5F2] dark:border-[#1E3356] pt-5 space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5B6B84] dark:text-slate-400">Request status</span>
              <span className="font-semibold text-[#B47B09] dark:text-[#F3C64F]">
                {accessRequest.status}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5B6B84] dark:text-slate-400">Requested role</span>
              <span className="font-medium text-[#0F2442] dark:text-white">
                {accessRequest.requestedRole}
              </span>
            </div>
            <p className="text-xs text-[#5B6B84] dark:text-slate-400 pt-2">
              Once an administrator approves your request in User Management, refresh this page to enter the workspace.
            </p>
          </div>
        ) : (
          <form
            className="border-t border-[#DCE5F2] dark:border-[#1E3356] pt-5 space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmitting(true);
              setErrorMsg('');
              try {
                await onSubmitRequest(requestedRole, note);
              } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'Failed to submit request');
              } finally {
                setSubmitting(false);
              }
            }}
          >
            <p className="text-sm text-[#5B6B84] dark:text-slate-400">
              Your Google account is verified, but not yet assigned to this manufacturing workspace. Submit an access request for administrator approval.
            </p>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#0F2442] dark:text-slate-200">
                Requested Role
              </label>
              <select
                value={requestedRole}
                onChange={(e) =>
                  setRequestedRole(e.target.value as 'Manager' | 'Operator' | 'User')
                }
                className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-lg text-[#0F2442] dark:text-slate-100"
              >
                <option value="Operator">Operator (Shop Floor &amp; QC)</option>
                <option value="Manager">Manager (Operations &amp; Procurement)</option>
                <option value="User">User (Standard Member)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#0F2442] dark:text-slate-200">
                Department / Note
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={400}
                placeholder="e.g. Floor A CNC shift supervisor"
                className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-lg text-[#0F2442] dark:text-slate-100"
              />
            </div>
            {errorMsg && (
              <p className="text-xs text-[#D94848] dark:text-[#FCA5A5]">{errorMsg}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-xl whitespace-nowrap"
            >
              {submitting ? 'Submitting...' : 'Request Workspace Access'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
