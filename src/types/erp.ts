import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'Superadmin' | 'Admin' | 'Manager' | 'Operator' | 'QC' | 'User';
export type MemberStatus = 'Active' | 'Suspended';
export type MachineStatus = 'Active' | 'Under Maintenance' | 'Inactive' | 'Decommissioned';
export type ItemType = 'RAW' | 'WIP' | 'FINISHED' | 'CONSUMABLE';
export type InventoryTxType = 'IN' | 'OUT' | 'ADJUST';
export type InventoryRefType = 'MANUAL' | 'PURCHASE' | 'PRODUCTION' | 'ADJUSTMENT';
export type ProductionStatus = 'Pending' | 'In Progress' | 'Completed' | 'On Hold' | 'Cancelled';
export type ExpenseStatus = 'Pending' | 'Approved' | 'Rejected' | 'Paid';
export type QCStatus = 'Pass' | 'Fail';
export type MaintenanceType = 'Preventive' | 'Corrective' | 'Calibration' | 'Inspection';

export type ModuleKey =
  // WORKSPACE
  | 'dashboard'
  | 'production-overview'
  | 'analytics'
  // OPERATIONS
  | 'production-orders'
  | 'bom'
  | 'inventory-management'
  | 'inventory'
  | 'quality-control'
  // RESOURCES
  | 'items'
  | 'machines'
  | 'maintenance-history'
  | 'employees'
  | 'suppliers'
  // FINANCE & PROCUREMENT
  | 'purchases'
  | 'expenses'
  | 'financial-reports'
  // REPORTING
  | 'operational-reports'
  | 'inventory-reports'
  | 'production-reports'
  | 'quality-reports'
  | 'export-centre'
  // ADMINISTRATION
  | 'users'
  | 'company'
  | 'manage-list'
  | 'audit-logs'
  | 'backup-recovery';

