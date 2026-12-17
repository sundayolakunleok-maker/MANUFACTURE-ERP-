import type { Timestamp } from 'firebase/firestore';

export type UserRole =
  | 'Superadmin'
  | 'Admin'
  | 'FinanceOfficer'
  | 'WarehouseOfficer'
  | 'SalesOfficer'
  | 'Manager'
  | 'Operator'
  | 'QC'
  | 'User';
export type MemberStatus = 'Active' | 'Suspended';
export type MachineStatus = 'Active' | 'Under Maintenance' | 'Inactive' | 'Decommissioned';
export type ItemType = 'RAW' | 'WIP' | 'FINISHED' | 'CONSUMABLE';
export type InventoryTxType = 'IN' | 'OUT' | 'ADJUST';
export type InventoryRefType =
  | 'MANUAL'
  | 'PURCHASE'
  | 'PRODUCTION'
  | 'ADJUSTMENT'
  | 'SALE'
  | 'REFUND';
export type ProductionStatus = 'Pending' | 'In Progress' | 'Completed' | 'On Hold' | 'Cancelled';
export type ExpenseStatus = 'Pending' | 'Approved' | 'Rejected' | 'Paid';
export type QCStatus = 'Pass' | 'Fail';
export type MaintenanceType = 'Preventive' | 'Corrective' | 'Calibration' | 'Inspection';

export type WorkflowStatus =
  | 'Draft'
  | 'Submitted'
  | 'Pending Approval'
  | 'Returned for Correction'
  | 'Approved'
  | 'Rejected'
  | 'Processing'
  | 'Completed'
  | 'Cancelled';

export type CustomerStatus = 'Active' | 'Inactive' | 'Suspended';
export type PaymentStatus =
  | 'Paid'
  | 'Partially Paid'
  | 'Unpaid'
  | 'Overdue'
  | 'Refunded'
  | 'Reversed';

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
  // ADMINISTRATION (including Customer, Sales & Approval Governance)
  | 'customers'
  | 'sales-orders'
  | 'sales-receipts'
  | 'customer-statements'
  | 'customer-payments'
  | 'goods-release'
  | 'payment-approvals'
  | 'expense-approvals'
  | 'purchase-approvals'
  | 'executive-approvals'
  | 'approval-logs'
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
  requestedRole:
    | 'Admin'
    | 'FinanceOfficer'
    | 'WarehouseOfficer'
    | 'SalesOfficer'
    | 'Manager'
    | 'Operator'
    | 'QC'
    | 'User';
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
  email?: string;
  website?: string;
  currency: string;
  logoDataUrl: string;
  allowBackorders?: boolean;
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
  workflowStatus?: WorkflowStatus;
  businessReason?: string;
  supportingRef?: string;
  submittedByUid?: string;
  submittedByName?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewComment?: string;
  executedRef?: string;
  executedDate?: string;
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
  action:
    | 'CREATE'
    | 'UPDATE'
    | 'DELETE'
    | 'STOCK_IN'
    | 'STOCK_OUT'
    | 'SEED'
    | 'BACKUP'
    | 'ROLE_CHANGE'
    | 'APPROVE'
    | 'REJECT'
    | 'RETURN'
    | 'EXECUTE'
    | 'REVERSAL';
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: Timestamp;
}

// ─── Customer, Sales, Receipts & Approval Control Entities ──────────────────

