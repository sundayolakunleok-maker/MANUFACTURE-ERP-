import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { CheckCircle2, Download, Pencil, Trash2, Wrench, X } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { AnalyticsView } from './components/AnalyticsView';
import {
  AuditLogsView,
  BackupRecoveryView,
  CompanySettingsView,
  ManageListsView,
  UserManagementView,
} from './components/AdminViews';
import {
  ApprovalLogsView,
  CustomerPaymentsView,
  ExecutiveApprovalsDashboardView,
  ExpenseApprovalsView,
  GoodsReleaseView,
  OutgoingPaymentsView,
  PurchaseApprovalsView,
} from './components/ApprovalWorkflowViews';
import { BomView } from './components/BomView';
import { CommandPalette } from './components/CommandPalette';
import { CustomerManagementView } from './components/CustomerManagementView';
import { CustomerStatementView } from './components/CustomerStatementView';
import { DashboardHome } from './components/DashboardHome';
import { DataTable, type ColumnDef } from './components/DataTable';
import { FinancialReportsView } from './components/FinancialReportsView';
import { InventoryOverview } from './components/InventoryOverview';
import { ProductionOverview } from './components/ProductionOverview';
import { ReceiptViewModal } from './components/ReceiptViewModal';
import { RecordDrawer, type DrawerField } from './components/RecordDrawer';
import { MaintenanceModal, RecordModal, type CrudModuleKey } from './components/RecordModal';
import { ReportsView } from './components/ReportsView';
import { SalesOrdersView } from './components/SalesOrdersView';
import { SalesReceiptsView } from './components/SalesReceiptsView';
import { Sidebar } from './components/Sidebar';
import { StatusText } from './components/StatusText';
import { TopBar, type NotificationItem } from './components/TopBar';
import { NIGER_SANITARY_DEFAULT_PROFILE } from './lib/companyDefaults';
import { formatCurrency } from './lib/constraints';
import { auth, googleProvider, testConnection } from './lib/firebase';
import { ALL_MODULES_FLAT, MODULE_META } from './lib/navigation';
import {
  canAccessModule,
  canDeleteRecords,
  canManageCustomersAndSales,
  canMutateModule,
  resolveLoginEmail,
  ROLE_LABELS,
} from './lib/permissions';
import { computeDashboardAnalytics } from './services/analyticsService';
import {
  addManageListItem,
  appendAuditLog,
  approveOrUpdateMemberRole,
  bootstrapSessionUser,
  changeOwnPassword,
  completeOrderWithBomStock,
  deleteEntityRecord,
  ensureDefaultListsForAdmin,
  loadAdminDirectory,
  loadErpDataset,
  logMachineMaintenance,
  provisionWorkerWithPassword,
  receivePurchaseToStock,
  recordInventoryTransaction,
  rejectAccessRequest,
  removeManageListItem,
  removeWorkspaceMember,
  saveBomRecipe,
  saveCompanyProfile,
  saveEmployee,
  saveExpense,
  saveItem,
  saveMachine,
  saveProductionOrder,
  savePurchase,
  saveQualityControl,
  saveSupplier,
  seedSampleManufacturingData,
  sendWorkerPasswordReset,
  submitAccessRequest,
} from './services/erpService';
import {
  convertApprovedPurchaseRequestToPo,
  createSaleOrder,
  dispatchApprovedGoodsRelease,
  executeApprovedOutgoingPayment,
  incrementReceiptReprint,
  payApprovedExpense,
  resubmitReturnedCustomerPayment,
  reviewCustomerPayment,
  reviewExpenseWorkflowRequest,
  reviewGoodsReleaseRequest,
  reviewOutgoingPaymentRequest,
  reviewPurchaseRequest,
  reviewRefundRequest,
  saveCustomer,
  submitCustomerPaymentRequest,
  submitExpenseWorkflowRequest,
  submitGoodsReleaseRequest,
  submitOutgoingPaymentRequest,
  submitPurchaseRequest,
  submitRefundRequest,
  type CustomerFormInput,
} from './services/salesFinanceService';
import { downloadPlantBackupJson, exportRowsToExcel } from './services/excelService';
import type {
  AccessRequest,
  AuditLog,
  CompanyProfile,
  Employee,
  ErpDataset,
  Expense,
  InventoryTransaction,
  ItemMaster,
  Machine,
  MaintenanceLog,
  MaintenanceType,
  ModuleKey,
  ProductionOrder,
  Purchase,
  QualityControlRecord,
  ReceiptRecord,
  Supplier,
  UserDirectoryEntry,
  UserRole,
  WorkspaceMember,
} from './types/erp';

const EMPTY_DATASET: ErpDataset = {
  company: null,
  manageLists: [],
  machines: [],
  items: [],
  inventoryTransactions: [],
  productionOrders: [],
  employees: [],
  suppliers: [],
  purchases: [],
  expenses: [],
  qualityControl: [],
  bomRecipes: [],
  maintenanceLogs: [],
  customers: [],
  salesOrders: [],
  saleItems: [],
  invoices: [],
  customerPayments: [],
  receipts: [],
  customerLedger: [],
  goodsReleases: [],
  outgoingPayments: [],
  purchaseRequests: [],
  refundRequests: [],
  approvalAuditLogs: [],
};

interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [member, setMember] = useState<WorkspaceMember | null>(null);
  const [accessRequest, setAccessRequest] = useState<AccessRequest | null>(null);

  const [dataset, setDataset] = useState<ErpDataset>(EMPTY_DATASET);
  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [adminUsers, setAdminUsers] = useState<UserDirectoryEntry[]>([]);
  const [pendingRequests, setPendingRequests] = useState<AccessRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('erp_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('erp_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [modalModule, setModalModule] = useState<CrudModuleKey>('production-orders');
  const [editingRecord, setEditingRecord] = useState<Record<string, unknown> | null>(null);
  const [maintTarget, setMaintTarget] = useState<{ id: string; machineName: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    col: string;
    id: string;
    label: string;
  } | null>(null);
  const [drawerData, setDrawerData] = useState<{
    title: string;
    subtitle?: string;
    fields: DrawerField[];
    editMod?: CrudModuleKey;
    rawRow?: Record<string, unknown>;
    lockEdit?: boolean;
  } | null>(null);
  const [activeReceiptModal, setActiveReceiptModal] = useState<ReceiptRecord | null>(null);
  const [preselectedSaleCustomerId, setPreselectedSaleCustomerId] = useState<string | null>(null);
  const [preselectedPaymentTarget, setPreselectedPaymentTarget] = useState<{
    customerId: string;
    saleId?: string;
  } | null>(null);
  const [preselectedStatementCustomerId, setPreselectedStatementCustomerId] = useState<string | null>(
    null
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('erp_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage error
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem('erp_sidebar_collapsed', String(sidebarCollapsed));
    } catch {
      // ignore storage error
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshData = useCallback(async (uid: string, adminFlag: boolean) => {
    setDataLoading(true);
    try {
      let ds = await loadErpDataset();
      const needsListSeed = adminFlag && ds.manageLists.length === 0;
      const needsCompanySeed =
        adminFlag &&
        (!ds.company ||
          ((ds.company.name === 'Precision Industrial Works Ltd.' ||
            ds.company.name === 'Manufacturing Operations') &&
            !ds.company.logoDataUrl));

      if (needsListSeed) {
        await ensureDefaultListsForAdmin(uid, ds.manageLists);
      }
      if (needsCompanySeed) {
        await saveCompanyProfile(uid, NIGER_SANITARY_DEFAULT_PROFILE);
      }
      if (needsListSeed || needsCompanySeed) {
        ds = await loadErpDataset();
      }
      setDataset(ds);
      if (adminFlag) {
        const dir = await loadAdminDirectory();
        setAdminUsers(dir.users);
        setPendingRequests(dir.accessRequests);
        setAuditLogs(dir.auditLogs);
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setAuthorized(false);
        setIsAdmin(false);
        setIsSuperadmin(false);
        setMember(null);
        setAccessRequest(null);
        setDataset(EMPTY_DATASET);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const res = await bootstrapSessionUser(firebaseUser);
        setAuthorized(res.authorized);
        setIsAdmin(res.isAdmin);
        setIsSuperadmin(res.isSuperadmin);
        setMember(res.member);
        setAccessRequest(res.accessRequest);
        if (res.authorized) {
          await refreshData(firebaseUser.uid, res.isAdmin);
        }
      } catch (err) {
        console.error('Session initialization failed:', err);
        notify(
          err instanceof Error && !err.message.startsWith('{')
            ? err.message
            : 'Unable to load workspace data. Please check permissions or refresh.',
          'error'
        );
      } finally {
        setAuthLoading(false);
      }
    });
    return unsub;
  }, [refreshData, notify]);

  const userRole: UserRole = isSuperadmin
    ? 'Superadmin'
    : isAdmin
      ? 'Admin'
      : member?.role || 'User';

  useEffect(() => {
    if (authorized && !canAccessModule(userRole, activeModule)) {
      setActiveModule('dashboard');
    }
  }, [authorized, userRole, activeModule]);

  const analytics = useMemo(() => computeDashboardAnalytics(dataset), [dataset]);
  const currency = dataset.company?.currency || '₦';
  const actorName = member?.displayName || user?.displayName || user?.email || 'User';
  const roleLabel = `${ROLE_LABELS[userRole] || userRole}${member?.department ? ` · ${member.department}` : ''}`;
  const isPasswordSession = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );

  const stockByItemId = useMemo(() => {
    const m = new Map<string, (typeof analytics.stockSummaries)[number]>();
    for (const s of analytics.stockSummaries) m.set(s.item.id, s);
    return m;
  }, [analytics.stockSummaries]);

  const currentStockMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of analytics.stockSummaries) m.set(s.item.id, s.onHand);
    return m;
  }, [analytics.stockSummaries]);

  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];
    for (const a of analytics.anomalies) {
      items.push({
        id: a.id,
        title: a.title,
        detail: a.detail,
        severity: a.severity,
        targetModule:
          a.domain === 'Inventory'
            ? 'inventory-management'
            : a.domain === 'Maintenance'
              ? 'machines'
              : a.domain === 'Quality'
                ? 'quality-control'
                : 'expenses',
      });
    }
    const pendingReqs = pendingRequests.filter((r) => r.status === 'Pending');
    if (isAdmin && pendingReqs.length > 0) {
      items.unshift({
        id: 'pending-access-reqs',
        title: `${pendingReqs.length} Pending Access Request${pendingReqs.length > 1 ? 's' : ''}`,
        detail: `Workspace approval requested by ${pendingReqs.map((r) => r.displayName).join(', ')}`,
        severity: 'info',
        targetModule: 'users',
      });
    }
    if (analytics.pendingQcOrders.length > 0) {
      items.push({
        id: 'pending-qc-batches',
        title: `${analytics.pendingQcOrders.length} Batches Awaiting QC`,
        detail: `Production orders without logged QC inspection (${analytics.pendingQcOrders
          .map((o) => o.poId)
          .join(', ')})`,
        severity: 'info',
        targetModule: 'quality-control',
      });
    }
    return items.slice(0, 12);
  }, [analytics.anomalies, analytics.pendingQcOrders, pendingRequests, isAdmin]);

  const openCreateModal = (mod: CrudModuleKey) => {
    if (!canMutateModule(userRole, mod)) {
      notify('Your role has read-only access to this module.', 'info');
      return;
    }
    setModalModule(mod);
    setEditingRecord(null);
    setModalOpen(true);
  };

  const openEditModal = (mod: CrudModuleKey, row: Record<string, unknown>) => {
    if (!canMutateModule(userRole, mod)) {
      notify('Your role has read-only access to this module.', 'info');
      return;
    }
    setModalModule(mod);
    setEditingRecord(row);
    setModalOpen(true);
  };

  const handleSaveCrud = async (
    mod: CrudModuleKey,
    payload: Record<string, unknown>,
    editId?: string
  ) => {
    if (!user) return;
    const uid = user.uid;
    switch (mod) {
      case 'production-orders':
        await saveProductionOrder(
          uid,
          actorName,
          payload as unknown as Omit<ProductionOrder, 'id' | 'workspaceId' | 'ownerId'>,
          editId
        );
        break;
      case 'machines':
        await saveMachine(
          uid,
          actorName,
          payload as unknown as Omit<Machine, 'id' | 'workspaceId' | 'ownerId'>,
          editId
        );
        break;
      case 'items':
        await saveItem(
          uid,
          actorName,
          payload as unknown as Omit<ItemMaster, 'id' | 'workspaceId' | 'ownerId'>,
          editId
        );
        break;
      case 'inventory':
        await recordInventoryTransaction(
          uid,
          actorName,
          payload as unknown as Omit<InventoryTransaction, 'id' | 'workspaceId' | 'ownerId'>
        );
        break;
      case 'employees':
        await saveEmployee(
          uid,
          actorName,
          payload as unknown as Omit<Employee, 'id' | 'workspaceId' | 'ownerId'>,
          editId
        );
        break;
      case 'suppliers':
        await saveSupplier(
          uid,
          actorName,
          payload as unknown as Omit<Supplier, 'id' | 'workspaceId' | 'ownerId'>,
          editId
        );
        break;
      case 'purchases':
        await savePurchase(
          uid,
          actorName,
          payload as unknown as Omit<Purchase, 'id' | 'workspaceId' | 'ownerId'>,
          editId
        );
        break;
      case 'expenses':
        await saveExpense(
          uid,
          actorName,
          payload as unknown as Omit<Expense, 'id' | 'workspaceId' | 'ownerId'>,
          editId
        );
        break;
      case 'quality-control':
        await saveQualityControl(
          uid,
          actorName,
          payload as unknown as Omit<QualityControlRecord, 'id' | 'workspaceId' | 'ownerId'>,
          editId
        );
        break;
    }
    await refreshData(uid, isAdmin);
    notify(editId ? 'Record updated' : 'Record created');
  };

  const handleConfirmDelete = async () => {
    if (!user || !confirmDelete) return;
    await deleteEntityRecord(
      user.uid,
      actorName,
      confirmDelete.col,
      confirmDelete.id,
      confirmDelete.label
    );
    setConfirmDelete(null);
    await refreshData(user.uid, isAdmin);
    notify('Record deleted');
  };

  const handleBackupJson = async () => {
    if (!user) return;
    downloadPlantBackupJson(dataset, dataset.company?.name || 'Manufacturing_ERP');
    await appendAuditLog(
      user.uid,
      actorName,
      'BACKUP',
      'Workspace',
      'main',
      'Downloaded full JSON plant snapshot'
    );
    if (isAdmin) {
      const dir = await loadAdminDirectory();
      setAuditLogs(dir.auditLogs);
    }
    notify('JSON plant snapshot downloaded');
  };

  const exportOrdersList = (rows: ProductionOrder[]) =>
    exportRowsToExcel(
      'Production Orders',
      'Production_Orders',
      rows.map((r) => ({
        PO_ID: r.poId,
        Product: r.productName,
        Batch: r.batchNo,
        Start_Date: r.startDate,
        End_Date: r.endDate,
        Machine: r.machineName,
        Operator: r.operatorName,
        Planned_Qty: r.plannedQty,
        Actual_Qty: r.actualQty,
        Status: r.status,
      }))
    );

  const exportMachinesList = (rows: Machine[]) =>
    exportRowsToExcel(
      'Machines',
      'Machine_Master',
      rows.map((r) => ({
        Code: r.machineId,
        Name: r.machineName,
        Type: r.type,
        Location: r.location,
        Capacity_Per_Day: r.capacityPerDay,
        Status: r.status,
        Last_Maintenance: r.lastMaintenance,
        Next_Maintenance: r.nextMaintenance,
      }))
    );

  const exportItemsList = (rows: ItemMaster[]) =>
    exportRowsToExcel(
      'Items Catalog',
      'Items_Catalog',
      rows.map((item) => {
        const s = stockByItemId.get(item.id);
        return {
          SKU: item.sku,
          Name: item.itemName,
          Type: item.itemType,
          Unit: item.unit,
          On_Hand: s?.onHand ?? 0,
          Reorder_Level: item.reorderLevel,
          Standard_Cost: item.standardCost,
          Health: s?.health ?? 'HEALTHY',
        };
      })
    );

  const exportInventoryList = (rows: InventoryTransaction[]) =>
    exportRowsToExcel(
      'Inventory Ledger',
      'Inventory_Ledger',
      rows.map((r) => ({
        Date: r.transactionDate,
        Item: r.itemName,
        Type: r.transactionType,
        Quantity: r.quantity,
        Unit: r.unit,
        Reference: `${r.referenceType} ${r.referenceId}`.trim(),
        Remark: r.remark,
      }))
    );

  const exportPurchasesList = (rows: Purchase[]) =>
    exportRowsToExcel(
      'Purchases',
      'Purchases',
      rows.map((r) => ({
        PO_Number: r.poNumber,
        Supplier: r.supplierName,
        Item: r.itemName,
        Quantity: r.quantity,
        Unit_Price: r.unitPrice,
        Total_Cost: r.totalCost,
        Delivery_Date: r.deliveryDate,
        Received: r.receivedToInventory ? 'Yes' : 'No',
      }))
    );

  const exportExpensesList = (rows: Expense[]) =>
    exportRowsToExcel(
      'Expenses',
      'Expenses',
      rows.map((r) => ({
        Date: r.date,
        Category: r.category,
        Department: r.department,
        Vendor: r.vendor,
        Amount: r.amount,
        Method: r.paymentMethod,
        Approved_By: r.approvedBy,
        Status: r.status,
      }))
    );

  const exportQcList = (rows: QualityControlRecord[]) =>
    exportRowsToExcel(
      'Quality Control',
      'Quality_Control',
      rows.map((r) => ({
        Order_ID: r.orderId,
        Batch: r.batchNo,
        Date: r.inspectionDate,
        Inspector: r.inspectorName,
        Defect_Type: r.defectType,
        Checked: r.qtyChecked,
        Defective: r.qtyDefective,
        Status: r.qcStatus,
      }))
    );

  const handleExportActiveModule = () => {
    switch (activeModule) {
      case 'production-orders':
        exportOrdersList(dataset.productionOrders);
        break;
      case 'machines':
        exportMachinesList(dataset.machines);
        break;
      case 'items':
        exportItemsList(dataset.items);
        break;
      case 'inventory':
        exportInventoryList(dataset.inventoryTransactions);
        break;
      case 'employees':
        exportRowsToExcel(
          'Employees',
          'Employee_Master',
          dataset.employees.map((r) => ({
            Name: r.name,
            Role: r.role,
            Shift: r.shiftTime,
            Department: r.department,
            Remark: r.remark,
          }))
        );
        break;
      case 'suppliers':
        exportRowsToExcel(
          'Suppliers',
          'Supplier_Master',
          dataset.suppliers.map((r) => ({
            Supplier: r.supplierName,
            Company: r.company,
            Products: r.productsSupplied,
            Terms: r.paymentTerms,
          }))
        );
        break;
      case 'purchases':
        exportPurchasesList(dataset.purchases);
        break;
      case 'expenses':
        exportExpensesList(dataset.expenses);
        break;
      case 'quality-control':
        exportQcList(dataset.qualityControl);
        break;
      default:
        return;
    }
    notify('Excel workbook exported');
  };

  if (!user || !authorized) {
    return (
      <AuthGate
        user={user}
        authLoading={authLoading}
        accessRequest={accessRequest}
        isSuspended={member?.status === 'Suspended'}
        onGoogleSignIn={async () => {
          await signInWithPopup(auth, googleProvider);
        }}
        onPasswordSignIn={async (identifier, password) => {
          const email = resolveLoginEmail(identifier);
          if (!email) {
            throw new Error('Enter a valid username or email address.');
          }
          await signInWithEmailAndPassword(auth, email, password);
        }}
        onPasswordReset={(identifier) => sendWorkerPasswordReset(identifier)}
        onSignOut={async () => {
          await signOut(auth);
        }}
        onSubmitRequest={async (role, note, department) => {
          if (!user) return;
          const req = await submitAccessRequest(user, role, note, department);
          setAccessRequest(req);
        }}
      />
    );
  }

  const pendingReqCount = pendingRequests.filter((r) => r.status === 'Pending').length;
  const stockAlertCount = analytics.lowStockCount + analytics.criticalStockCount;
  const pendingReleasesCount = dataset.goodsReleases.filter(
    (r) => r.status === 'Pending Approval' || r.status === 'Approved'
  ).length;
  const pendingCustPaymentsCount = dataset.customerPayments.filter(
    (p) => p.status === 'Pending Approval' || p.status === 'Returned for Correction'
  ).length;
  const pendingOutgoingCount = dataset.outgoingPayments.filter(
    (o) => o.status === 'Pending Approval' || o.status === 'Approved'
  ).length;
  const pendingExpenseReqCount = dataset.expenses.filter(
    (e) => e.status === 'Pending' || e.status === 'Approved'
  ).length;
  const pendingPurchaseReqCount = dataset.purchaseRequests.filter(
    (pr) => pr.status === 'Pending Approval' || pr.status === 'Approved'
  ).length;
  const totalEdPendingCount =
    dataset.goodsReleases.filter((r) => r.status === 'Pending Approval').length +
    dataset.customerPayments.filter((p) => p.status === 'Pending Approval').length +
    dataset.outgoingPayments.filter((o) => o.status === 'Pending Approval').length +
    dataset.expenses.filter((e) => e.status === 'Pending').length +
    dataset.purchaseRequests.filter((pr) => pr.status === 'Pending Approval').length +
    dataset.refundRequests.filter((rf) => rf.status === 'Pending Approval').length;

  const sidebarBadges: Partial<Record<ModuleKey, { count: number; alert?: boolean }>> = {
    'production-orders': { count: analytics.inProgressOrders },
    'inventory-management': { count: stockAlertCount, alert: stockAlertCount > 0 },
    machines: { count: analytics.maintenanceAlertCount, alert: analytics.maintenanceAlertCount > 0 },
    items: { count: stockAlertCount, alert: stockAlertCount > 0 },
    'goods-release': { count: pendingReleasesCount, alert: pendingReleasesCount > 0 },
    'customer-payments': { count: pendingCustPaymentsCount, alert: pendingCustPaymentsCount > 0 },
    'payment-approvals': { count: pendingOutgoingCount, alert: pendingOutgoingCount > 0 },
    'expense-approvals': { count: pendingExpenseReqCount, alert: pendingExpenseReqCount > 0 },
    'purchase-approvals': { count: pendingPurchaseReqCount, alert: pendingPurchaseReqCount > 0 },
    'executive-approvals': { count: totalEdPendingCount, alert: totalEdPendingCount > 0 },
    users: { count: pendingReqCount, alert: pendingReqCount > 0 },
  };

  const meta = MODULE_META[activeModule];

  // ─── Table Column Definitions ──────────────────────────────────────────────

  const poColumns: ColumnDef<ProductionOrder>[] = [
    {
      key: 'poId',
      label: 'PO ID',
      sortValue: (r) => r.poId,
      render: (r) => <span className="font-mono font-medium">{r.poId}</span>,
    },
    {
      key: 'productName',
      label: 'Product',
      sortValue: (r) => r.productName,
      render: (r) => (
        <div>
          <div className="font-medium">{r.productName}</div>
          <div className="text-xs text-[#475569] dark:text-[#94A3B8]">{r.batchNo || 'No batch'}</div>
        </div>
      ),
    },
    {
      key: 'machineName',
      label: 'Machine / Operator',
      render: (r) => (
        <div className="text-xs">
          <div>{r.machineName || 'Unassigned'}</div>
          <div className="text-[#475569] dark:text-[#9DB4D4]">{r.operatorName || '—'}</div>
        </div>
      ),
    },
    {
      key: 'startDate',
      label: 'Start Date',
      sortValue: (r) => r.startDate,
      render: (r) => <span className="font-mono text-xs">{r.startDate || '—'}</span>,
    },
    {
      key: 'qty',
      label: 'Actual / Planned',
      align: 'right',
      sortValue: (r) => r.actualQty,
      render: (r) => (
        <span>
          {r.actualQty.toLocaleString()} / {r.plannedQty.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <StatusText value={r.status} />,
    },
  ];

  const machineColumns: ColumnDef<Machine>[] = [
    {
      key: 'machineId',
      label: 'Code',
      sortValue: (r) => r.machineId,
      render: (r) => <span className="font-mono font-medium">{r.machineId}</span>,
    },
    {
      key: 'machineName',
      label: 'Machine',
      sortValue: (r) => r.machineName,
      render: (r) => (
        <div>
          <div className="font-medium">{r.machineName}</div>
          <div className="text-xs text-[#475569] dark:text-[#9DB4D4]">
            {r.type} · {r.location}
          </div>
        </div>
      ),
    },
    {
      key: 'capacityPerDay',
      label: 'Capacity/Day',
      align: 'right',
      sortValue: (r) => r.capacityPerDay,
      render: (r) => r.capacityPerDay.toLocaleString(),
    },
    {
      key: 'nextMaintenance',
      label: 'Next Service',
      sortValue: (r) => r.nextMaintenance,
      render: (r) => <span className="font-mono text-xs">{r.nextMaintenance || '—'}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <StatusText value={r.status} />,
    },
  ];

  const maintColumns: ColumnDef<MaintenanceLog>[] = [
    {
      key: 'maintenanceDate',
      label: 'Service Date',
      sortValue: (r) => r.maintenanceDate,
      render: (r) => <span className="font-mono text-xs">{r.maintenanceDate}</span>,
    },
    {
      key: 'machineName',
      label: 'Machine',
      sortValue: (r) => r.machineName,
      render: (r) => <span className="font-medium">{r.machineName}</span>,
    },
    {
      key: 'maintenanceType',
      label: 'Service Type',
      sortValue: (r) => r.maintenanceType,
      render: (r) => r.maintenanceType,
    },
    {
      key: 'technicianName',
      label: 'Technician',
      sortValue: (r) => r.technicianName,
      render: (r) => r.technicianName || '—',
    },
    {
      key: 'cost',
      label: 'Cost',
      align: 'right',
      sortValue: (r) => r.cost,
      render: (r) => formatCurrency(r.cost, currency),
    },
    {
      key: 'nextScheduledDate',
      label: 'Next Due',
      sortValue: (r) => r.nextScheduledDate,
      render: (r) => <span className="font-mono text-xs">{r.nextScheduledDate || '—'}</span>,
    },
  ];

  const itemColumns: ColumnDef<ItemMaster>[] = [
    {
      key: 'sku',
      label: 'SKU',
      sortValue: (r) => r.sku,
      render: (r) => <span className="font-mono font-medium">{r.sku}</span>,
    },
    {
      key: 'itemName',
      label: 'Item Name',
      sortValue: (r) => r.itemName,
      render: (r) => (
        <div>
          <div className="font-medium">{r.itemName}</div>
          <div className="text-xs text-[#475569] dark:text-[#9DB4D4]">{r.itemType}</div>
        </div>
      ),
    },
    {
      key: 'onHand',
      label: 'On Hand',
      align: 'right',
      sortValue: (r) => stockByItemId.get(r.id)?.onHand ?? 0,
      render: (r) => {
        const s = stockByItemId.get(r.id);
        return (
          <span className="font-semibold">
            {(s?.onHand ?? 0).toFixed(1)} {r.unit}
          </span>
        );
      },
    },
    {
      key: 'reorderLevel',
      label: 'Reorder At',
      align: 'right',
      sortValue: (r) => r.reorderLevel,
      render: (r) => `${r.reorderLevel} ${r.unit}`,
    },
    {
      key: 'standardCost',
      label: 'Std Cost',
      align: 'right',
      sortValue: (r) => r.standardCost,
      render: (r) => formatCurrency(r.standardCost, currency),
    },
    {
      key: 'health',
      label: 'Stock Health',
      render: (r) => <StatusText value={stockByItemId.get(r.id)?.health || 'HEALTHY'} />,
    },
  ];

  const invColumns: ColumnDef<InventoryTransaction>[] = [
    {
      key: 'transactionDate',
      label: 'Date',
      sortValue: (r) => r.transactionDate,
      render: (r) => <span className="font-mono text-xs">{r.transactionDate}</span>,
    },
    {
      key: 'itemName',
      label: 'Item',
      sortValue: (r) => r.itemName,
      render: (r) => <span className="font-medium">{r.itemName}</span>,
    },
    {
      key: 'transactionType',
      label: 'Movement',
      sortValue: (r) => r.transactionType,
      render: (r) => <StatusText value={r.transactionType} />,
    },
    {
      key: 'quantity',
      label: 'Quantity',
      align: 'right',
      sortValue: (r) => r.quantity,
      render: (r) => `${r.quantity.toLocaleString()} ${r.unit}`,
    },
    {
      key: 'referenceType',
      label: 'Source',
      render: (r) => (
        <span className="text-xs text-[#475569] dark:text-[#9DB4D4]">
          {r.referenceType} {r.referenceId ? `· ${r.referenceId}` : ''}
        </span>
      ),
    },
    {
      key: 'remark',
      label: 'Remark',
      render: (r) => <span className="text-xs text-[#475569] dark:text-[#9DB4D4]">{r.remark || '—'}</span>,
    },
  ];

  const employeeColumns: ColumnDef<Employee>[] = [
    {
      key: 'name',
      label: 'Name',
      sortValue: (r) => r.name,
      render: (r) => <span className="font-medium">{r.name}</span>,
    },
    {
      key: 'role',
      label: 'Role',
      sortValue: (r) => r.role,
      render: (r) => r.role,
    },
    {
      key: 'shiftTime',
      label: 'Shift',
      render: (r) => <span className="text-xs text-[#475569] dark:text-[#9DB4D4]">{r.shiftTime || '—'}</span>,
    },
    {
      key: 'department',
      label: 'Department',
      render: (r) => r.department || '—',
    },
    {
      key: 'remark',
      label: 'Notes',
      render: (r) => <span className="text-xs text-[#475569] dark:text-[#9DB4D4]">{r.remark || '—'}</span>,
    },
  ];

  const supplierColumns: ColumnDef<Supplier>[] = [
    {
      key: 'supplierName',
      label: 'Supplier',
      sortValue: (r) => r.supplierName,
      render: (r) => (
        <div>
          <div className="font-medium">{r.supplierName}</div>
          <div className="text-xs text-[#475569] dark:text-[#9DB4D4]">{r.company || '—'}</div>
        </div>
      ),
    },
    {
      key: 'productsSupplied',
      label: 'Products Supplied',
      render: (r) => r.productsSupplied || '—',
    },
    {
      key: 'paymentTerms',
      label: 'Terms',
      sortValue: (r) => r.paymentTerms,
      render: (r) => <span className="font-mono text-xs">{r.paymentTerms || '—'}</span>,
    },
  ];

  const purchaseColumns: ColumnDef<Purchase>[] = [
    {
      key: 'poNumber',
      label: 'PO #',
      sortValue: (r) => r.poNumber,
      render: (r) => <span className="font-mono font-medium">{r.poNumber}</span>,
    },
    {
      key: 'itemName',
      label: 'Item / Supplier',
      sortValue: (r) => r.itemName,
      render: (r) => (
        <div>
          <div className="font-medium">{r.itemName}</div>
          <div className="text-xs text-[#475569] dark:text-[#9DB4D4]">{r.supplierName}</div>
        </div>
      ),
    },
    {
      key: 'deliveryDate',
      label: 'Delivery',
      sortValue: (r) => r.deliveryDate,
      render: (r) => <span className="font-mono text-xs">{r.deliveryDate || '—'}</span>,
    },
    {
      key: 'quantity',
      label: 'Qty',
      align: 'right',
      sortValue: (r) => r.quantity,
      render: (r) => r.quantity.toLocaleString(),
    },
    {
      key: 'totalCost',
      label: 'Total Cost',
      align: 'right',
      sortValue: (r) => r.totalCost,
      render: (r) => formatCurrency(r.totalCost, currency),
    },
    {
      key: 'receivedToInventory',
      label: 'Receipt',
      render: (r) => <StatusText value={r.receivedToInventory ? 'Completed' : 'Pending'} />,
    },
  ];

  const expenseColumns: ColumnDef<Expense>[] = [
    {
      key: 'date',
      label: 'Date',
      sortValue: (r) => r.date,
      render: (r) => <span className="font-mono text-xs">{r.date}</span>,
    },
    {
      key: 'category',
      label: 'Category / Dept',
      sortValue: (r) => r.category,
      render: (r) => (
        <div>
          <div className="font-medium">{r.category}</div>
          <div className="text-xs text-[#475569] dark:text-[#9DB4D4]">
            {r.department || 'General'} · {r.vendor || 'No vendor'}
          </div>
        </div>
      ),
    },
    {
      key: 'description',
      label: 'Description',
      render: (r) => <span className="text-xs text-[#475569] dark:text-[#9DB4D4]">{r.description || '—'}</span>,
    },
    {
      key: 'amount',
      label: 'Amount',
      align: 'right',
      sortValue: (r) => r.amount,
      render: (r) => formatCurrency(r.amount, currency),
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <StatusText value={r.status} />,
    },
  ];

  const qcColumns: ColumnDef<QualityControlRecord>[] = [
    {
      key: 'inspectionDate',
      label: 'Date',
      sortValue: (r) => r.inspectionDate,
      render: (r) => <span className="font-mono text-xs">{r.inspectionDate}</span>,
    },
    {
      key: 'orderId',
      label: 'Order / Batch',
      sortValue: (r) => r.orderId,
      render: (r) => (
        <div>
          <div className="font-mono font-medium">{r.orderId}</div>
          <div className="text-xs text-[#475569] dark:text-[#9DB4D4]">{r.batchNo || '—'}</div>
        </div>
      ),
    },
    {
      key: 'defectType',
      label: 'Defect / Inspector',
      render: (r) => (
        <div className="text-xs">
          <div>{r.defectType || 'None'}</div>
          <div className="text-[#475569] dark:text-[#9DB4D4]">{r.inspectorName || '—'}</div>
        </div>
      ),
    },
    {
      key: 'qtyChecked',
      label: 'Defective / Checked',
      align: 'right',
      sortValue: (r) => r.qtyDefective,
      render: (r) => `${r.qtyDefective} / ${r.qtyChecked}`,
    },
    {
      key: 'qcStatus',
      label: 'Verdict',
      sortValue: (r) => r.qcStatus,
      render: (r) => <StatusText value={r.qcStatus} />,
    },
  ];

  const renderEditDelete = (
    col: string,
    id: string,
    label: string,
    mod: CrudModuleKey,
    row: Record<string, unknown>,
    lockNonAdmin = false
  ) => (
    <>
      {canMutateModule(userRole, mod) && (!lockNonAdmin || isAdmin) && (
        <button
          type="button"
          onClick={() => openEditModal(mod, row)}
          className="p-1.5 text-[#475569] hover:text-[#0A4DA2] dark:hover:text-[#60A5FA] rounded-md hover:bg-[#F0F7FF] dark:hover:bg-[#13294B]"
          title="Edit record"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}
      {canDeleteRecords(userRole) && (
        <button
          type="button"
          onClick={() => setConfirmDelete({ col, id, label })}
          className="p-1.5 text-[#475569] hover:text-[#DC2626] dark:hover:text-[#FCA5A5] rounded-md hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/20"
          title="Delete record"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </>
  );

  // Module Summary Metrics
  const totalInMoves = dataset.inventoryTransactions
    .filter((t) => t.transactionType === 'IN')
    .reduce((a, b) => a + b.quantity, 0);
  const totalOutMoves = dataset.inventoryTransactions
    .filter((t) => t.transactionType === 'OUT')
    .reduce((a, b) => a + b.quantity, 0);
  const totalPurchaseValue = dataset.purchases.reduce((a, b) => a + (b.totalCost || 0), 0);
  const unreceivedPoCount = dataset.purchases.filter((p) => !p.receivedToInventory).length;

  return (
    <div className="min-h-screen bg-[#F0F7FF] dark:bg-[#07152B] text-[#0F172A] dark:text-white flex">
      {/* Desktop Collapsible Sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        <Sidebar
          activeModule={activeModule}
          collapsed={sidebarCollapsed}
          userRole={userRole}
          companyName={dataset.company?.name || NIGER_SANITARY_DEFAULT_PROFILE.name}
          companyLogoDataUrl={dataset.company?.logoDataUrl || NIGER_SANITARY_DEFAULT_PROFILE.logoDataUrl}
          actorName={actorName}
          roleLabel={roleLabel}
          badges={sidebarBadges}
          onSelectModule={setActiveModule}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onSignOut={() => signOut(auth)}
        />
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10 h-full">
            <Sidebar
              activeModule={activeModule}
              collapsed={false}
              userRole={userRole}
              companyName={dataset.company?.name || NIGER_SANITARY_DEFAULT_PROFILE.name}
              companyLogoDataUrl={dataset.company?.logoDataUrl || NIGER_SANITARY_DEFAULT_PROFILE.logoDataUrl}
              actorName={actorName}
              roleLabel={roleLabel}
              badges={sidebarBadges}
              onSelectModule={setActiveModule}
              onToggleCollapse={() => {}}
              onSignOut={() => signOut(auth)}
              onCloseMobile={() => setMobileNavOpen(false)}
            />
          </div>
          <div
            className="flex-1 bg-[#063A7A]/60"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeModule={activeModule}
          isAdmin={isAdmin}
          userRole={userRole}
          actorName={actorName}
          userEmail={user.email}
          roleLabel={roleLabel}
          darkMode={darkMode}
          notifications={notifications}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenSearch={() => setCommandOpen(true)}
          onNavigate={setActiveModule}
          onQuickCreate={(mod) => openCreateModal(mod)}
          onExportActiveModule={meta.crud ? handleExportActiveModule : undefined}
          onSignOut={() => signOut(auth)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {/* WORKSPACE */}
          {activeModule === 'dashboard' && (
            <DashboardHome
              dataset={dataset}
              auditLogs={auditLogs}
              currency={currency}
              companyName={dataset.company?.name || NIGER_SANITARY_DEFAULT_PROFILE.name}
              isEmptyPlant={dataset.machines.length === 0 && dataset.items.length === 0}
              seeding={seeding}
              refreshing={dataLoading}
              onRefresh={() => refreshData(user.uid, isAdmin)}
              onSeedSampleData={async () => {
                setSeeding(true);
                try {
                  const ok = await seedSampleManufacturingData(user.uid, actorName, dataset);
                  if (ok) {
                    await refreshData(user.uid, isAdmin);
                    notify('Sample manufacturing dataset loaded');
                  }
                } finally {
                  setSeeding(false);
                }
              }}
              onNavigate={setActiveModule}
              onQuickCreate={(mod) => {
                setActiveModule(mod);
                openCreateModal(mod);
              }}
            />
          )}

          {activeModule === 'production-overview' && (
            <ProductionOverview
              dataset={dataset}
              onNavigate={setActiveModule}
              onQuickCreate={(mod) => {
                setActiveModule(mod);
                openCreateModal(mod);
              }}
            />
          )}

          {activeModule === 'analytics' && (
            <AnalyticsView dataset={dataset} currency={currency} />
          )}

          {/* OPERATIONS */}
          {activeModule === 'production-orders' && (
            <DataTable
              rows={dataset.productionOrders}
              columns={poColumns}
              loading={dataLoading}
              summaryMetrics={[
                { label: 'Total Orders', value: analytics.totalProductionOrders.toLocaleString() },
                { label: 'In Progress', value: analytics.inProgressOrders.toLocaleString() },
                { label: 'Completed', value: analytics.completedOrders.toLocaleString(), tone: 'emerald' },
                { label: 'Plan Attainment', value: `${analytics.planAttainmentPct}%` },
              ]}
              searchPlaceholder="Search PO ID, product, batch, machine..."
              searchFilter={(r, t) =>
                [r.poId, r.productName, r.batchNo, r.machineName, r.operatorName]
                  .join(' ')
                  .toLowerCase()
                  .includes(t)
              }
              dateExtractor={(r) => r.startDate}
              statusExtractor={(r) => r.status}
              statusOptions={['Pending', 'In Progress', 'Completed', 'On Hold', 'Cancelled']}
              emptyTitle="No production orders yet"
              emptyDescription="Schedule your first production batch to track machine allocation, plan attainment, and material consumption."
              emptyActionLabel={canMutateModule(userRole, 'production-orders') ? 'Create Production Order' : undefined}
              onEmptyAction={
                canMutateModule(userRole, 'production-orders')
                  ? () => openCreateModal('production-orders')
                  : undefined
              }
              onBulkExport={(sel) => {
                exportOrdersList(sel);
                notify(`Exported ${sel.length} production orders`);
              }}
              onRowClick={(r) => {
                const qcRecords = dataset.qualityControl.filter(
                  (q) => q.productionOrderId === r.id || q.orderId === r.poId
                );
                const bomLines = dataset.bomRecipes.filter(
                  (b) => b.productItemId === r.productItemId
                );
                setDrawerData({
                  title: `${r.poId} — ${r.productName}`,
                  subtitle: `Batch ${r.batchNo || 'N/A'}`,
                  editMod: 'production-orders',
                  rawRow: r as unknown as Record<string, unknown>,
                  lockEdit: r.status === 'Completed' || r.status === 'Cancelled',
                  fields: [
                    { label: 'Status', value: r.status, isStatus: true },
                    { label: 'Planned / Actual Qty', value: `${r.actualQty} / ${r.plannedQty}`, mono: true },
                    { label: 'Assigned Machine', value: r.machineName || 'Unassigned' },
                    { label: 'Assigned Operator', value: r.operatorName || 'Unassigned' },
                    { label: 'Schedule Window', value: `${r.startDate || '—'} to ${r.endDate || '—'}`, mono: true },
                    { label: 'Primary Materials', value: r.materialsUsed || '—' },
                    { label: 'BOM Components Defined', value: `${bomLines.length} lines`, mono: true },
                    { label: 'BOM Ledger Posted', value: r.materialsIssued ? 'Yes' : 'Not yet' },
                    { label: 'Linked QC Inspections', value: `${qcRecords.length} inspection(s)`, mono: true },
                    { label: 'Remark', value: r.remark || '—' },
                  ],
                });
              }}
              rowActions={(r) => (
                <>
                  {canMutateModule(userRole, 'production-orders') &&
                    r.status !== 'Completed' &&
                    r.status !== 'Cancelled' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const bomLines = dataset.bomRecipes.filter(
                          (b) => b.productItemId === r.productItemId
                        );
                        await completeOrderWithBomStock(
                          user.uid,
                          actorName,
                          r,
                          bomLines,
                          dataset.items
                        );
                        await refreshData(user.uid, isAdmin);
                        notify(`Completed ${r.poId} and posted inventory ledger entries`);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0A4DA2] dark:text-[#60A5FA] bg-[#F0F7FF] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#E3F2FD] dark:hover:bg-[#0A4DA2] rounded whitespace-nowrap"
                      title="Mark completed and issue BOM materials"
                    >
                      <CheckCircle2 className="w-3 h-3 text-[#D4AF37] dark:text-[#F9E2AF]" />
                      Complete
                    </button>
                  )}
                  {renderEditDelete(
                    'production_orders',
                    r.id,
                    r.poId,
                    'production-orders',
                    r as unknown as Record<string, unknown>,
                    r.status === 'Completed' || r.status === 'Cancelled'
                  )}
                </>
              )}
            />
          )}

          {activeModule === 'bom' && (
            <BomView
              recipes={dataset.bomRecipes}
              items={dataset.items}
              analytics={analytics}
              isAdmin={isAdmin}
              canMutate={canMutateModule(userRole, 'bom')}
              onAddRecipe={async (recipe) => {
                await saveBomRecipe(user.uid, actorName, recipe);
                await refreshData(user.uid, isAdmin);
                notify('BOM component saved');
              }}
              onDeleteRecipe={async (recipe) => {
                setConfirmDelete({
                  col: 'bom_recipes',
                  id: recipe.id,
                  label: `${recipe.productName} <- ${recipe.componentName}`,
                });
              }}
            />
          )}

          {activeModule === 'inventory-management' && (
            <InventoryOverview
              analytics={analytics}
              currency={currency}
              onNavigate={setActiveModule}
              onQuickCreate={(mod) => {
                setActiveModule(mod);
                openCreateModal(mod);
              }}
            />
          )}

          {activeModule === 'inventory' && (
            <DataTable
              rows={dataset.inventoryTransactions}
              columns={invColumns}
              loading={dataLoading}
              summaryMetrics={[
                { label: 'Ledger Movements', value: dataset.inventoryTransactions.length.toLocaleString() },
                { label: 'Cumulative IN', value: totalInMoves.toLocaleString(), tone: 'emerald' },
                { label: 'Cumulative OUT', value: totalOutMoves.toLocaleString(), tone: 'amber' },
                { label: 'Net On-Hand Units', value: Math.round(analytics.totalOnHandUnits).toLocaleString() },
              ]}
              searchPlaceholder="Search item, reference, remark..."
              searchFilter={(r, t) =>
                [r.itemName, r.referenceType, r.referenceId, r.remark]
                  .join(' ')
                  .toLowerCase()
                  .includes(t)
              }
              dateExtractor={(r) => r.transactionDate}
              statusExtractor={(r) => r.transactionType}
              statusOptions={['IN', 'OUT', 'ADJUST']}
              emptyTitle="No inventory movements yet"
              emptyDescription="Post IN receipts, OUT production issues, or cycle count adjustments to maintain an immutable stock ledger."
              emptyActionLabel={canMutateModule(userRole, 'inventory') ? 'Log Stock Movement' : undefined}
              onEmptyAction={
                canMutateModule(userRole, 'inventory')
                  ? () => openCreateModal('inventory')
                  : undefined
              }
              onBulkExport={(sel) => {
                exportInventoryList(sel);
                notify(`Exported ${sel.length} stock movements`);
              }}
              rowActions={(r) =>
                isAdmin ? (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        col: 'inventory_transactions',
                        id: r.id,
                        label: `${r.transactionType} ${r.quantity} ${r.itemName}`,
                      })
                    }
                    className="p-1.5 text-[#475569] hover:text-[#DC2626] dark:hover:text-[#FCA5A5] rounded-md hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/20"
                    title="Delete ledger movement"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : null
              }
            />
          )}

          {activeModule === 'quality-control' && (
            <DataTable
              rows={dataset.qualityControl}
              columns={qcColumns}
              loading={dataLoading}
              summaryMetrics={[
                { label: 'Total Inspections', value: analytics.totalInspections.toLocaleString() },
                { label: 'First Pass Yield', value: analytics.totalInspections > 0 ? `${analytics.fpyPct}%` : '—', tone: 'emerald' },
                { label: 'Passed Batches', value: analytics.qcPassCount.toLocaleString() },
                {
                  label: 'Failed Batches',
                  value: analytics.qcFailCount.toLocaleString(),
                  tone: analytics.qcFailCount > 0 ? 'rose' : 'default',
                },
              ]}
              searchPlaceholder="Search order ID, batch, defect, inspector..."
              searchFilter={(r, t) =>
                [r.orderId, r.batchNo, r.defectType, r.inspectorName]
                  .join(' ')
                  .toLowerCase()
                  .includes(t)
              }
              dateExtractor={(r) => r.inspectionDate}
              statusExtractor={(r) => r.qcStatus}
              statusOptions={['Pass', 'Fail']}
              emptyTitle="No quality inspections logged"
              emptyDescription="Record batch inspections to compute First Pass Yield and Pareto root-cause breakdowns."
              emptyActionLabel={canMutateModule(userRole, 'quality-control') ? 'Log QC Inspection' : undefined}
              onEmptyAction={
                canMutateModule(userRole, 'quality-control')
                  ? () => openCreateModal('quality-control')
                  : undefined
              }
              onBulkExport={(sel) => {
                exportQcList(sel);
                notify(`Exported ${sel.length} QC inspections`);
              }}
              onRowClick={(r) =>
                setDrawerData({
                  title: `QC ${r.orderId} (${r.inspectionDate})`,
                  subtitle: `Batch ${r.batchNo || 'N/A'}`,
                  editMod: 'quality-control',
                  rawRow: r as unknown as Record<string, unknown>,
                  fields: [
                    { label: 'Verdict', value: r.qcStatus, isStatus: true },
                    { label: 'Inspected Items', value: r.inspectedItems || '—' },
                    { label: 'Inspector', value: r.inspectorName || '—' },
                    { label: 'Defect Category', value: r.defectType || 'None' },
                    { label: 'Defective / Checked', value: `${r.qtyDefective} / ${r.qtyChecked}`, mono: true },
                    { label: 'Remark', value: r.remark || '—' },
                  ],
                })
              }
              rowActions={(r) =>
                renderEditDelete(
                  'quality_control',
                  r.id,
                  `${r.orderId} (${r.inspectionDate})`,
                  'quality-control',
                  r as unknown as Record<string, unknown>
                )
              }
            />
          )}

          {/* RESOURCES */}
          {activeModule === 'items' && (
            <DataTable
              rows={dataset.items}
              columns={itemColumns}
              loading={dataLoading}
              summaryMetrics={[
                { label: 'Catalog SKUs', value: dataset.items.length.toLocaleString() },
                { label: 'Total Valuation', value: formatCurrency(analytics.totalStockValuation, currency) },
                {
                  label: 'Low Stock',
                  value: analytics.lowStockCount.toLocaleString(),
                  tone: analytics.lowStockCount > 0 ? 'amber' : 'default',
                },
                {
                  label: 'Critical Stockout',
                  value: analytics.criticalStockCount.toLocaleString(),
                  tone: analytics.criticalStockCount > 0 ? 'rose' : 'emerald',
                },
              ]}
              searchPlaceholder="Search SKU, item name, classification..."
              searchFilter={(r, t) =>
                [r.sku, r.itemName, r.itemType, r.unit].join(' ').toLowerCase().includes(t)
              }
              statusExtractor={(r) => r.itemType}
              statusOptions={['RAW', 'WIP', 'FINISHED', 'CONSUMABLE']}
              emptyTitle="No catalog items yet"
              emptyDescription="Create raw material, WIP, and finished goods SKUs to power perpetual stock tracking and BOMs."
              emptyActionLabel={canMutateModule(userRole, 'items') ? 'Add Catalog Item' : undefined}
              onEmptyAction={
                canMutateModule(userRole, 'items')
                  ? () => openCreateModal('items')
                  : undefined
              }
              onBulkExport={(sel) => {
                exportItemsList(sel);
                notify(`Exported ${sel.length} catalog SKUs`);
              }}
              onRowClick={(r) => {
                const s = stockByItemId.get(r.id);
                setDrawerData({
                  title: `${r.sku} — ${r.itemName}`,
                  subtitle: `${r.itemType} · ${r.unit}`,
                  editMod: 'items',
                  rawRow: r as unknown as Record<string, unknown>,
                  fields: [
                    { label: 'Stock Health', value: s?.health || 'HEALTHY', isStatus: true },
                    { label: 'Perpetual On-Hand', value: `${(s?.onHand ?? 0).toFixed(2)} ${r.unit}`, mono: true },
                    { label: 'Reorder Threshold', value: `${r.reorderLevel} ${r.unit}`, mono: true },
                    { label: 'Standard Unit Cost', value: formatCurrency(r.standardCost, currency), mono: true },
                    { label: 'Est. Stock Value', value: formatCurrency(s?.stockValue ?? 0, currency), mono: true },
                    { label: '30d Burn / Day', value: s ? `${s.avgDailyUsage30d.toFixed(2)} ${r.unit}` : '0', mono: true },
                    { label: 'Specification / Remark', value: r.remark || '—' },
                  ],
                });
              }}
              rowActions={(r) =>
                renderEditDelete(
                  'items',
                  r.id,
                  r.itemName,
                  'items',
                  r as unknown as Record<string, unknown>
                )
              }
            />
          )}

          {activeModule === 'machines' && (
            <DataTable
              rows={dataset.machines}
              columns={machineColumns}
              loading={dataLoading}
              summaryMetrics={[
                { label: 'Total Machines', value: analytics.totalMachines.toLocaleString() },
                { label: 'Active Operational', value: analytics.activeMachines.toLocaleString(), tone: 'emerald' },
                {
                  label: 'Maintenance Alerts',
                  value: analytics.maintenanceAlertCount.toLocaleString(),
                  tone: analytics.maintenanceAlertCount > 0 ? 'amber' : 'default',
                },
                { label: 'Logged Services', value: dataset.maintenanceLogs.length.toLocaleString() },
              ]}
              searchPlaceholder="Search machine code, name, type, floor..."
              searchFilter={(r, t) =>
                [r.machineId, r.machineName, r.type, r.location].join(' ').toLowerCase().includes(t)
              }
              dateExtractor={(r) => r.nextMaintenance}
              statusExtractor={(r) => r.status}
              statusOptions={['Active', 'Under Maintenance', 'Inactive', 'Decommissioned']}
              emptyTitle="No machines registered"
              emptyDescription="Register shop-floor equipment to monitor daily unit capacity and preventive maintenance schedules."
              emptyActionLabel={canMutateModule(userRole, 'machines') ? 'Add Machine' : undefined}
              onEmptyAction={
                canMutateModule(userRole, 'machines')
                  ? () => openCreateModal('machines')
                  : undefined
              }
              onBulkExport={(sel) => {
                exportMachinesList(sel);
                notify(`Exported ${sel.length} machines`);
              }}
              onRowClick={(r) => {
                const logs = dataset.maintenanceLogs.filter((l) => l.machineId === r.id);
                const orders = dataset.productionOrders.filter(
                  (po) => po.machineId === r.id || po.machineName === r.machineName
                );
                setDrawerData({
                  title: `${r.machineId} — ${r.machineName}`,
                  subtitle: `${r.type} · ${r.location}`,
                  editMod: 'machines',
                  rawRow: r as unknown as Record<string, unknown>,
                  fields: [
                    { label: 'Status', value: r.status, isStatus: true },
                    { label: 'Daily Capacity', value: `${r.capacityPerDay.toLocaleString()} units/day`, mono: true },
                    { label: 'Assigned Production Orders', value: `${orders.length} orders`, mono: true },
                    { label: 'Service History Count', value: `${logs.length} service records`, mono: true },
                    { label: 'Last Maintenance', value: r.lastMaintenance || '—', mono: true },
                    { label: 'Next Scheduled Service', value: r.nextMaintenance || 'Unscheduled', mono: true },
                    { label: 'Remark', value: r.remark || '—' },
                  ],
                });
              }}
              rowActions={(r) => (
                <>
                  {canMutateModule(userRole, 'machines') && (
                    <button
                      type="button"
                      onClick={() => setMaintTarget({ id: r.id, machineName: r.machineName })}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#B8860B] dark:text-[#F9E2AF] bg-[#FFFDF5] dark:bg-[#422006]/40 border border-[#F9E2AF]/60 dark:border-[#D4AF37]/40 hover:bg-[#FEF3C7] dark:hover:bg-[#422006]/70 rounded whitespace-nowrap"
                      title="Log maintenance service"
                    >
                      <Wrench className="w-3 h-3" />
                      Service
                    </button>
                  )}
                  {renderEditDelete(
                    'machines',
                    r.id,
                    r.machineName,
                    'machines',
                    r as unknown as Record<string, unknown>
                  )}
                </>
              )}
            />
          )}

          {activeModule === 'maintenance-history' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                  Complete immutable equipment service, calibration, and preventive maintenance log.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModule('machines')}
                    className="px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-white bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F0F7FF] dark:hover:bg-[#13294B] rounded-md"
                  >
                    Log Service via Machine Master
                  </button>
                  {dataset.maintenanceLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        exportRowsToExcel(
                          'Maintenance History',
                          'Maintenance_History',
                          dataset.maintenanceLogs.map((l) => ({
                            Service_Date: l.maintenanceDate,
                            Machine: l.machineName,
                            Service_Type: l.maintenanceType,
                            Technician: l.technicianName,
                            Cost: l.cost,
                            Next_Scheduled: l.nextScheduledDate,
                            Notes: l.notes,
                          }))
                        );
                        notify('Maintenance history workbook exported');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] rounded-md"
                    >
                      <Download className="w-3.5 h-3.5 text-[#F9E2AF]" />
                      Export Excel
                    </button>
                  )}
                </div>
              </div>

              <DataTable
                rows={dataset.maintenanceLogs}
                columns={maintColumns}
                loading={dataLoading}
                summaryMetrics={[
                  { label: 'Service Records', value: dataset.maintenanceLogs.length.toLocaleString() },
                  { label: 'Total Service Cost', value: formatCurrency(analytics.totalMaintenanceCost, currency) },
                  {
                    label: 'Overdue / Due Soon',
                    value: analytics.maintenanceAlertCount.toLocaleString(),
                    tone: analytics.maintenanceAlertCount > 0 ? 'amber' : 'emerald',
                  },
                  { label: 'Active Equipment', value: `${analytics.activeMachines}/${analytics.totalMachines}` },
                ]}
                searchPlaceholder="Search machine, technician, notes..."
                searchFilter={(r, t) =>
                  [r.machineName, r.maintenanceType, r.technicianName, r.notes]
                    .join(' ')
                    .toLowerCase()
                    .includes(t)
                }
                dateExtractor={(r) => r.maintenanceDate}
                statusExtractor={(r) => r.maintenanceType}
                statusOptions={['Preventive', 'Corrective', 'Calibration', 'Inspection']}
                emptyTitle="No maintenance history recorded"
                emptyDescription="Open Machine Management and click Service on any equipment row to log maintenance or calibration."
                emptyActionLabel="Open Machine Management"
                onEmptyAction={() => setActiveModule('machines')}
                onRowClick={(r) =>
                  setDrawerData({
                    title: `${r.machineName} — ${r.maintenanceType}`,
                    subtitle: `Serviced on ${r.maintenanceDate}`,
                    fields: [
                      { label: 'Service Type', value: r.maintenanceType },
                      { label: 'Technician', value: r.technicianName || '—' },
                      { label: 'Cost', value: formatCurrency(r.cost, currency), mono: true },
                      { label: 'Next Scheduled Service', value: r.nextScheduledDate || '—', mono: true },
                      { label: 'Notes', value: r.notes || '—' },
                    ],
                  })
                }
              />
            </div>
          )}

          {activeModule === 'employees' && (
            <DataTable
              rows={dataset.employees}
              columns={employeeColumns}
              loading={dataLoading}
              searchPlaceholder="Search name, role, shift, department..."
              searchFilter={(r, t) =>
                [r.name, r.role, r.shiftTime, r.department].join(' ').toLowerCase().includes(t)
              }
              emptyTitle="No employees recorded"
              emptyDescription="Add operators, inspectors, engineers, and supervisors for assignment across production and QC."
              emptyActionLabel="Add Employee"
              onEmptyAction={() => openCreateModal('employees')}
              onRowClick={(r) => {
                const assignedOrders = dataset.productionOrders.filter(
                  (po) => po.operatorId === r.id || po.operatorName === r.name
                );
                setDrawerData({
                  title: r.name,
                  subtitle: `${r.role} · ${r.department || 'General'}`,
                  editMod: 'employees',
                  rawRow: r as unknown as Record<string, unknown>,
                  fields: [
                    { label: 'Role', value: r.role },
                    { label: 'Shift Schedule', value: r.shiftTime || '—' },
                    { label: 'Department', value: r.department || '—' },
                    { label: 'Assigned Production Orders', value: `${assignedOrders.length} orders`, mono: true },
                    { label: 'Notes', value: r.remark || '—' },
                  ],
                });
              }}
              rowActions={(r) =>
                renderEditDelete(
                  'employees',
                  r.id,
                  r.name,
                  'employees',
                  r as unknown as Record<string, unknown>
                )
              }
            />
          )}

          {activeModule === 'suppliers' && (
            <DataTable
              rows={dataset.suppliers}
              columns={supplierColumns}
              loading={dataLoading}
              searchPlaceholder="Search supplier, company, products..."
              searchFilter={(r, t) =>
                [r.supplierName, r.company, r.productsSupplied, r.paymentTerms]
                  .join(' ')
                  .toLowerCase()
                  .includes(t)
              }
              emptyTitle="No suppliers recorded"
              emptyDescription="Add approved vendors and payment terms to streamline procurement and price-variance monitoring."
              emptyActionLabel="Add Supplier"
              onEmptyAction={() => openCreateModal('suppliers')}
              onRowClick={(r) => {
                const supPos = dataset.purchases.filter(
                  (p) => p.supplierId === r.id || p.supplierName === r.supplierName
                );
                const spend = supPos.reduce((acc, p) => acc + (p.totalCost || 0), 0);
                setDrawerData({
                  title: r.supplierName,
                  subtitle: r.company || 'Approved Vendor',
                  editMod: 'suppliers',
                  rawRow: r as unknown as Record<string, unknown>,
                  fields: [
                    { label: 'Registered Company', value: r.company || '—' },
                    { label: 'Primary Products Supplied', value: r.productsSupplied || '—' },
                    { label: 'Payment Terms', value: r.paymentTerms || '—', mono: true },
                    { label: 'Purchase Orders Logged', value: `${supPos.length} POs`, mono: true },
                    { label: 'Cumulative Spend', value: formatCurrency(spend, currency), mono: true },
                  ],
                });
              }}
              rowActions={(r) =>
                renderEditDelete(
                  'suppliers',
                  r.id,
                  r.supplierName,
                  'suppliers',
                  r as unknown as Record<string, unknown>
                )
              }
            />
          )}

          {/* FINANCE & PROCUREMENT */}
          {activeModule === 'purchases' && (
            <DataTable
              rows={dataset.purchases}
              columns={purchaseColumns}
              loading={dataLoading}
              summaryMetrics={[
                { label: 'Purchase Orders', value: dataset.purchases.length.toLocaleString() },
                { label: 'Total Spend Committed', value: formatCurrency(totalPurchaseValue, currency) },
                {
                  label: 'Awaiting Receipt',
                  value: unreceivedPoCount.toLocaleString(),
                  tone: unreceivedPoCount > 0 ? 'amber' : 'emerald',
                },
                {
                  label: 'Price Alerts',
                  value: analytics.priceVarianceAlerts.length.toLocaleString(),
                  tone: analytics.priceVarianceAlerts.length > 0 ? 'rose' : 'default',
                },
              ]}
              searchPlaceholder="Search PO #, supplier, item..."
              searchFilter={(r, t) =>
                [r.poNumber, r.supplierName, r.itemName, r.remark]
                  .join(' ')
                  .toLowerCase()
                  .includes(t)
              }
              dateExtractor={(r) => r.deliveryDate}
              emptyTitle="No purchase orders yet"
              emptyDescription="Create purchase orders and receive deliveries directly into your perpetual inventory ledger."
              emptyActionLabel="Create Purchase Order"
              onEmptyAction={() => openCreateModal('purchases')}
              onBulkExport={(sel) => {
                exportPurchasesList(sel);
                notify(`Exported ${sel.length} purchase orders`);
              }}
              onRowClick={(r) =>
                setDrawerData({
                  title: `${r.poNumber} — ${r.itemName}`,
                  subtitle: r.supplierName,
                  editMod: 'purchases',
                  rawRow: r as unknown as Record<string, unknown>,
                  lockEdit: r.receivedToInventory,
                  fields: [
                    { label: 'Receipt Status', value: r.receivedToInventory ? 'Completed' : 'Pending', isStatus: true },
                    { label: 'Quantity', value: r.quantity.toLocaleString(), mono: true },
                    { label: 'Unit Price', value: formatCurrency(r.unitPrice, currency), mono: true },
                    { label: 'Total Cost', value: formatCurrency(r.totalCost, currency), mono: true },
                    { label: 'Delivery Date', value: r.deliveryDate || '—', mono: true },
                    { label: 'Remark', value: r.remark || '—' },
                  ],
                })
              }
              rowActions={(r) => (
                <>
                  {canMutateModule(userRole, 'purchases') && !r.receivedToInventory && (
                    <button
                      type="button"
                      onClick={async () => {
                        const item = dataset.items.find((i) => i.id === r.itemId);
                        if (!item) {
                          notify('Link a catalog item to receive stock automatically', 'error');
                          return;
                        }
                        await receivePurchaseToStock(user.uid, actorName, r, item);
                        await refreshData(user.uid, isAdmin);
                        notify(`Received ${r.poNumber} into stock ledger`);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0A4DA2] dark:text-[#60A5FA] bg-[#F0F7FF] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#E3F2FD] dark:hover:bg-[#0A4DA2] rounded whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3 h-3 text-[#D4AF37] dark:text-[#F9E2AF]" />
                      Receive
                    </button>
                  )}
                  {renderEditDelete(
                    'purchases',
                    r.id,
                    r.poNumber,
                    'purchases',
                    r as unknown as Record<string, unknown>,
                    r.receivedToInventory
                  )}
                </>
              )}
            />
          )}

          {activeModule === 'expenses' && (
            <DataTable
              rows={dataset.expenses}
              columns={expenseColumns}
              loading={dataLoading}
              summaryMetrics={[
                { label: 'Expense Entries', value: dataset.expenses.length.toLocaleString() },
                { label: 'Approved & Paid', value: formatCurrency(analytics.approvedAndPaidExpenses, currency), tone: 'emerald' },
                {
                  label: 'Pending Approval',
                  value: formatCurrency(analytics.pendingExpenses, currency),
                  tone: analytics.pendingExpenses > 0 ? 'amber' : 'default',
                },
                {
                  label: 'Rejected',
                  value: dataset.expenses.filter((e) => e.status === 'Rejected').length.toLocaleString(),
                },
              ]}
              searchPlaceholder="Search category, vendor, description..."
              searchFilter={(r, t) =>
                [r.category, r.vendor, r.description, r.department]
                  .join(' ')
                  .toLowerCase()
                  .includes(t)
              }
              dateExtractor={(r) => r.date}
              statusExtractor={(r) => r.status}
              statusOptions={['Pending', 'Approved', 'Paid', 'Rejected']}
              emptyTitle="No expenses recorded"
              emptyDescription="Log operating expenses across utilities, maintenance, labour, and logistics."
              emptyActionLabel="Log Expense"
              onEmptyAction={() => openCreateModal('expenses')}
              onBulkExport={(sel) => {
                exportExpensesList(sel);
                notify(`Exported ${sel.length} expenses`);
              }}
              onRowClick={(r) =>
                setDrawerData({
                  title: `${r.category} — ${formatCurrency(r.amount, currency)}`,
                  subtitle: `${r.date} · ${r.department || 'General'}`,
                  editMod: 'expenses',
                  rawRow: r as unknown as Record<string, unknown>,
                  lockEdit: r.status === 'Paid' || r.status === 'Rejected',
                  fields: [
                    { label: 'Status', value: r.status, isStatus: true },
                    { label: 'Vendor', value: r.vendor || '—' },
                    { label: 'Payment Method', value: r.paymentMethod || '—' },
                    { label: 'Approved By', value: r.approvedBy || '—' },
                    { label: 'Description', value: r.description || '—' },
                  ],
                })
              }
              rowActions={(r) =>
                renderEditDelete(
                  'expenses',
                  r.id,
                  `${r.category} (${r.date})`,
                  'expenses',
                  r as unknown as Record<string, unknown>,
                  r.status === 'Paid' || r.status === 'Rejected'
                )
              }
            />
          )}

          {activeModule === 'financial-reports' && (
            <FinancialReportsView dataset={dataset} currency={currency} />
          )}

          {/* REPORTING */}
          {(activeModule === 'operational-reports' ||
            activeModule === 'inventory-reports' ||
            activeModule === 'production-reports' ||
            activeModule === 'quality-reports' ||
            activeModule === 'export-centre') && (
            <ReportsView
              dataset={dataset}
              currency={currency}
              mode={activeModule}
              onBackupJson={handleBackupJson}
            />
          )}

          {/* ADMINISTRATION: COMMERCIAL, SALES & CONTROL WORKFLOWS */}
          {activeModule === 'customers' && canAccessModule(userRole, 'customers') && (
            <CustomerManagementView
              customers={dataset.customers}
              salesOrders={dataset.salesOrders}
              customerPayments={dataset.customerPayments}
              receipts={dataset.receipts}
              currency={currency}
              canWrite={canManageCustomersAndSales(userRole)}
              onSaveCustomer={async (data: CustomerFormInput, editId?: string) => {
                await saveCustomer(user.uid, actorName, data, editId);
                await refreshData(user.uid, isAdmin);
                notify(editId ? `Updated customer ${data.name}` : `Registered customer ${data.name}`);
              }}
              onOpenReceipt={(receipt) => setActiveReceiptModal(receipt)}
              onStartSaleForCustomer={(custId) => {
                setPreselectedSaleCustomerId(custId);
                setActiveModule('sales-orders');
              }}
              onOpenPaymentForCustomer={(custId, saleId) => {
                setPreselectedPaymentTarget({ customerId: custId, saleId });
                setActiveModule('customer-payments');
              }}
              onOpenStatementForCustomer={(custId) => {
                setPreselectedStatementCustomerId(custId);
                setActiveModule('customer-statements');
              }}
            />
          )}

          {activeModule === 'sales-orders' && canAccessModule(userRole, 'sales-orders') && (
            <SalesOrdersView
              customers={dataset.customers}
              items={dataset.items}
              stockSummaries={analytics.stockSummaries}
              salesOrders={dataset.salesOrders}
              receipts={dataset.receipts}
              company={dataset.company}
              currency={currency}
              canWrite={canMutateModule(userRole, 'sales-orders')}
              preselectedCustomerId={preselectedSaleCustomerId}
              onClearPreselectedCustomer={() => setPreselectedSaleCustomerId(null)}
              onCreateSale={async (input) => {
                const res = await createSaleOrder(user.uid, actorName, userRole, input);
                await refreshData(user.uid, isAdmin);
                notify(
                  res.creditExceptionRequired
                    ? `Created ${res.invoiceNo} (Credit limit exception flagged for ED review)`
                    : `Created ${res.invoiceNo}`
                );
                return res;
              }}
              onRequestGoodsRelease={async (sale, cust, requestedReleaseDate, reason) => {
                await submitGoodsReleaseRequest(user.uid, actorName, userRole, sale, cust, {
                  requestedReleaseDate,
                  reason,
                });
                await refreshData(user.uid, isAdmin);
                notify(`Submitted Goods Release request for ${sale.invoiceNo}`);
              }}
              onSubmitRefundRequest={async (sale, input) => {
                await submitRefundRequest(user.uid, actorName, userRole, sale, input);
                await refreshData(user.uid, isAdmin);
                notify(`Submitted ${input.refundType} request for ${sale.invoiceNo}`);
              }}
              onOpenReceipt={(receipt) => setActiveReceiptModal(receipt)}
              onOpenPaymentForCustomer={(custId, saleId) => {
                setPreselectedPaymentTarget({ customerId: custId, saleId });
                setActiveModule('customer-payments');
              }}
            />
          )}

          {activeModule === 'sales-receipts' && canAccessModule(userRole, 'sales-receipts') && (
            <SalesReceiptsView
              receipts={dataset.receipts}
              currency={currency}
              onOpenReceipt={(receipt) => setActiveReceiptModal(receipt)}
              onReprintReceipt={async (receipt) => {
                await incrementReceiptReprint(receipt);
                await refreshData(user.uid, isAdmin);
                setActiveReceiptModal({
                  ...receipt,
                  reprintCount: (receipt.reprintCount || 0) + 1,
                });
                notify(`Reprint counter logged for ${receipt.receiptNo}`);
              }}
            />
          )}

          {activeModule === 'customer-statements' &&
            canAccessModule(userRole, 'customer-statements') && (
              <CustomerStatementView
                customers={dataset.customers}
                ledgerEntries={dataset.customerLedger}
                company={dataset.company}
                currency={currency}
                preselectedCustomerId={preselectedStatementCustomerId}
                onClearPreselectedCustomer={() => setPreselectedStatementCustomerId(null)}
              />
            )}

          {activeModule === 'customer-payments' &&
            canAccessModule(userRole, 'customer-payments') && (
              <CustomerPaymentsView
                customers={dataset.customers}
                salesOrders={dataset.salesOrders}
                customerPayments={dataset.customerPayments}
                receipts={dataset.receipts}
                currency={currency}
                userRole={userRole}
                preselectedTarget={preselectedPaymentTarget}
                onClearPreselectedTarget={() => setPreselectedPaymentTarget(null)}
                onSubmitPayment={async (input) => {
                  await submitCustomerPaymentRequest(user.uid, actorName, userRole, input);
                  await refreshData(user.uid, isAdmin);
                  notify('Customer payment submitted for Executive Director verification');
                }}
                onReviewPayment={async (pay, decision, comment) => {
                  const targetCust = dataset.customers.find((c) => c.id === pay.customerId);
                  const res = await reviewCustomerPayment(
                    user.uid,
                    actorName,
                    userRole,
                    pay.id,
                    decision,
                    comment,
                    targetCust
                      ? {
                          email: targetCust.email,
                          phone: targetCust.phone,
                          address: targetCust.address,
                        }
                      : undefined
                  );
                  await refreshData(user.uid, isAdmin);
                  notify(
                    res.receiptNo
                      ? `Payment verified; official receipt ${res.receiptNo} generated`
                      : `Payment ${pay.paymentRef} marked ${decision}`
                  );
                }}
                onResubmitPayment={async (pay, updates) => {
                  await resubmitReturnedCustomerPayment(
                    user.uid,
                    actorName,
                    userRole,
                    pay,
                    updates
                  );
                  await refreshData(user.uid, isAdmin);
                  notify(`Resubmitted payment ${pay.paymentRef}`);
                }}
                onOpenReceipt={(receipt) => setActiveReceiptModal(receipt)}
              />
            )}

          {activeModule === 'goods-release' && canAccessModule(userRole, 'goods-release') && (
            <GoodsReleaseView
              goodsReleases={dataset.goodsReleases}
              salesOrders={dataset.salesOrders}
              customers={dataset.customers}
              stockSummaries={analytics.stockSummaries}
              currency={currency}
              userRole={userRole}
              onSubmitRelease={async (sale, cust, requestedReleaseDate, reason) => {
                await submitGoodsReleaseRequest(user.uid, actorName, userRole, sale, cust, {
                  requestedReleaseDate,
                  reason,
                });
                await refreshData(user.uid, isAdmin);
                notify(`Submitted Goods Release for ${sale.invoiceNo}`);
              }}
              onReviewRelease={async (rel, decision, comment) => {
                await reviewGoodsReleaseRequest(
                  user.uid,
                  actorName,
                  userRole,
                  rel.id,
                  decision,
                  comment
                );
                await refreshData(user.uid, isAdmin);
                notify(`Goods Release ${rel.releaseNo}: ${decision}`);
              }}
              onDispatchRelease={async (rel, dispatchNotes) => {
                await dispatchApprovedGoodsRelease(
                  user.uid,
                  actorName,
                  userRole,
                  rel.id,
                  dispatchNotes,
                  dataset.items,
                  currentStockMap,
                  Boolean(dataset.company?.allowBackorders)
                );
                await refreshData(user.uid, isAdmin);
                notify(`Dispatched ${rel.releaseNo} and deducted perpetual stock`);
              }}
            />
          )}

          {activeModule === 'payment-approvals' &&
            canAccessModule(userRole, 'payment-approvals') && (
              <OutgoingPaymentsView
                outgoingPayments={dataset.outgoingPayments}
                currency={currency}
                userRole={userRole}
                onSubmitOutgoing={async (input) => {
                  await submitOutgoingPaymentRequest(user.uid, actorName, userRole, input);
                  await refreshData(user.uid, isAdmin);
                  notify('Outgoing payment submitted for ED authorization');
                }}
                onReviewOutgoing={async (req, decision, comment) => {
                  await reviewOutgoingPaymentRequest(
                    user.uid,
                    actorName,
                    userRole,
                    req.id,
                    decision,
                    comment
                  );
                  await refreshData(user.uid, isAdmin);
                  notify(`Outgoing payment ${req.requestNo}: ${decision}`);
                }}
                onExecuteOutgoing={async (req, input) => {
                  await executeApprovedOutgoingPayment(user.uid, actorName, userRole, req.id, input);
                  await refreshData(user.uid, isAdmin);
                  notify(`Executed payment ${req.requestNo} (Ref: ${input.executedRef})`);
                }}
              />
            )}

          {activeModule === 'expense-approvals' &&
            canAccessModule(userRole, 'expense-approvals') && (
              <ExpenseApprovalsView
                expenses={dataset.expenses}
                currency={currency}
                userRole={userRole}
                onSubmitExpenseReq={async (input) => {
                  await submitExpenseWorkflowRequest(user.uid, actorName, userRole, input);
                  await refreshData(user.uid, isAdmin);
                  notify('Expense request submitted for ED approval');
                }}
                onReviewExpense={async (exp, decision, comment) => {
                  await reviewExpenseWorkflowRequest(
                    user.uid,
                    actorName,
                    userRole,
                    exp.id,
                    decision,
                    comment
                  );
                  await refreshData(user.uid, isAdmin);
                  notify(`Expense decision recorded: ${decision}`);
                }}
                onPayExpense={async (exp, executedRef, paymentMethod, executedDate) => {
                  await payApprovedExpense(
                    user.uid,
                    actorName,
                    userRole,
                    exp.id,
                    executedRef,
                    paymentMethod,
                    executedDate
                  );
                  await refreshData(user.uid, isAdmin);
                  notify(`Expense reconciled Paid (Ref: ${executedRef})`);
                }}
              />
            )}

          {activeModule === 'purchase-approvals' &&
            canAccessModule(userRole, 'purchase-approvals') && (
              <PurchaseApprovalsView
                purchaseRequests={dataset.purchaseRequests}
                items={dataset.items}
                suppliers={dataset.suppliers}
                stockSummaries={analytics.stockSummaries}
                currency={currency}
                userRole={userRole}
                onSubmitPR={async (input) => {
                  await submitPurchaseRequest(user.uid, actorName, userRole, input);
                  await refreshData(user.uid, isAdmin);
                  notify('Purchase request submitted for ED approval');
                }}
                onReviewPR={async (pr, decision, comment) => {
                  await reviewPurchaseRequest(
                    user.uid,
                    actorName,
                    userRole,
                    pr.id,
                    decision,
                    comment
                  );
                  await refreshData(user.uid, isAdmin);
                  notify(`Purchase request ${pr.requestNo}: ${decision}`);
                }}
                onConvertToPo={async (pr) => {
                  const res = await convertApprovedPurchaseRequestToPo(
                    user.uid,
                    actorName,
                    userRole,
                    pr.id
                  );
                  await refreshData(user.uid, isAdmin);
                  notify(`Converted ${pr.requestNo} to Purchase Order ${res.poNumber}`);
                }}
              />
            )}

          {activeModule === 'executive-approvals' && isSuperadmin && (
            <ExecutiveApprovalsDashboardView
              goodsReleases={dataset.goodsReleases}
              customerPayments={dataset.customerPayments}
              outgoingPayments={dataset.outgoingPayments}
              expenses={dataset.expenses}
              purchaseRequests={dataset.purchaseRequests}
              refundRequests={dataset.refundRequests}
              currency={currency}
              onReviewGoodsRelease={async (rel, dec, comment) => {
                await reviewGoodsReleaseRequest(user.uid, actorName, userRole, rel.id, dec, comment);
                await refreshData(user.uid, isAdmin);
                notify(`Goods Release ${rel.releaseNo}: ${dec}`);
              }}
              onReviewCustomerPayment={async (pay, dec, comment) => {
                const targetCust = dataset.customers.find((c) => c.id === pay.customerId);
                const res = await reviewCustomerPayment(
                  user.uid,
                  actorName,
                  userRole,
                  pay.id,
                  dec,
                  comment,
                  targetCust
                    ? {
                        email: targetCust.email,
                        phone: targetCust.phone,
                        address: targetCust.address,
                      }
                    : undefined
                );
                await refreshData(user.uid, isAdmin);
                notify(
                  res.receiptNo
                    ? `Verified payment ${pay.paymentRef}; issued ${res.receiptNo}`
                    : `Payment ${pay.paymentRef}: ${dec}`
                );
              }}
              onReviewOutgoingPayment={async (opay, dec, comment) => {
                await reviewOutgoingPaymentRequest(
                  user.uid,
                  actorName,
                  userRole,
                  opay.id,
                  dec,
                  comment
                );
                await refreshData(user.uid, isAdmin);
                notify(`Outgoing payment ${opay.requestNo}: ${dec}`);
              }}
              onReviewExpense={async (exp, dec, comment) => {
                await reviewExpenseWorkflowRequest(
                  user.uid,
                  actorName,
                  userRole,
                  exp.id,
                  dec,
                  comment
                );
                await refreshData(user.uid, isAdmin);
                notify(`Expense decision: ${dec}`);
              }}
              onReviewPurchaseRequest={async (pr, dec, comment) => {
                await reviewPurchaseRequest(user.uid, actorName, userRole, pr.id, dec, comment);
                await refreshData(user.uid, isAdmin);
                notify(`Purchase request ${pr.requestNo}: ${dec}`);
              }}
              onReviewRefundRequest={async (ref, dec, comment) => {
                await reviewRefundRequest(
                  user.uid,
                  actorName,
                  userRole,
                  ref.id,
                  dec,
                  comment,
                  dataset.items
                );
                await refreshData(user.uid, isAdmin);
                notify(`Refund/Reversal ${ref.refundNo}: ${dec}`);
              }}
            />
          )}

          {activeModule === 'approval-logs' && canAccessModule(userRole, 'approval-logs') && (
            <ApprovalLogsView logs={dataset.approvalAuditLogs} currency={currency} />
          )}

          {/* ADMINISTRATION */}
          {activeModule === 'users' && isAdmin && (
            <UserManagementView
              users={adminUsers}
              accessRequests={pendingRequests}
              currentUid={user.uid}
              isSuperadmin={isSuperadmin}
              isPasswordSession={isPasswordSession}
              onProvisionWorker={async (input) => {
                const created = await provisionWorkerWithPassword(user.uid, actorName, input);
                await refreshData(user.uid, isAdmin);
                notify(`Assigned login @${created.username} (${input.role})`);
                return created;
              }}
              onUpdateMember={async (target, role: UserRole, status, department) => {
                await approveOrUpdateMemberRole(
                  user.uid,
                  actorName,
                  {
                    uid: target.uid,
                    displayName: target.displayName,
                    email: target.email,
                    username: target.username,
                  },
                  role,
                  status,
                  false,
                  department
                );
                await refreshData(user.uid, isAdmin);
                notify(`Updated access for ${target.displayName}`);
              }}
              onApproveRequest={async (req, role: UserRole, department) => {
                await approveOrUpdateMemberRole(
                  user.uid,
                  actorName,
                  { uid: req.uid, displayName: req.displayName, email: req.email },
                  role,
                  'Active',
                  true,
                  department
                );
                await refreshData(user.uid, isAdmin);
                notify(`Approved ${req.displayName}`);
              }}
              onRejectRequest={async (uid) => {
                await rejectAccessRequest(uid);
                await refreshData(user.uid, isAdmin);
                notify('Access request rejected', 'info');
              }}
              onRemoveMember={async (target) => {
                await removeWorkspaceMember(user.uid, actorName, {
                  uid: target.uid,
                  displayName: target.displayName,
                });
                await refreshData(user.uid, isAdmin);
                notify(`Removed ${target.displayName} from workspace`, 'info');
              }}
              onSendPasswordReset={async (emailOrUsername) => {
                const sentTo = await sendWorkerPasswordReset(emailOrUsername);
                notify(`Password reset email sent to ${sentTo}`);
                return sentTo;
              }}
              onChangeOwnPassword={async (curPw, newPw) => {
                await changeOwnPassword(curPw, newPw);
                notify('Your sign-in password was updated');
              }}
            />
          )}

          {activeModule === 'company' && isAdmin && (
            <CompanySettingsView
              company={dataset.company}
              isAdmin={isAdmin}
              onSave={async (profile: CompanyProfile) => {
                await saveCompanyProfile(user.uid, profile);
                await refreshData(user.uid, isAdmin);
                notify('Company profile updated');
              }}
            />
          )}

          {activeModule === 'manage-list' && isAdmin && (
            <ManageListsView
              items={dataset.manageLists}
              isAdmin={isAdmin}
              onAddItem={async (listName, listItem) => {
                await addManageListItem(user.uid, listName, listItem);
                await refreshData(user.uid, isAdmin);
                notify(`Added "${listItem}" to ${listName}`);
              }}
              onDeleteItem={async (item) => {
                await removeManageListItem(item.id);
                await refreshData(user.uid, isAdmin);
                notify('Option removed');
              }}
            />
          )}

          {activeModule === 'audit-logs' && isAdmin && (
            <AuditLogsView logs={auditLogs} onBackupJson={handleBackupJson} />
          )}

          {activeModule === 'backup-recovery' && isAdmin && (
            <BackupRecoveryView dataset={dataset} onBackupJson={handleBackupJson} />
          )}
        </main>
      </div>

      {/* Global Command Palette */}
      <CommandPalette
        open={commandOpen}
        userRole={userRole}
        dataset={dataset}
        modules={ALL_MODULES_FLAT}
        onClose={() => setCommandOpen(false)}
        onNavigate={(mod) => setActiveModule(mod)}
        onQuickCreate={(mod) => {
          setActiveModule(mod);
          openCreateModal(mod);
        }}
      />

      {/* Row Detail Inspector Drawer */}
      <RecordDrawer
        open={Boolean(drawerData)}
        title={drawerData?.title || ''}
        subtitle={drawerData?.subtitle}
        fields={drawerData?.fields || []}
        onClose={() => setDrawerData(null)}
        onEdit={
          drawerData?.editMod &&
          drawerData?.rawRow &&
          canMutateModule(userRole, drawerData.editMod) &&
          (!drawerData.lockEdit || isAdmin)
            ? () => openEditModal(drawerData.editMod!, drawerData.rawRow!)
            : undefined
        }
      />

      {/* Record Create/Edit Modal */}
      <RecordModal
        open={modalOpen}
        moduleKey={modalModule}
        editingRecord={editingRecord}
        dataset={dataset}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveCrud}
      />

      {/* Machine Maintenance Modal */}
      <MaintenanceModal
        machine={maintTarget}
        employees={dataset.employees}
        onClose={() => setMaintTarget(null)}
        onSubmit={async (payload: {
          machineId: string;
          machineName: string;
          maintenanceDate: string;
          maintenanceType: MaintenanceType;
          technicianName: string;
          cost: number;
          nextScheduledDate: string;
          notes: string;
        }) => {
          await logMachineMaintenance(user.uid, actorName, payload);
          await refreshData(user.uid, isAdmin);
          notify(`Logged ${payload.maintenanceType} service for ${payload.machineName}`);
        }}
      />

      {/* Printable Sales / Payment Receipt & Invoice Modal */}
      <ReceiptViewModal
        receipt={activeReceiptModal}
        company={dataset.company}
        currency={currency}
        onClose={() => setActiveReceiptModal(null)}
        onReprint={async (receipt) => {
          await incrementReceiptReprint(receipt);
          await refreshData(user.uid, isAdmin);
          setActiveReceiptModal({
            ...receipt,
            reprintCount: (receipt.reprintCount || 0) + 1,
          });
          notify(`Reprint recorded for ${receipt.receiptNo}`);
        }}
      />

      {/* Confirm Delete Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-[#063A7A]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">
              Delete Record
            </h3>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
              Permanently remove{' '}
              <span className="font-medium text-[#0F172A] dark:text-white">
                {confirmDelete.label}
              </span>
              ? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-[#0F172A] dark:text-white border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#13294B] rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#F06262] hover:bg-[#E05252] rounded-md"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto bg-white dark:bg-[#0D1E3A] border rounded-lg px-4 py-2.5 shadow-lg flex items-center gap-2.5 text-xs font-medium text-[#0F172A] dark:text-white ${
              t.tone === 'error'
                ? 'border-[#FCA5A5] dark:border-[#F06262]/60'
                : t.tone === 'info'
                  ? 'border-[#F9E2AF] dark:border-[#D4AF37]/60'
                  : 'border-[#E2E8F0] dark:border-[#1E3A5F]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-xs shrink-0 ${
                t.tone === 'error'
                  ? 'bg-[#F06262]'
                  : t.tone === 'info'
                    ? 'bg-[#D4AF37]'
                    : 'bg-[#0A4DA2]'
              }`}
            />
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-[#475569] hover:text-[#0F172A] dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