export interface WorkspaceMember {
  id: string;
  uid: string;
  displayName: string;
  username?: string;
  role: UserRole;
  department?: string;
  status: MemberStatus;
  grantedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserDirectoryEntry {
  id: string;
  uid: string;
  displayName: string;
  username?: string;
  role: UserRole;
  status: MemberStatus;
  email?: string;
  phone?: string;
  department?: string;
  createdAt?: Timestamp;
}

export interface AccessRequest {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  requestedRole: 'Admin' | 'Manager' | 'Operator' | 'QC' | 'User';
  department?: string;
  note?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt?: Timestamp;
}

export interface CompanyProfile {
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  phone: string;
  currency: string;
  logoDataUrl: string;
  updatedBy?: string;
}

export interface ManageListItem {
  id: string;
  workspaceId: string;
  ownerId: string;
  listName: string;
  listItem: string;
}

export interface Machine {
  id: string;
  workspaceId: string;
  ownerId: string;
  machineId: string;
  machineName: string;
  type: string;
  location: string;
  capacityPerDay: number;
  status: MachineStatus;
  lastMaintenance: string;
  nextMaintenance: string;
  remark: string;
}

export interface ItemMaster {
  id: string;
  workspaceId: string;
  ownerId: string;
  sku: string;
  itemName: string;
  itemType: ItemType;
  unit: string;
  reorderLevel: number;
  standardCost: number;
  remark: string;
}

export interface InventoryTransaction {
  id: string;
  workspaceId: string;
  ownerId: string;
  itemId: string;
  itemName: string;
  unit: string;
  transactionType: InventoryTxType;
  quantity: number;
  transactionDate: string;
  referenceType: InventoryRefType;
  referenceId: string;
  remark: string;
}

export interface ProductionOrder {
  id: string;
  workspaceId: string;
  ownerId: string;
  poId: string;
  productName: string;
  productItemId: string;
  batchNo: string;
  startDate: string;
  endDate: string;
  materialsUsed: string;
  machineId: string;
  machineName: string;
  operatorId: string;
  operatorName: string;
  plannedQty: number;
  actualQty: number;
  status: ProductionStatus;
  materialsIssued: boolean;
  remark: string;
}

export interface Employee {
  id: string;
  workspaceId: string;
  ownerId: string;
  name: string;
  role: string;
  shiftTime: string;
  department: string;
  remark: string;
  email?: string;
  phone?: string;
}

export interface Supplier {
  id: string;
  workspaceId: string;
  ownerId: string;
  supplierName: string;
  company: string;
  productsSupplied: string;
  paymentTerms: string;
  email?: string;
  phone?: string;
  address?: string;
}

export interface Purchase {
  id: string;
  workspaceId: string;
  ownerId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalCost: number;
  deliveryDate: string;
  receivedToInventory: boolean;
  remark: string;
}

export interface Expense {
  id: string;
  workspaceId: string;
  ownerId: string;
  category: string;
  amount: number;
  date: string;
  description: string;
  paymentMethod: string;
  vendor: string;
  approvedBy: string;
  status: ExpenseStatus;
  department: string;
}

export interface QualityControlRecord {
  id: string;
  workspaceId: string;
  ownerId: string;
  productionOrderId: string;
  orderId: string;
  batchNo: string;
  inspectionDate: string;
  inspectedItems: string;
  inspectorName: string;
  defectType: string;
  qtyChecked: number;
  qtyDefective: number;
  qcStatus: QCStatus;
  remark: string;
}

export interface BomRecipe {
  id: string;
  workspaceId: string;
  ownerId: string;
  productItemId: string;
  productName: string;
  componentItemId: string;
  componentName: string;
  qtyPerUnit: number;
  unit: string;
  remark: string;
}

export interface MaintenanceLog {
  id: string;
  workspaceId: string;
  ownerId: string;
  machineId: string;
  machineName: string;
  maintenanceDate: string;
  maintenanceType: MaintenanceType;
  technicianName: string;
  cost: number;
  nextScheduledDate: string;
  notes: string;
}

export interface AuditLog {
  id: string;
  workspaceId: string;
  actorUid: string;
  actorName: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'STOCK_IN' | 'STOCK_OUT' | 'SEED' | 'BACKUP' | 'ROLE_CHANGE';
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: Timestamp;
}

export interface ItemStockSummary {
  item: ItemMaster;
  totalIn: number;
  totalOut: number;
  totalAdjust: number;
  onHand: number;
  avgDailyUsage30d: number;
  daysOfSupply: number | null;
  stockValue: number;
  health: 'CRITICAL' | 'LOW' | 'HEALTHY';
}

export interface DefectParetoRow {
  defectType: string;
  defectiveQty: number;
  sharePct: number;
  cumulativePct: number;
}

export interface MachineUtilizationRow {
  machine: Machine;
  totalProduced: number;
  plannedUnits: number;
  utilizationPct: number;
  maintenanceDaysLeft: number | null;
  maintenanceAlert: 'OVERDUE' | 'DUE_SOON' | 'OK' | 'UNSCHEDULED';
}

export interface PriceVarianceAlert {
  purchaseId: string;
  poNumber: string;
  itemName: string;
  supplierName: string;
  unitPrice: number;
  baselineAvgPrice: number;
  variancePct: number;
  deliveryDate: string;
}

export interface AnomalyAlert {
  id: string;
  domain: 'Expense' | 'Quality' | 'Inventory' | 'Maintenance';
  severity: 'critical' | 'warning';
  title: string;
  detail: string;
  metric: string;
}

export interface ErpDataset {
  company: CompanyProfile | null;
  manageLists: ManageListItem[];
  machines: Machine[];
  items: ItemMaster[];
  inventoryTransactions: InventoryTransaction[];
  productionOrders: ProductionOrder[];
  employees: Employee[];
  suppliers: Supplier[];
  purchases: Purchase[];
  expenses: Expense[];
  qualityControl: QualityControlRecord[];
  bomRecipes: BomRecipe[];
  maintenanceLogs: MaintenanceLog[];
}