export interface Customer {
  id: string;
  workspaceId: string;
  ownerId: string;
  customerCode: string;
  name: string;
  category: string;
  dateRegistered: string;
  creditLimit: number;
  openingBalance: number;
  totalPurchases: number;
  totalPaid: number;
  outstandingBalance: number;
  orderCount: number;
  lastPurchaseDate: string;
  status: CustomerStatus;
  notes: string;
  // Loaded from isolated PII subcollection customers/{id}/private/contact
  phone?: string;
  email?: string;
  address?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SaleLineItem {
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  lineTotal: number;
}

export interface SaleItemRecord extends SaleLineItem {
  id: string;
  workspaceId: string;
  ownerId: string;
  saleId: string;
  invoiceNo: string;
  customerId: string;
  saleDate: string;
}

export interface SalesOrder {
  id: string;
  workspaceId: string;
  ownerId: string;
  invoiceNo: string;
  receiptNo: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  saleDate: string;
  dueDate: string;
  transactionType: 'Full Payment' | 'Part Payment' | 'Credit Sale';
  paymentMethod: string;
  totalQuantity: number;
  subtotal: number;
  discountTotal: number;
  taxRate: number;
  taxTotal: number;
  grandTotal: number;
  amountPaid: number;
  pendingPaymentAmount: number;
  outstandingAmount: number;
  paymentStatus: PaymentStatus;
  releaseStatus: 'Not Requested' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Released';
  creditExceptionRequired: boolean;
  creditExceptionApproved: boolean;
  processedByUid: string;
  processedByName: string;
  notes: string;
  idempotencyKey: string;
  items: SaleLineItem[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InvoiceRecord {
  id: string;
  workspaceId: string;
  ownerId: string;
  invoiceNo: string;
  saleId: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  issueDate: string;
  dueDate: string;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  status: PaymentStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CustomerPayment {
  id: string;
  workspaceId: string;
  ownerId: string;
  paymentRef: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  saleId: string;
  invoiceNo: string;
  amount: number;
  paymentMethod: 'Cash' | 'Bank Transfer' | 'POS' | 'Mobile Payment' | 'Other';
  paymentDate: string;
  bankReference: string;
  evidenceNote: string;
  notes: string;
  status: WorkflowStatus;
  submittedByUid: string;
  submittedByName: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewComment?: string;
  receiptId?: string;
  receiptNo?: string;
  idempotencyKey: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReceiptRecord {
  id: string;
  workspaceId: string;
  ownerId: string;
  receiptNo: string;
  invoiceNo: string;
  documentKind: 'INVOICE' | 'SALES_RECEIPT' | 'PAYMENT_RECEIPT';
  saleId: string;
  paymentId: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  transactionDateTime: string;
  paymentMethod: string;
  processedByName: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  amountPaid: number;
  previousBalance: number;
  remainingBalance: number;
  paymentStatus: PaymentStatus;
  items: SaleLineItem[];
  reprintCount: number;
  notes: string;
  createdAt?: Timestamp;
}

export interface CustomerLedgerEntry {
  id: string;
  workspaceId: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  entryDate: string;
  entryType: 'OPENING' | 'SALE' | 'PAYMENT' | 'REFUND' | 'REVERSAL' | 'ADJUSTMENT';
  description: string;
  referenceType: string;
  referenceId: string;
  referenceNo: string;
  debit: number;
  credit: number;
  balanceAfter: number;
  actorUid: string;
  actorName: string;
  createdAt?: Timestamp;
}

export interface GoodsReleaseRequest {
  id: string;
  workspaceId: string;
  ownerId: string;
  releaseNo: string;
  saleId: string;
  invoiceNo: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  items: SaleLineItem[];
  totalOrderValue: number;
  amountPaid: number;
  outstandingBalance: number;
  reason: string;
  requestedReleaseDate: string;
  creditExceptionRequested: boolean;
  creditExceptionApproved: boolean;
  status: WorkflowStatus;
  stockDeducted: boolean;
  submittedByUid: string;
  submittedByName: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewComment?: string;
  dispatchedByUid?: string;
  dispatchedByName?: string;
  dispatchedAtIso?: string;
  dispatchNotes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OutgoingPaymentRequest {
  id: string;
  workspaceId: string;
  ownerId: string;
  requestNo: string;
  beneficiaryName: string;
  beneficiaryAccount: string;
  paymentCategory: 'Supplier' | 'Contractor' | 'Staff' | 'Operational' | 'Refund' | 'Other';
  paymentPurpose: string;
  relatedRefType: 'PURCHASE' | 'EXPENSE' | 'REFUND' | 'GENERAL';
  relatedRefId: string;
  relatedRefNo: string;
  amount: number;
  paymentMethod: 'Bank Transfer' | 'Cash' | 'Cheque' | 'POS' | 'Other';
  requestedDate: string;
  supportingRef: string;
  department: string;
  status: WorkflowStatus;
  submittedByUid: string;
  submittedByName: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewComment?: string;
  executedRef?: string;
  executedDate?: string;
  executedByUid?: string;
  executedByName?: string;
  executionNotes?: string;
  idempotencyKey: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PurchaseRequestRecord {
  id: string;
  workspaceId: string;
  ownerId: string;
  requestNo: string;
  supplierId: string;
  supplierName: string;
  itemId: string;
  sku: string;
  itemName: string;
  quantity: number;
  currentStockLevel: number;
  unitCost: number;
  totalCost: number;
  deliveryTerms: string;
  expectedDeliveryDate: string;
  reasonForPurchase: string;
  supportingQuoteRef: string;
  department: string;
  status: WorkflowStatus;
  convertedPoId?: string;
  convertedPoNumber?: string;
  submittedByUid: string;
  submittedByName: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewComment?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RefundRequest {
  id: string;
  workspaceId: string;
  ownerId: string;
  refundNo: string;
  saleId: string;
  invoiceNo: string;
  customerId: string;
  customerName: string;
  refundType: 'REFUND' | 'REVERSAL';
  amount: number;
  restoreStock: boolean;
  reason: string;
  status: WorkflowStatus;
  submittedByUid: string;
  submittedByName: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewComment?: string;
  stockRestored: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ApprovalAuditLog {
  id: string;
  workspaceId: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  action: 'SUBMIT' | 'APPROVE' | 'REJECT' | 'RETURN' | 'EXECUTE' | 'DISPATCH' | 'RESUBMIT' | 'REVERSAL';
  requestType: 'GOODS_RELEASE' | 'INCOMING_PAYMENT' | 'OUTGOING_PAYMENT' | 'EXPENSE' | 'PURCHASE_REQUEST' | 'REFUND' | 'SALE';
  requestId: string;
  requestRef: string;
  amount: number;
  comment: string;
  createdAt?: Timestamp;
}

export type PaymentMethodType = CustomerPayment['paymentMethod'];

export type ApprovalRequestType = ApprovalAuditLog['requestType'];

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
  // Customer, Sales & Approval Collections
  customers: Customer[];
  salesOrders: SalesOrder[];
  saleItems: SaleItemRecord[];
  invoices: InvoiceRecord[];
  customerPayments: CustomerPayment[];
  receipts: ReceiptRecord[];
  customerLedger: CustomerLedgerEntry[];
  goodsReleases: GoodsReleaseRequest[];
  outgoingPayments: OutgoingPaymentRequest[];
  purchaseRequests: PurchaseRequestRecord[];
  refundRequests: RefundRequest[];
  approvalAuditLogs: ApprovalAuditLog[];
}
