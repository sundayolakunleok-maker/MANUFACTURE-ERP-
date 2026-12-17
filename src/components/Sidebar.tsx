import { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Factory,
  LogOut,
  X,
} from 'lucide-react';
import { NIGER_SANITARY_DEFAULT_PROFILE, NIGER_SANITARY_LOGO_PATH } from '../lib/companyDefaults';
import { isValidImageDataUrl } from '../lib/constraints';
import { NAV_GROUPS } from '../lib/navigation';
import { canAccessModule } from '../lib/permissions';
import type { ModuleKey, UserRole } from '../types/erp';

interface SidebarProps {
  activeModule: ModuleKey;
  collapsed: boolean;
  userRole: UserRole;
  companyName?: string;
  companyLogoDataUrl?: string;
  actorName: string;
  roleLabel: string;
  badges: Partial<Record<ModuleKey, { count: number; alert?: boolean }>>;
  onSelectModule: (mod: ModuleKey) => void;
  onToggleCollapse: () => void;
  onSignOut: () => void;
  onCloseMobile?: () => void;
}

export function Sidebar({
  activeModule,
  collapsed,
  userRole,
  companyName,
  companyLogoDataUrl,
  actorName,
  roleLabel,
  badges,
  onSelectModule,
  onToggleCollapse,
  onSignOut,
  onCloseMobile,
}: SidebarProps) {
  const [brandImgFailed, setBrandImgFailed] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const initials = actorName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`flex flex-col h-full bg-[#063A7A] text-white border-r border-[#0A4DA2] transition-[width] duration-200 select-none ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Top Brand Header */}
      <div className="h-14 px-3.5 border-b border-[#0A4DA2] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {companyLogoDataUrl && isValidImageDataUrl(companyLogoDataUrl) ? (
            <img
              src={companyLogoDataUrl}
              alt="Niger Sanitary Industry Limited"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-md object-contain bg-white p-0.5 border border-[#D4AF37]/75 shrink-0"
            />
          ) : !brandImgFailed ? (
            <img
              src={NIGER_SANITARY_LOGO_PATH}
              alt="Niger Sanitary Industry Limited"
              referrerPolicy="no-referrer"
              onError={() => setBrandImgFailed(true)}
              className="w-8 h-8 rounded-md object-contain bg-white p-0.5 border border-[#D4AF37]/75 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-md bg-[#0A4DA2] border border-[#D4AF37]/75 text-white flex items-center justify-center shrink-0">
              <Factory className="w-4 h-4 text-[#F9E2AF]" />
            </div>
          )}

          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display text-[13px] font-bold text-white truncate leading-tight">
                {companyName || NIGER_SANITARY_DEFAULT_PROFILE.name}
              </div>
              <div className="text-[10px] font-semibold text-[#F9E2AF] truncate leading-tight">
                Manufacturing ERP 2.0
              </div>
            </div>
          )}
        </div>

        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 text-blue-200 hover:text-white hover:bg-[#0A4DA2] rounded-md"
            title="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex p-1.5 text-blue-200 hover:text-white hover:bg-[#0A4DA2] rounded-md shrink-0"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Expandable 6-Group Navigation Tree */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {NAV_GROUPS.map((grp) => {
          const visibleItems = grp.items.filter(
            (it) =>
              canAccessModule(userRole, it.key) &&
              (!it.superadminOnly || userRole === 'Superadmin')
          );
          if (!visibleItems.length) return null;
          const isGroupCollapsed = Boolean(collapsedGroups[grp.id]) && !collapsed;

          return (
            <div key={grp.id} className="space-y-1">
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(grp.id)}
                  className="w-full px-2 py-1 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-blue-200/80 hover:text-[#F9E2AF] transition-colors"
                >
                  <span className="truncate">{grp.title}</span>
                  <ChevronDown
                    className={`w-3 h-3 transition-transform duration-150 ${
                      isGroupCollapsed ? '-rotate-90' : ''
                    }`}
                  />
                </button>
              ) : (
                <div className="mx-2 border-t border-[#0A4DA2] first:border-t-0 pt-1" />
              )}

              {!isGroupCollapsed && (
                <div className="space-y-0.5">
                  {visibleItems.map((it) => {
                    const Icon = it.icon;
                    const active = activeModule === it.key;
                    const badge = badges[it.key];
                    return (
                      <button
                        key={it.key}
                        type="button"
                        onClick={() => {
                          onSelectModule(it.key);
                          onCloseMobile?.();
                        }}
                        title={collapsed ? `${grp.title}: ${it.label}` : undefined}
                        className={`w-full flex items-center ${
                          collapsed ? 'justify-center px-2' : 'justify-between px-2.5'
                        } py-2 text-[12px] rounded-md transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#063A7A] font-bold shadow-xs'
                            : 'text-blue-100 hover:bg-[#0A4DA2] hover:text-white font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[#0A4DA2]' : 'text-blue-200'
                            }`}
                          />
                          {!collapsed && <span className="truncate">{it.label}</span>}
                        </span>
                        {!collapsed && badge && badge.count > 0 && (
                          <span
                            className={`font-mono tabular-nums text-[11px] shrink-0 ${
                              active
                                ? 'text-[#D4AF37] font-bold'
                                : badge.alert
                                  ? 'text-[#FCA5A5] font-bold'
                                  : 'text-[#F9E2AF]'
                            }`}
                          >
                            {badge.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Operator / Sign-Out Footer */}
      <div className="p-2.5 border-t border-[#0A4DA2] space-y-2 shrink-0">
        {!collapsed ? (
          <div className="px-2 py-1 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-[#0A4DA2] border border-[#D4AF37]/50 text-[#F9E2AF] flex items-center justify-center text-[11px] font-bold shrink-0">
              {initials || 'OP'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{actorName}</div>
              <div className="text-[11px] text-[#F9E2AF] truncate">{roleLabel}</div>
            </div>
          </div>
        ) : (
          <div
            className="w-8 h-8 mx-auto rounded-md bg-[#0A4DA2] border border-[#D4AF37]/50 text-[#F9E2AF] flex items-center justify-center text-[11px] font-bold"
            title={`${actorName} (${roleLabel})`}
          >
            {initials || 'OP'}
          </div>
        )}

        <button
          type="button"
          onClick={onSignOut}
          title={collapsed ? 'Sign out' : undefined}
          className="w-full flex items-center justify-center gap-2 px-2.5 py-1.5 text-xs font-medium text-blue-100 border border-[#0A4DA2] hover:bg-[#FCA5A5]/15 hover:text-[#FCA5A5] hover:border-[#FCA5A5]/40 rounded-md transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );
}
