import { useMemo, useState } from 'react';
import {
  Check,
  Database,
  Download,
  FileJson,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { isValidImageDataUrl } from '../lib/constraints';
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
        <p className="text-sm text-[#5B6B84] dark:text-slate-400">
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2442] dark:text-slate-200 border border-[#DCE5F2] dark:border-[#1E3356] hover:bg-[#FEF9E7] dark:hover:bg-[#162947] rounded-md whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-[#D49A1A]" />
          Export Lists
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#DCE5F2] dark:border-[#1E3356] text-xs font-semibold text-[#0F2442] dark:text-slate-200">
            Categories ({listNames.length})
          </div>
          <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356] max-h-96 overflow-y-auto">
            {listNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setSelectedList(name)}
                className={`w-full text-left px-4 py-2.5 text-sm flex items-center justify-between transition-colors ${
                  activeList === name
                    ? 'bg-[#EFF6FF] dark:bg-[#193F7A]/60 text-[#1D4ED8] dark:text-[#F3C64F] font-medium'
                    : 'text-[#0F2442] dark:text-slate-300 hover:bg-[#F6F8FC] dark:hover:bg-[#162947]'
                }`}
              >
                <span className="truncate">{name}</span>
                <span className="font-mono text-xs text-[#5B6B84]">
                  {items.filter((i) => i.listName === name).length}
                </span>
              </button>
            ))}
          </div>
          {isAdmin && (
            <form
              className="p-3 border-t border-[#DCE5F2] dark:border-[#1E3356] flex gap-2"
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
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
              >
                Create
              </button>
            </form>
          )}
        </div>

        <div className="md:col-span-2 bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#DCE5F2] dark:border-[#1E3356] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#0F2442] dark:text-white">
              {activeList || 'Select a category'}
            </span>
            <span className="text-xs font-mono text-[#5B6B84]">{visibleItems.length} options</span>
          </div>
          <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356] flex-1 max-h-96 overflow-y-auto">
            {visibleItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#5B6B84]">
                No options in this category yet.
              </div>
            ) : (
              visibleItems.map((it) => (
                <div
                  key={it.id}
                  className="px-4 py-2.5 flex items-center justify-between text-sm text-[#0F2442] dark:text-slate-200"
                >
                  <span>{it.listItem}</span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeleteItem(it)}
                      className="p-1 text-[#5B6B84] hover:text-[#D94848]"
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
              className="p-3 border-t border-[#DCE5F2] dark:border-[#1E3356] flex gap-2"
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
                className="flex-1 px-3 py-1.5 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={saving || !newItemVal.trim()}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#F3C64F]" />
                Add Option
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── User Management & Access Approvals ───────────────────────────────────────

export function UserManagementView({
  users,
  accessRequests,
  currentUid,
  onUpdateMember,
  onApproveRequest,
  onRejectRequest,
}: {
  users: UserDirectoryEntry[];
  accessRequests: AccessRequest[];
  currentUid: string;
  onUpdateMember: (
    target: UserDirectoryEntry,
    role: UserRole,
    status: 'Active' | 'Suspended'
  ) => Promise<void>;
  onApproveRequest: (req: AccessRequest, role: UserRole) => Promise<void>;
  onRejectRequest: (uid: string) => Promise<void>;
}) {
  const pending = accessRequests.filter((r) => r.status === 'Pending');

  return (
    <div className="space-y-6">
      {pending.length > 0 && (
        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE5F2] dark:border-[#1E3356]">
            <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
              Pending Workspace Access Requests ({pending.length})
            </h3>
          </div>
          <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
            {pending.map((req) => (
              <div
                key={req.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-sm"
              >
                <div>
                  <div className="font-medium text-[#0F2442] dark:text-slate-100">
                    {req.displayName} · <span className="font-mono text-xs">{req.email}</span>
                  </div>
                  <div className="text-xs text-[#5B6B84] dark:text-slate-400">
                    Requested {req.requestedRole} {req.note ? `— ${req.note}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApproveRequest(req, req.requestedRole)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5 text-[#F3C64F]" />
                    Approve as {req.requestedRole}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectRequest(req.uid)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#D94848] dark:text-[#FCA5A5] border border-[#FCA5A5] dark:border-[#F06262]/40 hover:bg-[#FEF2F2] dark:hover:bg-[#F06262]/15 rounded-md whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DCE5F2] dark:border-[#1E3356]">
          <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
            Workspace Directory ({users.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F6F8FC] dark:bg-[#0A1526] border-b border-[#DCE5F2] dark:border-[#1E3356] text-xs text-[#5B6B84] dark:text-slate-400">
                <th className="px-4 py-2.5 font-semibold">User</th>
                <th className="px-4 py-2.5 font-semibold">UID</th>
                <th className="px-4 py-2.5 font-semibold">Role</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Access Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
              {users.map((u) => {
                const isSelf = u.uid === currentUid;
                return (
                  <tr key={u.id} className="h-11">
                    <td className="px-4 py-2 font-medium text-[#0F2442] dark:text-slate-100">
                      {u.displayName} {isSelf ? '(You)' : ''}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-[#5B6B84]">
                      {u.uid.slice(0, 12)}...
                    </td>
                    <td className="px-4 py-2">
                      <select
                        disabled={isSelf}
                        value={u.role}
                        onChange={(e) =>
                          onUpdateMember(u, e.target.value as UserRole, u.status)
                        }
                        className="px-2 py-1 text-xs bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-200 disabled:opacity-60"
                      >
                        <option value="Admin">Admin</option>
                        <option value="Manager">Manager</option>
                        <option value="Operator">Operator</option>
                        <option value="User">User</option>
                      </select>
                    </td>
                    <td className="px-4 py-2">
                      <StatusText value={u.status} />
                    </td>
                    <td className="px-4 py-2 text-right">
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMember(
                              u,
                              u.role,
                              u.status === 'Active' ? 'Suspended' : 'Active'
                            )
                          }
                          className="px-2.5 py-1 text-xs font-medium border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-300 hover:bg-[#F6F8FC] dark:hover:bg-[#162947]"
                        >
                          {u.status === 'Active' ? 'Suspend' : 'Activate'}
                        </button>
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

export function CompanySettingsView({
  company,
  isAdmin,
  onSave,
}: {
  company: CompanyProfile | null;
  isAdmin: boolean;
  onSave: (profile: CompanyProfile) => Promise<void>;
}) {
  const [form, setForm] = useState<CompanyProfile>({
    name: company?.name || 'Manufacturing Operations',
    address: company?.address || '',
    city: company?.city || '',
    state: company?.state || '',
    country: company?.country || '',
    postalCode: company?.postalCode || '',
    phone: company?.phone || '',
    currency: company?.currency || '₦',
    logoDataUrl: company?.logoDataUrl || '',
  });
  const [saving, setSaving] = useState(false);
  const [logoError, setLogoError] = useState('');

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
      className="max-w-2xl bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-6 space-y-5"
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
          <div className="w-24 h-24 rounded-xl border border-dashed border-[#DCE5F2] dark:border-[#1E3356] bg-[#F6F8FC] dark:bg-[#0A1526] flex items-center justify-center overflow-hidden">
            {form.logoDataUrl && isValidImageDataUrl(form.logoDataUrl) ? (
              <img
                src={form.logoDataUrl}
                alt="Company Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain p-1"
              />
            ) : (
              <span className="text-xs text-[#5B6B84] text-center px-2">No logo</span>
            )}
          </div>
          {isAdmin && (
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0F2442] dark:text-slate-300 border border-[#DCE5F2] dark:border-[#1E3356] rounded-md cursor-pointer hover:bg-[#FEF9E7] dark:hover:bg-[#162947]">
              <Upload className="w-3.5 h-3.5 text-[#D49A1A]" />
              <span>Upload Logo</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleLogoFile(e.target.files?.[0])}
              />
            </label>
          )}
          {logoError && <p className="text-xs text-[#D94848]">{logoError}</p>}
        </div>

        <div className="flex-1 min-w-60 space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#5B6B84] dark:text-slate-400 mb-1">
              Company Name
            </label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5B6B84] dark:text-slate-400 mb-1">
                Phone
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5B6B84] dark:text-slate-400 mb-1">
                Currency Symbol
              </label>
              <select
                disabled={!isAdmin}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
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
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#5B6B84] dark:text-slate-400 mb-1">
            Street Address
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B84] dark:text-slate-400 mb-1">
            City
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B84] dark:text-slate-400 mb-1">
            State / Province
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.state}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B84] dark:text-slate-400 mb-1">
            Country
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#5B6B84] dark:text-slate-400 mb-1">
            Postal Code
          </label>
          <input
            type="text"
            disabled={!isAdmin}
            value={form.postalCode}
            onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
          />
        </div>
      </div>

      {isAdmin && (
        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-md whitespace-nowrap"
          >
            {saving ? 'Saving Profile...' : 'Save Company Profile'}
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
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-52 max-w-sm">
            <Search className="w-4 h-4 text-[#5B6B84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor, entity, summary..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md"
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
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-[#F3C64F]" />
          Download JSON Snapshot
        </button>
      </div>

      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F6F8FC] dark:bg-[#0A1526] border-b border-[#DCE5F2] dark:border-[#1E3356] text-xs text-[#5B6B84] dark:text-slate-400">
                <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                <th className="px-4 py-2.5 font-semibold">Actor</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
                <th className="px-4 py-2.5 font-semibold">Entity</th>
                <th className="px-4 py-2.5 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-[#5B6B84]">
                    No audit events match your filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((l) => (
                  <tr key={l.id} className="h-10">
                    <td className="px-4 py-2 font-mono text-xs text-[#5B6B84] whitespace-nowrap">
                      {l.createdAt ? l.createdAt.toDate().toLocaleString() : 'Just now'}
                    </td>
                    <td className="px-4 py-2 text-xs font-medium text-[#0F2442] dark:text-slate-100 whitespace-nowrap">
                      {l.actorName}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-[#1D4ED8] dark:text-[#60A5FA] whitespace-nowrap">
                      {l.action}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#5B6B84] dark:text-slate-400 whitespace-nowrap">
                      {l.entityType}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#0F2442] dark:text-slate-300">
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
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-[#0F2442] dark:text-white">
            Workspace Backup &amp; Snapshot Archive
          </h2>
          <p className="text-xs text-[#5B6B84] dark:text-slate-400 leading-relaxed">
            Export an encrypted-transport JSON snapshot of all Firestore operational collections for offline archiving, compliance audits, or migration verification.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackupJson}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
        >
          <Download className="w-4 h-4 text-[#F3C64F]" />
          Download Full JSON Snapshot
        </button>
      </div>

      {/* Live Firestore Record Inventory */}
      <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#D49A1A]" />
          <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
            Live Firestore Collection Summary
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {liveCounts.map((c) => (
            <div
              key={c.label}
              className="p-3 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-lg"
            >
              <div className="text-[11px] text-[#5B6B84] dark:text-slate-400">{c.label}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-[#0F2442] dark:text-white mt-0.5">
                {c.count.toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Safe Read-Only Snapshot Verifier */}
      <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
              Snapshot Integrity Inspector
            </h3>
            <p className="text-xs text-[#5B6B84] dark:text-slate-400">
              Select a previously downloaded JSON backup file locally to verify collection counts and timestamp.
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2442] dark:text-slate-200 border border-[#DCE5F2] dark:border-[#1E3356] hover:bg-[#FEF9E7] dark:hover:bg-[#162947] rounded-md cursor-pointer">
            <FileJson className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Inspect JSON File
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => handleInspectFile(e.target.files?.[0])}
            />
          </label>
        </div>

        {inspectError && <p className="text-xs text-[#D94848]">{inspectError}</p>}

        {inspectResult && (
          <div className="border-t border-[#DCE5F2] dark:border-[#1E3356] pt-4 space-y-3">
            <div className="text-xs text-[#5B6B84] font-mono">
              File: <strong className="text-[#0F2442] dark:text-white">{inspectResult.fileName}</strong> · Exported: {inspectResult.exportedAt}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {inspectResult.counts.map((c) => (
                <div
                  key={c.label}
                  className="p-2.5 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md"
                >
                  <div className="text-[10px] text-[#5B6B84] truncate">{c.label}</div>
                  <div className="text-sm font-bold font-mono text-[#1D4ED8] dark:text-[#60A5FA]">{c.count}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
