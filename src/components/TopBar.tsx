import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  ChevronDown,
  Download,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  ShieldAlert,
  Sun,
  Users,
  Wrench,
} from 'lucide-react';
import { MODULE_META } from '../lib/navigation';
import { canAccessModule, canMutateModule } from '../lib/permissions';
import type { ModuleKey, UserRole } from '../types/erp';
import type { CrudModuleKey } from './RecordModal';

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  severity: 'critical' | 'warning' | 'info';
  targetModule: ModuleKey;
}

interface TopBarProps {
  activeModule: ModuleKey;
  isAdmin: boolean;
  userRole: UserRole;
  actorName: string;
  userEmail?: string | null;
  roleLabel: string;
  darkMode: boolean;
  notifications: NotificationItem[];
  onToggleTheme: () => void;
  onOpenMobileNav: () => void;
  onOpenSearch: () => void;
  onNavigate: (mod: ModuleKey) => void;
  onQuickCreate: (mod: CrudModuleKey) => void;
  onExportActiveModule?: () => void;
  onSignOut: () => void;
}

export function TopBar({
  activeModule,
  isAdmin,
  userRole,
  actorName,
  userEmail,
  roleLabel,
  darkMode,
  notifications,
  onToggleTheme,
  onOpenMobileNav,
  onOpenSearch,
  onNavigate,
  onQuickCreate,
  onExportActiveModule,
  onSignOut,
}: TopBarProps) {
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setQuickOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const meta = MODULE_META[activeModule];
  const criticalCount = notifications.filter((n) => n.severity === 'critical').length;

  const initials = actorName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const allQuickActions: Array<{ mod: CrudModuleKey; label: string; hint: string }> = [
    { mod: 'production-orders', label: 'New Production Order', hint: 'Schedule manufacturing batch' },
    { mod: 'inventory', label: 'Post Stock Movement', hint: 'Record IN / OUT / ADJUST' },
    { mod: 'purchases', label: 'New Purchase Order', hint: 'Procure supplier material' },
    { mod: 'quality-control', label: 'Log QC Inspection', hint: 'Inspect batch & defects' },
    { mod: 'expenses', label: 'Record Operating Expense', hint: 'Log utility or plant cost' },
    { mod: 'machines', label: 'Register Machine', hint: 'Add equipment to floor' },
  ];
  const quickActions = allQuickActions.filter((act) => canMutateModule(userRole, act.mod));
  const canCreateInActive = canMutateModule(userRole, activeModule);

  return (
    <header
      ref={barRef}
      className="h-14 bg-white dark:bg-[#0D1E3A] border-b border-[#E2E8F0] dark:border-[#1E3A5F] px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30"
    >
      {/* Left: Mobile Trigger & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden p-1.5 text-[#063A7A] dark:text-blue-200 rounded-md hover:bg-[#F8FAFC] dark:hover:bg-[#0A4DA2]"
          title="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
          <span className="text-[#B8860B] dark:text-[#F9E2AF] font-semibold hidden md:inline whitespace-nowrap">
            {meta.group}
          </span>
          <span className="text-[#E2E8F0] dark:text-blue-800 hidden md:inline">/</span>
          <h1 className="font-display font-bold text-[#0F172A] dark:text-white truncate">
            {meta.title}
          </h1>
        </div>
      </div>

      {/* Right Toolbar */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-xs text-[#475569] dark:text-blue-200 bg-[#F8FAFC] dark:bg-[#07152B] hover:bg-blue-50 dark:hover:bg-[#0A4DA2] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md whitespace-nowrap transition-colors"
        >
          <Search className="w-3.5 h-3.5 text-[#0A4DA2]" />
          <span>Search plant...</span>
          <span className="font-mono text-[10px] text-[#B8860B] dark:text-[#F9E2AF] pl-1.5">Ctrl+K</span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="sm:hidden p-1.5 text-[#063A7A] dark:text-blue-200 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md hover:bg-blue-50"
          title="Global Search (Ctrl+K)"
        >
          <Search className="w-4 h-4" />
        </button>

        {meta.crud && (
          <>
            {onExportActiveModule && (
              <button
                type="button"
                onClick={onExportActiveModule}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#063A7A] dark:text-white border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#0A4DA2] rounded-md whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span className="hidden xl:inline">Export Excel</span>
              </button>
            )}
            {canCreateInActive && (
              <button
                type="button"
                onClick={() => onQuickCreate(meta.crud!)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-blue-800 rounded-md whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Add Record</span>
              </button>
            )}
          </>
        )}

        {/* Quick Action Dropdown */}
        {quickActions.length > 0 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setQuickOpen((v) => !v);
                setNotifOpen(false);
                setProfileOpen(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#063A7A] dark:text-white bg-[#FFFDF5] dark:bg-[#0A4DA2] border border-[#D4AF37]/40 hover:border-[#D4AF37] rounded-md whitespace-nowrap"
              title="Quick Create Actions"
            >
              <Plus className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#F9E2AF]" />
              <span className="hidden md:inline">Quick Action</span>
              <ChevronDown className="w-3 h-3 text-[#B8860B] dark:text-[#F9E2AF]" />
            </button>

            {quickOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg shadow-xl py-1.5 z-50">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#B8860B] dark:text-[#F9E2AF] border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
                  Create Record
                </div>
                {quickActions.map((act) => (
                  <button
                    key={act.mod}
                    type="button"
                    onClick={() => {
                      setQuickOpen(false);
                      onNavigate(act.mod);
                      onQuickCreate(act.mod);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#F8FAFC] dark:hover:bg-[#0A4DA2] transition-colors"
                  >
                    <div className="text-xs font-semibold text-[#0F172A] dark:text-white">
                      {act.label}
                    </div>
                    <div className="text-[11px] text-[#475569] dark:text-blue-200">{act.hint}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Notifications Centre */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setQuickOpen(false);
              setProfileOpen(false);
            }}
            className="relative p-1.5 text-[#063A7A] dark:text-blue-200 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#0A4DA2] rounded-md"
            title="Operational Notifications"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span
                className={`absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded text-[10px] font-mono font-bold text-white flex items-center justify-center ${
                  criticalCount > 0 ? 'bg-[#F06262]' : 'bg-[#D4AF37]'
                }`}
              >
                {notifications.length > 9 ? '9+' : notifications.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-1.5 w-80 bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg shadow-xl overflow-hidden z-50">
              <div className="px-3.5 py-2.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0F172A] dark:text-white">
                  Operational Alerts ({notifications.length})
                </span>
                {canAccessModule(userRole, 'analytics') && (
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onNavigate('analytics');
                    }}
                    className="text-[11px] font-semibold text-[#0A4DA2] dark:text-[#F9E2AF] hover:underline"
                  >
                    Open Intelligence
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
                {notifications.length === 0 ? (
                  <div className="py-8 px-4 text-center text-xs text-[#475569] dark:text-blue-200">
                    All operational thresholds are healthy.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate(n.targetModule);
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-[#F8FAFC] dark:hover:bg-[#0A4DA2] flex items-start gap-2.5 transition-colors"
                    >
                      {n.severity === 'critical' ? (
                        <ShieldAlert className="w-4 h-4 text-[#F06262] shrink-0 mt-0.5" />
                      ) : n.severity === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                      ) : (
                        <Wrench className="w-4 h-4 text-[#0A4DA2] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">
                          {n.title}
                        </div>
                        <div className="text-[11px] text-[#475569] dark:text-blue-200 line-clamp-2">
                          {n.detail}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={onToggleTheme}
          className="p-1.5 text-[#063A7A] dark:text-[#F9E2AF] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#0A4DA2] rounded-md"
          title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* User Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setQuickOpen(false);
              setNotifOpen(false);
            }}
            className="inline-flex items-center gap-2 pl-1.5 pr-2 py-1 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#0A4DA2] rounded-md"
          >
            <span className="w-6 h-6 rounded bg-[#063A7A] border border-[#D4AF37]/60 text-[#F9E2AF] text-[10px] font-bold flex items-center justify-center">
              {initials || 'OP'}
            </span>
            <span className="hidden lg:inline text-xs font-semibold text-[#0F172A] dark:text-white max-w-28 truncate">
              {actorName}
            </span>
            <ChevronDown className="w-3 h-3 text-[#475569]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-1.5 w-60 bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg shadow-xl py-1.5 z-50">
              <div className="px-3.5 py-2 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
                <div className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">
                  {actorName}
                </div>
                {userEmail && (
                  <div className="text-[11px] font-mono text-[#475569] dark:text-blue-200 truncate">
                    {userEmail}
                  </div>
                )}
                <div className="text-[11px] font-semibold text-[#B8860B] dark:text-[#F9E2AF] mt-0.5">
                  Role: {roleLabel}
                </div>
              </div>

              {canAccessModule(userRole, 'company') && (
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('company');
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-[#0F172A] dark:text-white hover:bg-[#F8FAFC] dark:hover:bg-[#0A4DA2] flex items-center gap-2"
                >
                  <Building2 className="w-3.5 h-3.5 text-[#0A4DA2]" />
                  Company Settings
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('users');
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-[#0F172A] dark:text-white hover:bg-[#F8FAFC] dark:hover:bg-[#0A4DA2] flex items-center gap-2"
                >
                  <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
                  User Management
                </button>
              )}

              <div className="border-t border-[#E2E8F0] dark:border-[#1E3A5F] mt-1 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSignOut();
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-rose-950/30 flex items-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
