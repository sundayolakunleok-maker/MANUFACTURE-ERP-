import type { ModuleKey, UserRole } from '../types/erp';

export const ALL_USER_ROLES: UserRole[] = [
  'Superadmin',
  'Admin',
  'Manager',
  'Operator',
  'QC',
  'User',
];

export const PLANT_DEPARTMENTS = [
  'Executive',
  'Administration',
  'Production',
  'Quality Control',
  'Inventory & Logistics',
  'Finance',
  'Maintenance',
] as const;

export const DEFAULT_DEPARTMENT_BY_ROLE: Record<UserRole, string> = {
  Superadmin: 'Executive',
  Admin: 'Administration',
  Manager: 'Production',
  Operator: 'Production',
  QC: 'Quality Control',
  User: 'Production',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  Superadmin: 'Superadmin (Executive Director)',
  Admin: 'Admin (Admin Dept)',
  Manager: 'Manager',
  Operator: 'Operator',
  QC: 'QC Inspector',
  User: 'Standard Member',
};

export const INTERNAL_LOGIN_DOMAIN = 'erp.plant';

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '');
}

export function resolveLoginEmail(usernameOrEmail: string): string {
  const trimmed = usernameOrEmail.trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.includes('@')) return trimmed;
  const normalized = normalizeUsername(trimmed);
  return normalized ? `${normalized}@${INTERNAL_LOGIN_DOMAIN}` : '';
}

export function isInternalPlantEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${INTERNAL_LOGIN_DOMAIN}`));
}

export function isSuperadminRole(role?: UserRole | null): boolean {
  return role === 'Superadmin';
}

export function isAdminRole(role?: UserRole | null): boolean {
  return role === 'Superadmin' || role === 'Admin';
}

const MODULE_ACCESS_BY_ROLE: Record<UserRole, ReadonlySet<ModuleKey> | 'ALL'> = {
  Superadmin: 'ALL',
  Admin: 'ALL',
  Manager: new Set<ModuleKey>([
    'dashboard',
    'production-overview',
    'analytics',
    'production-orders',
    'bom',
    'inventory-management',
    'inventory',
    'quality-control',
    'items',
    'machines',
    'maintenance-history',
    'employees',
    'suppliers',
    'purchases',
    'expenses',
    'financial-reports',
    'operational-reports',
    'inventory-reports',
    'production-reports',
    'quality-reports',
    'export-centre',
  ]),
  Operator: new Set<ModuleKey>([
    'dashboard',
    'production-overview',
    'production-orders',
    'bom',
    'inventory-management',
    'inventory',
    'items',
    'machines',
    'maintenance-history',
    'operational-reports',
    'inventory-reports',
    'production-reports',
  ]),
  QC: new Set<ModuleKey>([
    'dashboard',
    'production-overview',
    'analytics',
    'production-orders',
    'bom',
    'quality-control',
    'items',
    'machines',
    'operational-reports',
    'production-reports',
    'quality-reports',
    'export-centre',
  ]),
  User: new Set<ModuleKey>([
    'dashboard',
    'production-overview',
    'inventory-management',
    'operational-reports',
  ]),
};

export function canAccessModule(role: UserRole, mod: ModuleKey): boolean {
  const allowed = MODULE_ACCESS_BY_ROLE[role];
  if (allowed === 'ALL') return true;
  return allowed.has(mod);
}

export function canMutateModule(role: UserRole, mod: ModuleKey): boolean {
  if (role === 'Superadmin' || role === 'Admin' || role === 'Manager') return true;
  if (role === 'Operator') {
    return (
      mod === 'production-orders' ||
      mod === 'inventory' ||
      mod === 'machines' ||
      mod === 'maintenance-history' ||
      mod === 'items'
    );
  }
  if (role === 'QC') {
    return mod === 'quality-control';
  }
  return false;
}

export function canDeleteRecords(role: UserRole): boolean {
  return role === 'Superadmin' || role === 'Admin';
}
