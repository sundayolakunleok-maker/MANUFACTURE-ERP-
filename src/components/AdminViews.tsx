import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Globe,
  KeyRound,
  Mail,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { NIGER_SANITARY_DEFAULT_PROFILE } from '../lib/companyDefaults';
import { isValidImageDataUrl } from '../lib/constraints';
import {
  ALL_USER_ROLES,
  DEFAULT_DEPARTMENT_BY_ROLE,
  isInternalPlantEmail,
  normalizeUsername,
  PLANT_DEPARTMENTS,
  resolveLoginEmail,
  ROLE_LABELS,
} from '../lib/permissions';
import type { ProvisionWorkerInput } from '../services/erpService';
import { exportRowsToExcel } from '../services/excelService';
import type {
  AccessRequest,
  AuditLog,
  CompanyProfile,
  ErpDataset,
  ManageListItem,
  UserDirectoryEntry,
  UserRole,
} from '../types/erp';
import { StatusText } from './StatusText';

// ─── Manage Lists ─────────────────────────────────────────────────────────────

export function ManageListsView({
  items,
  isAdmin,
  onAddItem,
  onDeleteItem,
}: {
  items: ManageListItem[];
  isAdmin: boolean;
  onAddItem: (listName: string, listItem: string) => Promise<void>;
  onDeleteItem: (item: ManageListItem) => Promise<void>;
}) {
  const listNames = useMemo(() => {
    const set = new Set(items.map((i) => i.listName));
    return Array.from(set).sort();
  }, [items]);

  const [selectedList, setSelectedList] = useState<string>('');
  const activeList = selectedList || listNames[0] || '';
  const [newListName, setNewListName] = useState('');
  const [newItemVal, setNewItemVal] = useState('');
  const [saving, setSaving] = useState(false);

  const visibleItems = useMemo(
    () =>
      items
        .filter((i) => i.listName === activeList)
        .sort((a, b) => a.listItem.localeCompare(b.listItem)),
    [items, activeList]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#475569] dark:text-slate-400">
          Configure standardized dropdown options used across machines, expenses, quality control, and employees.
        </p>
        <button
          type="button"
          onClick={() =>
            exportRowsToExcel(
              'Manage Lists',
              'Manage_Lists',
              items.map((i) => ({ List_Name: i.listName, Option: i.listItem }))
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#FFFDF5] dark:hover:bg-[#13294B] rounded-md whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
          Export Lists
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-semibold text-[#0F172A] dark:text-slate-200">
            Categories ({listNames.length})
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] max-h-96 overflow-y-auto">
            {listNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedList(name)}
                className={`w-full text-left px-4 py-2.5 text-sm flex items-center justify-between transition-colors ${
                  activeList === name
                    ? 'bg-[#F0F7FF] dark:bg-[#0A4DA2]/60 text-[#0A4DA2] dark:text-[#F9E2AF] font-medium'
                    : 'text-[#0F172A] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-[#13294B]'
                }`}
              >
                <span className="truncate">{name}</span>
                <span className="font-mono text-xs text-[#475569]">
                  {items.filter((i) => i.listName === name).length}
                </span>
              </button>
            ))}
          </div>
          {isAdmin && (
            <form
              className="p-3 border-t border-[#E2E8F0] dark:border-[#1E3A5F] flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newListName.trim()) return;
                const target = newListName.trim();
                setSelectedList(target);
                setNewListName('');
              }}
            >
              <input
                type="text"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="New category..."
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] rounded-md whitespace-nowrap"
              >
                Create
              </button>
            </form>
          )}
        </div>

        <div className="md:col-span-2 bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#0F172A] dark:text-white">
              {activeList || 'Select a category'}
            </span>
            <span className="text-xs font-mono text-[#475569]">{visibleItems.length} options</span>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] flex-1 max-h-96 overflow-y-auto">
            {visibleItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#475569]">
                No options in this category yet.
              </div>
            ) : (
              visibleItems.map((it) => (
                <div
                  key={it.id}
                  className="px-4 py-2.5 flex items-center justify-between text-sm text-[#0F172A] dark:text-slate-200"
                >
                  <span>{it.listItem}</span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeleteItem(it)}
                      className="p-1 text-[#475569] hover:text-[#DC2626]"
                      title="Delete option"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
          {isAdmin && activeList && (
            <form
              className="p-3 border-t border-[#E2E8F0] dark:border-[#1E3A5F] flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newItemVal.trim()) return;
                setSaving(true);
                try {
                  await onAddItem(activeList, newItemVal.trim());
                  setNewItemVal('');
                } finally {
                  setSaving(false);
                }
              }}
            >
              <input
                type="text"
                value={newItemVal}
                onChange={(e) => setNewItemVal(e.target.value)}
                placeholder={`Add option to ${activeList}...`}
                className="flex-1 px-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={saving || !newItemVal.trim()}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
                Add Option
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── User Management, Credential Provisioning & Access Approvals ─────────────

function generateSecurePassword(len = 10): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

export function UserManagementView({
  users,
  accessRequests,
  currentUid,
  isSuperadmin,
  isPasswordSession,
  onProvisionWorker,
  onUpdateMember,
  onApproveRequest,
  onRejectRequest,
  onRemoveMember,
  onSendPasswordReset,
  onChangeOwnPassword,
}: {
  users: UserDirectoryEntry[];
  accessRequests: AccessRequest[];
  currentUid: string;
  isSuperadmin: boolean;
  isPasswordSession: boolean;
  onProvisionWorker: (
    input: ProvisionWorkerInput
  ) => Promise<{ uid: string; loginEmail: string; username: string }>;
  onUpdateMember: (
    target: UserDirectoryEntry,
    role: UserRole,
    status: 'Active' | 'Suspended',
    department?: string
  ) => Promise<void>;
  onApproveRequest: (req: AccessRequest, role: UserRole, department?: string) => Promise<void>;
  onRejectRequest: (uid: string) => Promise<void>;
  onRemoveMember: (target: UserDirectoryEntry) => Promise<void>;
  onSendPasswordReset: (emailOrUsername: string) => Promise<string>;
  onChangeOwnPassword: (currentPassword: string, newPassword: string) => Promise<void>;
}) {
  const pending = accessRequests.filter((r) => r.status === 'Pending');

  // Executive Director Provisioning State
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [assignedPassword, setAssignedPassword] = useState('');
  const [showAssignedPw, setShowAssignedPw] = useState(false);
  const [assignRole, setAssignRole] = useState<UserRole>('Operator');
  const [assignDept, setAssignDept] = useState<string>(DEFAULT_DEPARTMENT_BY_ROLE.Operator);
  const [provisioning, setProvisioning] = useState(false);
  const [provisionError, setProvisionError] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState<{
    displayName: string;
    username: string;
    loginEmail: string;
    password: string;
    role: UserRole;
    department: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Confirm member removal
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);

  // Own password update state
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const usernamePreview = normalizeUsername(username || fullName);
  const loginPreview = workEmail.trim()
    ? workEmail.trim().toLowerCase()
    : usernamePreview
      ? resolveLoginEmail(usernamePreview)
      : '';

  const selectableRoles: UserRole[] = isSuperadmin
    ? ALL_USER_ROLES
    : ALL_USER_ROLES.filter((r) => r !== 'Superadmin' && r !== 'Admin');

  return (
    <div className="space-y-6">
      {/* Executive Director Credential Assignment Panel */}
      {isSuperadmin ? (
        <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#1E3A5F] pb-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#063A7A] text-[#F9E2AF] flex items-center justify-center shrink-0">
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                  Executive Director — Assign Worker Login &amp; Password
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-400">
                  Create worker login credentials across Superadmin, Admin Department, Operator, QC Inspector, and Manager roles. Passwords are provisioned directly in Firebase Authentication and never stored in Firestore.
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#B8860B] dark:text-[#F9E2AF] font-mono">
              SUPERADMIN CONTROL
            </span>
          </div>

          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setProvisionError('');
              setCreatedCredentials(null);
              setProvisioning(true);
              try {
                const res = await onProvisionWorker({
                  displayName: fullName,
                  username: username || fullName,
                  workEmail,
                  password: assignedPassword,
                  role: assignRole,
                  department: assignDept,
                });
                setCreatedCredentials({
                  displayName: fullName.trim(),
                  username: res.username,
                  loginEmail: res.loginEmail,
                  password: assignedPassword,
                  role: assignRole,
                  department: assignDept,
                });
                setFullName('');
                setUsername('');
                setWorkEmail('');
                setAssignedPassword('');
              } catch (err) {
                setProvisionError(
                  err instanceof Error ? err.message : 'Unable to assign worker credentials.'
                );
              } finally {
                setProvisioning(false);
              }
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Worker Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFullName(val);
                    if (!username) {
                      // leave manual username empty so live preview derives cleanly
                    }
                  }}
                  placeholder="e.g. Chidi Okonkwo"
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#475569] dark:text-slate-300">
                    Assigned Username
                  </label>
                  {usernamePreview && (
                    <span className="text-[10px] font-mono text-[#0A4DA2] dark:text-[#F9E2AF]">
                      @{usernamePreview}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={usernamePreview || 'e.g. chidi.cnc'}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Work Email (Optional)
                </label>
                <input
                  type="email"
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                  placeholder={loginPreview || 'Optional — enables reset links'}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Role Assignment
                </label>
                <select
                  value={assignRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    setAssignRole(nextRole);
                    setAssignDept(DEFAULT_DEPARTMENT_BY_ROLE[nextRole]);
                  }}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
                >
                  {ALL_USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Department
                </label>
                <select
                  value={assignDept}
                  onChange={(e) => setAssignDept(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
                >
                  {PLANT_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#475569] dark:text-slate-300">
                    Assigned Password (min 6 chars)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAssignedPassword(generateSecurePassword(10));
                      setShowAssignedPw(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0A4DA2] dark:text-[#F9E2AF] hover:underline"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Generate
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showAssignedPw ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={assignedPassword}
                    onChange={(e) => setAssignedPassword(e.target.value)}
                    placeholder="Enter initial password"
                    className="w-full pl-3 pr-9 py-2 text-sm font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAssignedPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0F172A] dark:hover:text-white"
                  >
                    {showAssignedPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {provisionError && (
              <p className="text-xs text-[#DC2626] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#7F1D1D]/25 border border-[#FCA5A5] dark:border-[#F06262]/40 rounded-lg px-3 py-2">
                {provisionError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#475569] dark:text-slate-400">
                Worker signs in with{' '}
                <span className="font-mono font-semibold text-[#0F172A] dark:text-blue-200">
                  {usernamePreview ? `@${usernamePreview}` : 'username'}
                </span>{' '}
                {loginPreview ? `(${loginPreview})` : ''}
              </span>

              <button
                type="submit"
                disabled={provisioning || !fullName.trim() || assignedPassword.length < 6}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] disabled:opacity-50 rounded-lg whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#F9E2AF]" />
                {provisioning ? 'Provisioning Account...' : 'Create Worker Login'}
              </button>
            </div>
          </form>

          {createdCredentials && (
            <div className="bg-[#FFFDF5] dark:bg-[#422006]/35 border border-[#D4AF37]/50 rounded-xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#063A7A] dark:text-[#F9E2AF]">
                  Credentials Ready — Share securely with {createdCredentials.displayName} (shown once)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const text = `Manufacturing ERP Login\nName: ${createdCredentials.displayName}\nUsername: ${createdCredentials.username}\nLogin Email: ${createdCredentials.loginEmail}\nPassword: ${createdCredentials.password}\nRole: ${createdCredentials.role} (${createdCredentials.department})`;
                      await navigator.clipboard?.writeText(text);
                      setCopiedCreds(true);
                      setTimeout(() => setCopiedCreds(false), 2500);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#063A7A] dark:text-white bg-white dark:bg-[#0D1E3A] border border-[#D4AF37]/50 rounded-md"
                  >
                    <Copy className="w-3 h-3 text-[#D4AF37]" />
                    {copiedCreds ? 'Copied' : 'Copy Login Slip'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatedCredentials(null)}
                    className="p-1 text-[#475569] hover:text-[#0F172A] dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs font-mono">
                <div className="bg-white/80 dark:bg-[#07152B] px-2.5 py-1.5 rounded border border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <span className="text-[#475569] block text-[10px]">USERNAME</span>
                  <span className="font-semibold text-[#0F172A] dark:text-white">
                    {createdCredentials.username}
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#07152B] px-2.5 py-1.5 rounded border border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <span className="text-[#475569] block text-[10px]">LOGIN EMAIL</span>
                  <span className="font-semibold text-[#0F172A] dark:text-white truncate block">
                    {createdCredentials.loginEmail}
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#07152B] px-2.5 py-1.5 rounded border border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <span className="text-[#475569] block text-[10px]">PASSWORD</span>
                  <span className="font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
                    {createdCredentials.password}
                  </span>
                </div>
                <div className="bg-white/80 dark:bg-[#07152B] px-2.5 py-1.5 rounded border border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <span className="text-[#475569] block text-[10px]">ROLE &amp; DEPT</span>
                  <span className="font-semibold text-[#0A4DA2] dark:text-[#60A5FA]">
                    {createdCredentials.role} · {createdCredentials.department}
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="bg-[#F0F7FF] dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl px-5 py-3.5 flex items-center gap-3 text-xs text-[#063A7A] dark:text-blue-200">
          <ShieldCheck className="w-4 h-4 text-[#0A4DA2] dark:text-[#F9E2AF] shrink-0" />
          <span>
            You are signed in as <strong className="font-semibold">Admin (Admin Department)</strong>. You can approve or manage Operator, QC Inspector, Manager, and User access. Assigning new worker passwords and modifying Admin or Superadmin privileges is restricted to the Executive Director (Superadmin).
          </span>
        </section>
      )}

      {/* Self-service password change for active password-based sessions */}
      {isPasswordSession && (
        <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Update My Sign-In Password
            </h3>
          </div>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setPwMsg('');
              setPwErr('');
              setPwSaving(true);
              try {
                await onChangeOwnPassword(curPw, newPw);
                setCurPw('');
                setNewPw('');
                setPwMsg('Password updated successfully.');
              } catch (err) {
                setPwErr(err instanceof Error ? err.message : 'Unable to update password.');
              } finally {
                setPwSaving(false);
              }
            }}
          >
            <div className="flex-1 min-w-44">
              <label className="block text-[11px] font-medium text-[#475569] mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg"
              />
            </div>
            <div className="flex-1 min-w-44">
              <label className="block text-[11px] font-medium text-[#475569] mb-1">
                New Password (min 6 chars)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={pwSaving || !curPw || newPw.length < 6}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
          {pwMsg && <p className="text-xs text-[#0A4DA2] dark:text-[#60A5FA]">{pwMsg}</p>}
          {pwErr && <p className="text-xs text-[#DC2626] dark:text-[#FCA5A5]">{pwErr}</p>}
        </section>
      )}

      {/* Pending Access Requests */}
      {pending.length > 0 && (
        <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Pending Workspace Access Requests ({pending.length})
            </h3>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
            {pending.map((req) => {
              const needsSuperadmin = req.requestedRole === 'Admin' && !isSuperadmin;
              return (
                <div
                  key={req.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-sm"
                >
                  <div>
                    <div className="font-medium text-[#0F172A] dark:text-slate-100">
                      {req.displayName} · <span className="font-mono text-xs">{req.email}</span>
                    </div>
                    <div className="text-xs text-[#475569] dark:text-slate-400">
                      Requested {req.requestedRole}
                      {req.department ? ` · Dept: ${req.department}` : ''}
                      {req.note ? ` — ${req.note}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={needsSuperadmin}
                      title={
                        needsSuperadmin
                          ? 'Only the Executive Director (Superadmin) can approve Admin roles'
                          : undefined
                      }
                      onClick={() =>
                        onApproveRequest(req, req.requestedRole, req.department)
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] disabled:opacity-40 rounded-md whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5 text-[#F9E2AF]" />
                      Approve as {req.requestedRole}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectRequest(req.uid)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5] border border-[#FCA5A5] dark:border-[#F06262]/40 hover:bg-[#FEF2F2] dark:hover:bg-[#F06262]/15 rounded-md whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Workspace Directory Table */}
      <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Workspace Directory ({users.length})
          </h3>
          <span className="text-xs text-[#475569] dark:text-slate-400">
            Suspend revokes workspace access immediately; Remove deletes directory credentials.
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-slate-400">
                <th className="px-4 py-2.5 font-semibold">Worker &amp; Login</th>
                <th className="px-4 py-2.5 font-semibold">Role</th>
                <th className="px-4 py-2.5 font-semibold">Department</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Access Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {users.map((u) => {
                const isSelf = u.uid === currentUid;
                const targetIsProtected = u.role === 'Superadmin' || u.role === 'Admin';
                const canModifyTarget = !isSelf && (isSuperadmin || !targetIsProtected);
                const hasRealEmail = Boolean(u.email && !isInternalPlantEmail(u.email));

                return (
                  <tr key={u.id} className="h-12 hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                    <td className="px-4 py-2">
                      <div className="font-medium text-[#0F172A] dark:text-slate-100">
                        {u.displayName} {isSelf ? '(You)' : ''}
                      </div>
                      <div className="text-[11px] font-mono text-[#475569] dark:text-slate-400">
                        {u.username ? `@${u.username}` : u.uid.slice(0, 10)}
                        {u.email ? ` · ${u.email}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-2">
                      {canModifyTarget ? (
                        <select
                          value={u.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as UserRole;
                            onUpdateMember(
                              u,
                              nextRole,
                              u.status,
                              u.department || DEFAULT_DEPARTMENT_BY_ROLE[nextRole]
                            );
                          }}
                          className="px-2.5 py-1 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-200"
                        >
                          {selectableRoles.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs font-semibold text-[#063A7A] dark:text-[#F9E2AF]">
                          {ROLE_LABELS[u.role] || u.role}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {canModifyTarget ? (
                        <select
                          value={u.department || DEFAULT_DEPARTMENT_BY_ROLE[u.role]}
                          onChange={(e) =>
                            onUpdateMember(u, u.role, u.status, e.target.value)
                          }
                          className="px-2.5 py-1 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-200"
                        >
                          {PLANT_DEPARTMENTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-[#475569] dark:text-slate-300">
                          {u.department || DEFAULT_DEPARTMENT_BY_ROLE[u.role]}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <StatusText value={u.status} />
                    </td>
                    <td className="px-4 py-2 text-right">
                      {canModifyTarget && (
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {hasRealEmail && (
                            <button
                              type="button"
                              onClick={() => onSendPasswordReset(u.email!)}
                              title={`Send password reset link to ${u.email}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#0A4DA2] dark:text-[#60A5FA] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md hover:bg-[#F0F7FF] dark:hover:bg-[#13294B]"
                            >
                              <Mail className="w-3 h-3" />
                              Reset PW
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMember(
                                u,
                                u.role,
                                u.status === 'Active' ? 'Suspended' : 'Active',
                                u.department
                              )
                            }
                            className={`px-2.5 py-1 text-xs font-medium border rounded-md ${
                              u.status === 'Active'
                                ? 'border-[#D4AF37]/50 text-[#B8860B] dark:text-[#F9E2AF] hover:bg-[#FFFDF5] dark:hover:bg-[#422006]/40'
                                : 'border-[#E2E8F0] dark:border-[#1E3A5F] text-[#0A4DA2] dark:text-blue-300 hover:bg-[#F0F7FF]'
                            }`}
                          >
                            {u.status === 'Active' ? 'Suspend' : 'Activate'}
                          </button>

                          {isSuperadmin && (
                            confirmRemoveUid === u.uid ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onRemoveMember(u);
                                    setConfirmRemoveUid(null);
                                  }}
                                  className="px-2 py-1 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveUid(null)}
                                  className="px-2 py-1 text-xs text-[#475569] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveUid(u.uid)}
                                title="Remove user credentials from workspace"
                                className="p-1.5 text-[#DC2626] dark:text-[#FCA5A5] border border-[#FCA5A5]/60 dark:border-[#F06262]/40 hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/30 rounded-md"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ─── Company Profile & Persistent Logo Upload ─────────────────────────────────

function resolveCompanyForm(company: CompanyProfile | null): CompanyProfile {
  if (
    !company ||
    company.name === 'Precision Industrial Works Ltd.' ||
    company.name === 'Manufacturing Operations'
  ) {
    return { ...NIGER_SANITARY_DEFAULT_PROFILE };
  }
  return {
    name: company.name || NIGER_SANITARY_DEFAULT_PROFILE.name,
    address: company.address || NIGER_SANITARY_DEFAULT_PROFILE.address,
    city: company.city || NIGER_SANITARY_DEFAULT_PROFILE.city,
    state: company.state || NIGER_SANITARY_DEFAULT_PROFILE.state,
    country: company.country || NIGER_SANITARY_DEFAULT_PROFILE.country,
    postalCode: company.postalCode ?? NIGER_SANITARY_DEFAULT_PROFILE.postalCode,
    phone: company.phone || NIGER_SANITARY_DEFAULT_PROFILE.phone,
    email: company.email || NIGER_SANITARY_DEFAULT_PROFILE.email || '',
    website: company.website || NIGER_SANITARY_DEFAULT_PROFILE.website || '',
    currency: company.currency || NIGER_SANITARY_DEFAULT_PROFILE.currency,
    logoDataUrl: company.logoDataUrl || NIGER_SANITARY_DEFAULT_PROFILE.logoDataUrl,
    allowBackorders: Boolean(company.allowBackorders),
  };
}

export function CompanySettingsView({
  company,
  isAdmin,
  onSave,
}: {
  company: CompanyProfile | null;
  isAdmin: boolean;
  onSave: (profile: CompanyProfile) => Promise<void>;
}) {
  const [form, setForm] = useState<CompanyProfile>(() => resolveCompanyForm(company));
  const [saving, setSaving] = useState(false);
  const [logoError, setLogoError] = useState('');

  useEffect(() => {
    setForm(resolveCompanyForm(company));
  }, [company]);

  const handleLogoFile = (file: File | undefined) => {
    if (!file) return;
    setLogoError('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/png', 0.85);
        if (!isValidImageDataUrl(compressed)) {
          setLogoError('Compressed logo still exceeds allowed size. Choose a simpler image.');
          return;
        }
        setForm((prev) => ({ ...prev, logoDataUrl: compressed }));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <form
      className="max-w-2xl bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-6 space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await onSave(form);
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="flex flex-wrap items-start gap-5">
        <div className="space-y-2">
          <div className="w-24 h-24 rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#07152B] flex items-center justify-center overflow-hidden p-1.5">
            {form.logoDataUrl && isValidImageDataUrl(form.logoDataUrl) ? (
              <img
                src={form.logoDataUrl}
                alt="Niger Sanitary Industry Limited Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-xs text-[#475569] text-center px-2">No logo</span>
            )}
          </div>
          {isAdmin && (
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md cursor-pointer hover:bg-[#FFFDF5] dark:hover:bg-[#13294B]">
              <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Upload Logo</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleLogoFile(e.target.files?.[0])}
              />
            </label>
          )}
          {logoError && <p className="text-xs text-[#DC2626]">{logoError}</p>}
        </div>

        <div className="flex-1 min-w-60 space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
              Company Name
            </label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                Phone
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                Currency Symbol
              </label>
              <select
                disabled={!isAdmin}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
              >
                <option value="₦">₦ (NGN)</option>
                <option value="$">$ (USD)</option>
                <option value="€">€ (EUR)</option>
                <option value="£">£ (GBP)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
            Official Email
          </label>
          <input
            type="email"
            disabled={!isAdmin}
            value={form.email || ''}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="nigersanitaryindustrylimited@ymail.com"
            className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
            Official Website
          </label>
          <input
            type="url"
            disabled={!isAdmin}
            value={form.website || ''}
            onChange={(e) => setForm({ ...form, website: e.target.value })}
            placeholder="https://nigersanitary.com"
            className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
            Street Address
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
            City / Area
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
            State / Province
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.state}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
            Country
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
            Postal Code
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.postalCode}
            onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
          />
        </div>
        <div className="sm:col-span-2 pt-1">
          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] cursor-pointer">
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={Boolean(form.allowBackorders)}
              onChange={(e) => setForm({ ...form, allowBackorders: e.target.checked })}
              className="mt-0.5 rounded border-[#E2E8F0]"
            />
            <div>
              <span className="block text-xs font-semibold text-[#0F172A] dark:text-white">
                Allow Customer Backorders Above Available Stock
              </span>
              <span className="block text-[11px] text-[#475569] dark:text-slate-400">
                When disabled (recommended), sales orders and warehouse dispatches cannot exceed live perpetual stock on hand.
              </span>
            </div>
          </label>
        </div>
      </div>

      {isAdmin && (
        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] disabled:opacity-50 rounded-md whitespace-nowrap"
          >
            {saving ? 'Saving Profile...' : 'Save Company Profile'}
          </button>
          <button
            type="button"
            onClick={() => setForm({ ...NIGER_SANITARY_DEFAULT_PROFILE })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0A4DA2] dark:text-[#F9E2AF] bg-[#F0F7FF] dark:bg-[#13294B] border border-[#BBDEFB] dark:border-[#1E3A5F] hover:bg-[#E3F2FD] rounded-md whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-[#D4AF37]" />
            Load from nigersanitary.com
          </button>
        </div>
      )}
    </form>
  );
}

// ─── Immutable Activity Audit Trail ───────────────────────────────────────────

export function AuditLogsView({
  logs,
  onBackupJson,
}: {
  logs: AuditLog[];
  onBackupJson: () => void;
}) {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== 'ALL' && l.action !== actionFilter) return false;
      if (q) {
        const hay = `${l.actorName} ${l.action} ${l.entityType} ${l.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, actionFilter]);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-52 max-w-sm">
            <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor, entity, summary..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Actions</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
            <option value="STOCK_IN">STOCK_IN</option>
            <option value="STOCK_OUT">STOCK_OUT</option>
            <option value="ROLE_CHANGE">ROLE_CHANGE</option>
            <option value="BACKUP">BACKUP</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onBackupJson}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] rounded-md whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-[#F9E2AF]" />
          Download JSON Snapshot
        </button>
      </div>

      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-slate-400">
                <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                <th className="px-4 py-2.5 font-semibold">Actor</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
                <th className="px-4 py-2.5 font-semibold">Entity</th>
                <th className="px-4 py-2.5 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-[#475569]">
                    No audit events match your filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((l) => (
                  <tr key={l.id} className="h-10">
                    <td className="px-4 py-2 font-mono text-xs text-[#475569] whitespace-nowrap">
                      {l.createdAt ? l.createdAt.toDate().toLocaleString() : 'Just now'}
                    </td>
                    <td className="px-4 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
                      {l.actorName}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-[#0A4DA2] dark:text-[#60A5FA] whitespace-nowrap">
                      {l.action}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#475569] dark:text-slate-400 whitespace-nowrap">
                      {l.entityType}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#0F172A] dark:text-slate-300">
                      {l.summary}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Backup & Snapshot Verification ───────────────────────────────────────────

export function BackupRecoveryView({
  dataset,
  onBackupJson,
}: {
  dataset: ErpDataset;
  onBackupJson: () => void;
}) {
  const [inspectResult, setInspectResult] = useState<{
    fileName: string;
    exportedAt: string;
    counts: Array<{ label: string; count: number }>;
  } | null>(null);
  const [inspectError, setInspectError] = useState('');

  const liveCounts = [
    { label: 'Production Orders', count: dataset.productionOrders.length },
    { label: 'BOM Recipes', count: dataset.bomRecipes.length },
    { label: 'Catalog Items', count: dataset.items.length },
    { label: 'Inventory Transactions', count: dataset.inventoryTransactions.length },
    { label: 'Machines', count: dataset.machines.length },
    { label: 'Maintenance Logs', count: dataset.maintenanceLogs.length },
    { label: 'Quality Control Records', count: dataset.qualityControl.length },
    { label: 'Purchases', count: dataset.purchases.length },
    { label: 'Expenses', count: dataset.expenses.length },
    { label: 'Employees', count: dataset.employees.length },
    { label: 'Suppliers', count: dataset.suppliers.length },
    { label: 'Customers', count: dataset.customers.length },
    { label: 'Sales Orders', count: dataset.salesOrders.length },
    { label: 'Receipts & Invoices', count: dataset.receipts.length },
    { label: 'Customer Payments', count: dataset.customerPayments.length },
    { label: 'Goods Releases', count: dataset.goodsReleases.length },
    { label: 'Outgoing Payments', count: dataset.outgoingPayments.length },
    { label: 'Purchase Requests', count: dataset.purchaseRequests.length },
    { label: 'Dropdown Options', count: dataset.manageLists.length },
  ];

  const handleInspectFile = (file: File | undefined) => {
    if (!file) return;
    setInspectError('');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as {
          exportedAt?: string;
          dataset?: Partial<ErpDataset>;
        };
        const ds = parsed.dataset || (parsed as unknown as Partial<ErpDataset>);
        setInspectResult({
          fileName: file.name,
          exportedAt: parsed.exportedAt || 'Unknown timestamp',
          counts: [
            { label: 'Production Orders', count: ds.productionOrders?.length || 0 },
            { label: 'Items', count: ds.items?.length || 0 },
            { label: 'Inventory Movements', count: ds.inventoryTransactions?.length || 0 },
            { label: 'Machines', count: ds.machines?.length || 0 },
            { label: 'Purchases', count: ds.purchases?.length || 0 },
            { label: 'Expenses', count: ds.expenses?.length || 0 },
            { label: 'QC Records', count: ds.qualityControl?.length || 0 },
          ],
        });
      } catch {
        setInspectError('Unable to parse JSON snapshot file. Select a valid ERP JSON backup.');
        setInspectResult(null);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
            Workspace Backup &amp; Snapshot Archive
          </h2>
          <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
            Export an encrypted-transport JSON snapshot of all Firestore operational collections for offline archiving, compliance audits, or migration verification.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackupJson}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] rounded-md whitespace-nowrap"
        >
          <Download className="w-4 h-4 text-[#F9E2AF]" />
          Download Full JSON Snapshot
        </button>
      </div>

      {/* Live Firestore Record Inventory */}
      <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#D4AF37]" />
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Live Firestore Collection Summary
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {liveCounts.map((c) => (
            <div
              key={c.label}
              className="p-3 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg"
            >
              <div className="text-[11px] text-[#475569] dark:text-slate-400">{c.label}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-[#0F172A] dark:text-white mt-0.5">
                {c.count.toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Safe Read-Only Snapshot Verifier */}
      <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Snapshot Integrity Inspector
            </h3>
            <p className="text-xs text-[#475569] dark:text-slate-400">
              Select a previously downloaded JSON backup file locally to verify collection counts and timestamp.
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#FFFDF5] dark:hover:bg-[#13294B] rounded-md cursor-pointer">
            <FileJson className="w-3.5 h-3.5 text-[#0A4DA2]" />
            Inspect JSON File
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => handleInspectFile(e.target.files?.[0])}
            />
          </label>
        </div>

        {inspectError && <p className="text-xs text-[#DC2626]">{inspectError}</p>}

        {inspectResult && (
          <div className="border-t border-[#E2E8F0] dark:border-[#1E3A5F] pt-4 space-y-3">
            <div className="text-xs text-[#475569] font-mono">
              File: <strong className="text-[#0F172A] dark:text-white">{inspectResult.fileName}</strong> · Exported: {inspectResult.exportedAt}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {inspectResult.counts.map((c) => (
                <div
                  key={c.label}
                  className="p-2.5 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                >
                  <div className="text-[10px] text-[#475569] truncate">{c.label}</div>
                  <div className="text-sm font-bold font-mono text-[#0A4DA2] dark:text-[#60A5FA]">{c.count}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
