import {
  Activity,
  ArchiveRestore,
  ArrowLeftRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Cog,
  CreditCard,
  DollarSign,
  Factory,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  History,
  Layers,
  LayoutDashboard,
  ListChecks,
  Package,
  PackageCheck,
  Receipt,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import type { CrudModuleKey } from '../components/RecordModal';
import type { ModuleKey } from '../types/erp';

export interface NavItemConfig {
  key: ModuleKey;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
  superadminOnly?: boolean;
  crud?: CrudModuleKey;
}

export interface NavGroupConfig {
  id: string;
  title: string;
  items: NavItemConfig[];
}

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    id: 'workspace',
    title: 'WORKSPACE',
    items: [
      { key: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
      { key: 'production-overview', label: 'Production Overview', icon: Factory },
      { key: 'analytics', label: 'Analytics & Intelligence', icon: TrendingUp },
    ],
  },
  {
    id: 'operations',
    title: 'OPERATIONS',
    items: [
      {
        key: 'production-orders',
        label: 'Production Orders',
        icon: ClipboardList,
        crud: 'production-orders',
      },
      { key: 'bom', label: 'Bill of Materials (BOM)', icon: Layers },
      { key: 'inventory-management', label: 'Inventory Management', icon: Boxes },
      {
        key: 'inventory',
        label: 'Inventory Transactions',
        icon: ArrowLeftRight,
        crud: 'inventory',
      },
      {
        key: 'quality-control',
        label: 'Quality Control',
        icon: ShieldCheck,
        crud: 'quality-control',
      },
    ],
  },
  {
    id: 'resources',
    title: 'RESOURCES',
    items: [
      { key: 'items', label: 'Items & Materials', icon: Package, crud: 'items' },
      { key: 'machines', label: 'Machine Management', icon: Cog, crud: 'machines' },
      { key: 'maintenance-history', label: 'Maintenance History', icon: Wrench },
      { key: 'employees', label: 'Employees & Operators', icon: Users, crud: 'employees' },
      { key: 'suppliers', label: 'Suppliers', icon: Truck, crud: 'suppliers' },
    ],
  },
  {
    id: 'finance',
    title: 'FINANCE & PROCUREMENT',
    items: [
      { key: 'purchases', label: 'Purchases', icon: ShoppingCart, crud: 'purchases' },
      { key: 'expenses', label: 'Expenses', icon: DollarSign, crud: 'expenses' },
      { key: 'financial-reports', label: 'Financial Reports', icon: Wallet },
    ],
  },
  {
    id: 'reporting',
    title: 'REPORTING',
    items: [
      { key: 'operational-reports', label: 'Operational Reports', icon: Activity },
      { key: 'inventory-reports', label: 'Inventory Reports', icon: BarChart3 },
      { key: 'production-reports', label: 'Production Reports', icon: FileBarChart2 },
      { key: 'quality-reports', label: 'Quality Reports', icon: ShieldCheck },
      { key: 'export-centre', label: 'Export Centre', icon: FileSpreadsheet },
    ],
  },
  {
    id: 'administration',
    title: 'ADMIN',
    items: [
      // Commercial, Sales, Customer Accounts & Control Center
      { key: 'customers', label: 'Customer Management', icon: UserCheck },
      { key: 'sales-orders', label: 'Sales & Customer Orders', icon: ShoppingBag },
      { key: 'sales-receipts', label: 'Sales Receipts & Invoices', icon: Receipt },
      { key: 'customer-statements', label: 'Customer Account Statements', icon: ScrollText },
      { key: 'customer-payments', label: 'Customer Payments', icon: CreditCard },
      { key: 'goods-release', label: 'Goods Release Requests', icon: PackageCheck },
      { key: 'payment-approvals', label: 'Payment Approval', icon: BadgeCheck },
      { key: 'expense-approvals', label: 'Expense Approval', icon: FileText },
      { key: 'purchase-approvals', label: 'Purchase Approval', icon: ClipboardCheck },
      {
        key: 'executive-approvals',
        label: 'Executive Director Approvals',
        icon: ShieldAlert,
        superadminOnly: true,
      },
      { key: 'approval-logs', label: 'Approval History & Logs', icon: History },
      // Existing Plant Admin Controls
      { key: 'users', label: 'User Management', icon: Users, adminOnly: true },
      { key: 'company', label: 'Company Settings', icon: Building2 },
      { key: 'manage-list', label: 'Manage Lists', icon: ListChecks },
      { key: 'audit-logs', label: 'Audit Logs', icon: History, adminOnly: true },
      { key: 'backup-recovery', label: 'Backup & Recovery', icon: ArchiveRestore, adminOnly: true },
    ],
  },
];

export const MODULE_META: Record<
  ModuleKey,
  { group: string; title: string; crud?: CrudModuleKey; adminOnly?: boolean }
> = NAV_GROUPS.reduce(
  (acc, group) => {
    for (const item of group.items) {
      acc[item.key] = {
        group: group.title,
        title: item.label,
        crud: item.crud,
        adminOnly: item.adminOnly,
      };
    }
    return acc;
  },
  {} as Record<ModuleKey, { group: string; title: string; crud?: CrudModuleKey; adminOnly?: boolean }>
);

export const ALL_MODULES_FLAT = NAV_GROUPS.flatMap((g) =>
  g.items.map((it) => ({
    key: it.key,
    label: it.label,
    group: g.title,
    adminOnly: it.adminOnly,
  }))
);
