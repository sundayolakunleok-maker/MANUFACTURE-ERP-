import type { ModuleKey, UserRole } from '../types/erp';

export const ALL_USER_ROLES: UserRole[] = [
  'Superadmin',
  'Admin',
  'FinanceOfficer',
  'WarehouseOfficer',
  'SalesOfficer',
  'Manager',
  'Operator',
  'QC',
  'User',
];

export const PLANT_DEPARTMENTS = [
  'Executive',
  'Administration',
  'Sales & Commercial',
  'Finance & Accounts',
  'Warehouse & Logistics',
  'Production',
  'Quality Control',
  'Inventory & Logistics',
  'Maintenance',
] as const;

export const DEFAULT_DEPARTMENT_BY_ROLE: Record<UserRole, string> = {
  Superadmin: 'Executive',
  Admin: 'Administration',
  FinanceOfficer: 'Finance & Accounts',
  WarehouseOfficer: 'Warehouse & Logistics',
  SalesOfficer: 'Sales & Commercial',
  Manager: 'Production',
  Operator: 'Production',
  QC: 'Quality Control',
  User: 'Production',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  Superadmin: 'Executive Director (Superadmin)',
  Admin: 'Head of Administration (Admin)',
  FinanceOfficer: 'Accountant / Finance Officer',
  WarehouseOfficer: 'Storekeeper / Warehouse Officer',
  SalesOfficer: 'Sales Officer',
  Manager: 'Production Manager',
  Operator: 'Shop-Floor Operator',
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

export function isExecutiveDirectorRole(role?: UserRole | null): boolean {
  return role === 'Superadmin';
}

export function isAdminRole(role?: UserRole | null): boolean {
  return role === 'Superadmin' || role === 'Admin';
}

export function isCommercialOrAdminRole(role?: UserRole | null): boolean {
  return (
    role === 'Superadmin' ||
    role === 'Admin' ||
    role === 'FinanceOfficer' ||
    role === 'WarehouseOfficer' ||
    role === 'SalesOfficer'
  );
}

const MODULE_ACCESS_BY_ROLE: Record<UserRole, ReadonlySet<ModuleKey> | 'ALL'> = {
  Superadmin: 'ALL',
  Admin: new Set<ModuleKey>([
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
    // Admin governance modules (all except Executive Director approval decision console if desired, or view-only tracking + submitter)
    'customers',
    'sales-orders',
    'sales-receipts',
    'customer-statements',
    'customer-payments',
    'goods-release',
    'payment-approvals',
    'expense-approvals',
    'purchase-approvals',
    'approval-logs',
    'users',
    'company',
    'manage-list',
    'audit-logs',
    'backup-recovery',
  ]),
  FinanceOfficer: new Set<ModuleKey>([
    'dashboard',
    'financial-reports',
    'expenses',
    'purchases',
    'operational-reports',
    'export-centre',
    'customers',
    'sales-orders',
    'sales-receipts',
    'customer-statements',
    'customer-payments',
    'payment-approvals',
    'expense-approvals',
    'purchase-approvals',
    'approval-logs',
  ]),
  WarehouseOfficer: new Set<ModuleKey>([
    'dashboard',
    'inventory-management',
    'inventory',
    'items',
    'purchases',
    'inventory-reports',
    'operational-reports',
    'goods-release',
    'sales-orders',
  ]),
  SalesOfficer: new Set<ModuleKey>([
    'dashboard',
    'items',
    'inventory-management',
    'customers',
    'sales-orders',
    'sales-receipts',
    'customer-statements',
    'customer-payments',
    'goods-release',
    'financial-reports',
  ]),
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
  if (role === 'SalesOfficer') {
    return mod === 'customers' || mod === 'sales-orders' || mod === 'goods-release';
  }
  if (role === 'FinanceOfficer') {
    return (
      mod === 'customer-payments' ||
      mod === 'payment-approvals' ||
      mod === 'expense-approvals' ||
      mod === 'expenses' ||
      mod === 'purchase-approvals'
    );
  }
  if (role === 'WarehouseOfficer') {
    return mod === 'inventory' || mod === 'goods-release' || mod === 'purchases';
  }
  return false;
}

export function canDeleteRecords(role: UserRole): boolean {
  return role === 'Superadmin' || role === 'Admin';
}

export function canManageCustomersAndSales(role: UserRole): boolean {
  return (
    role === 'Superadmin' ||
    role === 'Admin' ||
    role === 'SalesOfficer' ||
    role === 'FinanceOfficer'
  );
}

export function canSubmitAdminRequests(role: UserRole): boolean {
  return (
    role === 'Superadmin' ||
    role === 'Admin' ||
    role === 'FinanceOfficer' ||
    role === 'SalesOfficer'
  );
}

export function canExecuteApprovedPayments(role: UserRole): boolean {
  return role === 'Superadmin' || role === 'FinanceOfficer' || role === 'Admin';
}

export function canDispatchApprovedGoods(role: UserRole): boolean {
  return role === 'Superadmin' || role === 'WarehouseOfficer';
}
