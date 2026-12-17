import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  WORKSPACE_ID,
  db,
  getProvisionerAuth,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { clampStr, FIELD_LIMITS, todayIso } from '../lib/constraints';
import { NIGER_SANITARY_DEFAULT_PROFILE } from '../lib/companyDefaults';
import {
  DEFAULT_DEPARTMENT_BY_ROLE,
  isInternalPlantEmail,
  normalizeUsername,
  resolveLoginEmail,
} from '../lib/permissions';
import type {
  AccessRequest,
  ApprovalAuditLog,
  AuditLog,
  BomRecipe,
  CompanyProfile,
  Customer,
  CustomerLedgerEntry,
  CustomerPayment,
  Employee,
  ErpDataset,
  Expense,
  GoodsReleaseRequest,
  InventoryTransaction,
  InvoiceRecord,
  ItemMaster,
  Machine,
  MaintenanceLog,
  ManageListItem,
  OutgoingPaymentRequest,
  ProductionOrder,
  Purchase,
  PurchaseRequestRecord,
  QualityControlRecord,
  ReceiptRecord,
  RefundRequest,
  SaleItemRecord,
  SalesOrder,
  Supplier,
  UserDirectoryEntry,
  UserRole,
  WorkspaceMember,
} from '../types/erp';

const DEFAULT_MANAGE_LISTS: Array<[string, string]> = [
  ['Machine Type', 'CNC'],
  ['Machine Type', 'Press'],
  ['Machine Type', 'Lathe'],
  ['Machine Type', 'Drill'],
  ['Machine Type', 'Welding'],
  ['Machine Status', 'Active'],
  ['Machine Status', 'Under Maintenance'],
  ['Machine Status', 'Inactive'],
  ['Machine Status', 'Decommissioned'],
  ['Location', 'Floor A'],
  ['Location', 'Floor B'],
  ['Location', 'Warehouse'],
  ['Transaction Type', 'IN'],
  ['Transaction Type', 'OUT'],
  ['Transaction Type', 'ADJUST'],
  ['Unit', 'Kg'],
  ['Unit', 'Litre'],
  ['Unit', 'Piece'],
  ['Unit', 'Box'],
  ['Unit', 'Meter'],
  ['Unit', 'Ton'],
  ['Production Status', 'Pending'],
  ['Production Status', 'In Progress'],
  ['Production Status', 'Completed'],
  ['Production Status', 'On Hold'],
  ['Production Status', 'Cancelled'],
  ['Employee Role', 'Operator'],
  ['Employee Role', 'Supervisor'],
  ['Employee Role', 'Engineer'],
  ['Employee Role', 'Manager'],
  ['Employee Role', 'Inspector'],
  ['Shift Time', 'Morning (6AM-2PM)'],
  ['Shift Time', 'Afternoon (2PM-10PM)'],
  ['Shift Time', 'Night (10PM-6AM)'],
  ['Payment Terms', 'Net 30'],
  ['Payment Terms', 'Net 60'],
  ['Payment Terms', 'COD'],
  ['Payment Terms', 'Advance'],
  ['Expense Category', 'Materials'],
  ['Expense Category', 'Labour'],
  ['Expense Category', 'Utilities'],
  ['Expense Category', 'Maintenance'],
  ['Expense Category', 'Transport'],
  ['Expense Category', 'Admin'],
  ['Payment Method', 'Cash'],
  ['Payment Method', 'Transfer'],
  ['Payment Method', 'Cheque'],
  ['Payment Method', 'POS'],
  ['Expense Status', 'Pending'],
  ['Expense Status', 'Approved'],
  ['Expense Status', 'Rejected'],
  ['Expense Status', 'Paid'],
  ['Department', 'Production'],
  ['Department', 'Finance'],
  ['Department', 'HR'],
  ['Department', 'Logistics'],
  ['Defect Type', 'Dimensional'],
  ['Defect Type', 'Surface Defect'],
  ['Defect Type', 'Assembly Error'],
  ['Defect Type', 'Material Defect'],
];

function newId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export interface SessionBootstrapResult {
  authorized: boolean;
  isAdmin: boolean;
  isSuperadmin: boolean;
  member: WorkspaceMember | null;
  accessRequest: AccessRequest | null;
}

export async function bootstrapSessionUser(user: User): Promise<SessionBootstrapResult> {
  const uid = user.uid;
  const displayName = clampStr(user.displayName || user.email || 'Operator', FIELD_LIMITS.name);
  const email = clampStr(user.email || '', FIELD_LIMITS.email);
  const isBootstrapAdmin =
    Boolean(user.emailVerified) && email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  let isSuperadminUser = isBootstrapAdmin;
  if (!isSuperadminUser) {
    try {
      const superSnap = await getDoc(doc(db, 'superadmins', uid));
      isSuperadminUser = superSnap.exists();
    } catch {
      isSuperadminUser = false;
    }
  }

  let isAdminUser = isSuperadminUser;
  if (!isAdminUser) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      isAdminUser = adminSnap.exists();
    } catch {
      isAdminUser = false;
    }
  }

  let member: WorkspaceMember | null = null;
  try {
    const memberSnap = await getDoc(doc(db, 'members', uid));
    if (memberSnap.exists()) {
      member = { id: memberSnap.id, ...(memberSnap.data() as Omit<WorkspaceMember, 'id'>) };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `members/${uid}`);
  }

  if (isBootstrapAdmin) {
    const batch = writeBatch(db);
    let needsCommit = false;

    try {
      const superSnap = await getDoc(doc(db, 'superadmins', uid));
      if (!superSnap.exists()) {
        batch.set(doc(db, 'superadmins', uid), {
          uid,
          email,
          grantedBy: uid,
          createdAt: serverTimestamp(),
        });
        needsCommit = true;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `superadmins/${uid}`);
    }

    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      if (!adminSnap.exists()) {
        batch.set(doc(db, 'admins', uid), {
          uid,
          email,
          grantedBy: uid,
          createdAt: serverTimestamp(),
        });
        needsCommit = true;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `admins/${uid}`);
    }

    if (!member) {
      batch.set(doc(db, 'members', uid), {
        uid,
        displayName,
        username: normalizeUsername(email.split('@')[0] || 'executive.director'),
        role: 'Superadmin',
        department: 'Executive',
        status: 'Active',
        grantedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      needsCommit = true;
      member = {
        id: uid,
        uid,
        displayName,
        username: normalizeUsername(email.split('@')[0] || 'executive.director'),
        role: 'Superadmin',
        department: 'Executive',
        status: 'Active',
        grantedBy: uid,
      };
    } else if (member.role !== 'Superadmin' || member.status !== 'Active') {
      const nextDept = member.department || 'Executive';
      batch.update(doc(db, 'members', uid), {
        role: 'Superadmin',
        department: nextDept,
        status: 'Active',
        grantedBy: uid,
        updatedAt: serverTimestamp(),
      });
      needsCommit = true;
      member = {
        ...member,
        role: 'Superadmin',
        department: nextDept,
        status: 'Active',
      };
    }

    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (!userSnap.exists()) {
        batch.set(doc(db, 'users', uid), {
          uid,
          displayName,
          username: normalizeUsername(email.split('@')[0] || 'executive.director'),
          role: 'Superadmin',
          department: 'Executive',
          status: 'Active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', uid, 'private', 'info'), {
          uid,
          email,
          phone: '',
          department: 'Executive',
          updatedAt: serverTimestamp(),
        });
        needsCommit = true;
      } else {
        const uData = userSnap.data() as { role?: string; department?: string; status?: string };
        if (uData.role !== 'Superadmin' || uData.status !== 'Active') {
          batch.update(doc(db, 'users', uid), {
            role: 'Superadmin',
            department: uData.department || 'Executive',
            status: 'Active',
            updatedAt: serverTimestamp(),
          });
          needsCommit = true;
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }

    if (needsCommit) {
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `bootstrap/${uid}`);
      }
    }

    return {
      authorized: true,
      isAdmin: true,
      isSuperadmin: true,
      member,
      accessRequest: null,
    };
  }

  // Non-bootstrap user
  if (member && member.status === 'Active') {
    const resolvedSuperadmin = isSuperadminUser || member.role === 'Superadmin';
    const resolvedAdmin = resolvedSuperadmin || isAdminUser || member.role === 'Admin';
    return {
      authorized: true,
      isAdmin: resolvedAdmin,
      isSuperadmin: resolvedSuperadmin,
      member,
      accessRequest: null,
    };
  }

  // Check if Google-verified user already submitted an access request
  let accessRequest: AccessRequest | null = null;
  if (user.emailVerified) {
    try {
      const reqSnap = await getDoc(doc(db, 'access_requests', uid));
      if (reqSnap.exists()) {
        accessRequest = { id: reqSnap.id, ...(reqSnap.data() as Omit<AccessRequest, 'id'>) };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `access_requests/${uid}`);
    }
  }

  return {
    authorized: false,
    isAdmin: false,
    isSuperadmin: false,
    member,
    accessRequest,
  };
}

export async function submitAccessRequest(
  user: User,
  requestedRole: AccessRequest['requestedRole'],
  note: string,
  department?: string
): Promise<AccessRequest> {
  const uid = user.uid;
  const resolvedDept = clampStr(
    department || DEFAULT_DEPARTMENT_BY_ROLE[requestedRole],
    FIELD_LIMITS.category
  );
  const payload = {
    uid,
    displayName: clampStr(user.displayName || user.email || 'User', FIELD_LIMITS.name),
    email: clampStr(user.email || '', FIELD_LIMITS.email),
    requestedRole,
    department: resolvedDept,
    note: clampStr(note, 400),
    status: 'Pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'access_requests', uid), payload);
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid), {
        uid,
        displayName: payload.displayName,
        role: 'User',
        department: resolvedDept,
        status: 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: payload.email,
        phone: '',
        department: resolvedDept,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `access_requests/${uid}`);
  }

  return {
    id: uid,
    uid,
    displayName: payload.displayName,
    email: payload.email,
    requestedRole,
    department: resolvedDept,
    note: payload.note,
    status: 'Pending',
  };
}

async function fetchWorkspaceCollection<T>(colName: string): Promise<T[]> {
  try {
    const q = query(
      collection(db, colName),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })) as T[];
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colName);
  }
}

async function fetchOptionalWorkspaceCollection<T>(colName: string): Promise<T[]> {
  try {
    const q = query(
      collection(db, colName),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(300)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })) as T[];
  } catch {
    return [];
  }
}

export async function loadErpDataset(): Promise<ErpDataset> {
  let company: CompanyProfile | null = null;
  try {
    const companySnap = await getDoc(doc(db, 'company', 'profile'));
    if (companySnap.exists()) {
      company = companySnap.data() as CompanyProfile;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'company/profile');
  }

  const [
    manageLists,
    machines,
    items,
    inventoryTransactions,
    productionOrders,
    employees,
    suppliers,
    purchases,
    expenses,
    qualityControl,
    bomRecipes,
    maintenanceLogs,
    rawCustomers,
    salesOrders,
    saleItems,
    invoices,
    customerPayments,
    receipts,
    customerLedger,
    goodsReleases,
    outgoingPayments,
    purchaseRequests,
    refundRequests,
    approvalAuditLogs,
  ] = await Promise.all([
    fetchWorkspaceCollection<ManageListItem>('manage_lists'),
    fetchWorkspaceCollection<Machine>('machines'),
    fetchWorkspaceCollection<ItemMaster>('items'),
    fetchWorkspaceCollection<InventoryTransaction>('inventory_transactions'),
    fetchWorkspaceCollection<ProductionOrder>('production_orders'),
    fetchWorkspaceCollection<Employee>('employees'),
    fetchWorkspaceCollection<Supplier>('suppliers'),
    fetchWorkspaceCollection<Purchase>('purchases'),
    fetchWorkspaceCollection<Expense>('expenses'),
    fetchWorkspaceCollection<QualityControlRecord>('quality_control'),
    fetchWorkspaceCollection<BomRecipe>('bom_recipes'),
    fetchWorkspaceCollection<MaintenanceLog>('maintenance_logs'),
    fetchOptionalWorkspaceCollection<Customer>('customers'),
    fetchOptionalWorkspaceCollection<SalesOrder>('sales_orders'),
    fetchOptionalWorkspaceCollection<SaleItemRecord>('sale_items'),
    fetchOptionalWorkspaceCollection<InvoiceRecord>('invoices'),
    fetchOptionalWorkspaceCollection<CustomerPayment>('customer_payments'),
    fetchOptionalWorkspaceCollection<ReceiptRecord>('receipts'),
    fetchOptionalWorkspaceCollection<CustomerLedgerEntry>('customer_ledger'),
    fetchOptionalWorkspaceCollection<GoodsReleaseRequest>('goods_releases'),
    fetchOptionalWorkspaceCollection<OutgoingPaymentRequest>('outgoing_payments'),
    fetchOptionalWorkspaceCollection<PurchaseRequestRecord>('purchase_requests'),
    fetchOptionalWorkspaceCollection<RefundRequest>('refund_requests'),
    fetchOptionalWorkspaceCollection<ApprovalAuditLog>('approval_audit_logs'),
  ]);

  let customers = rawCustomers;
  if (rawCustomers.length > 0) {
    const contactResults = await Promise.allSettled(
      rawCustomers.map((c) => getDoc(doc(db, 'customers', c.id, 'private', 'contact')))
    );
    customers = rawCustomers.map((c, idx) => {
      const res = contactResults[idx];
      if (res && res.status === 'fulfilled' && res.value.exists()) {
        const priv = res.value.data() as { email?: string; phone?: string; address?: string };
        return {
          ...c,
          email: priv.email || '',
          phone: priv.phone || '',
          address: priv.address || '',
        };
      }
      return c;
    });
  }

  return {
    company,
    manageLists,
    machines,
    items,
    inventoryTransactions,
    productionOrders,
    employees,
    suppliers,
    purchases,
    expenses,
    qualityControl,
    bomRecipes,
    maintenanceLogs,
    customers,
    salesOrders,
    saleItems,
    invoices,
    customerPayments,
    receipts,
    customerLedger,
    goodsReleases,
    outgoingPayments,
    purchaseRequests,
    refundRequests,
    approvalAuditLogs,
  };
}

export async function appendAuditLog(
  actorUid: string,
  actorName: string,
  action: AuditLog['action'],
  entityType: string,
  entityId: string,
  summary: string
): Promise<void> {
  const logId = newId('aud');
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      workspaceId: WORKSPACE_ID,
      actorUid,
      actorName: clampStr(actorName, FIELD_LIMITS.name),
      action,
      entityType: clampStr(entityType, 60),
      entityId: clampStr(entityId, FIELD_LIMITS.id),
      summary: clampStr(summary, FIELD_LIMITS.summary),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `audit_logs/${logId}`);
  }
}

export async function ensureDefaultListsForAdmin(uid: string, existing: ManageListItem[]): Promise<void> {
  if (existing.length > 0) return;
  const batch = writeBatch(db);
  for (const [listName, listItem] of DEFAULT_MANAGE_LISTS) {
    const id = newId('lst');
    batch.set(doc(db, 'manage_lists', id), {
      workspaceId: WORKSPACE_ID,
      ownerId: uid,
      listName,
      listItem,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'manage_lists');
  }
}

export async function addManageListItem(uid: string, listName: string, listItem: string): Promise<void> {
  const id = newId('lst');
  try {
    await setDoc(doc(db, 'manage_lists', id), {
      workspaceId: WORKSPACE_ID,
      ownerId: uid,
      listName: clampStr(listName, FIELD_LIMITS.category),
      listItem: clampStr(listItem, FIELD_LIMITS.name),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `manage_lists/${id}`);
  }
}

export async function removeManageListItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'manage_lists', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `manage_lists/${id}`);
  }
}

export async function saveCompanyProfile(uid: string, profile: CompanyProfile): Promise<void> {
  const path = 'company/profile';
  const payload = {
    name: clampStr(profile.name || NIGER_SANITARY_DEFAULT_PROFILE.name, FIELD_LIMITS.companyName),
    address: clampStr(profile.address, FIELD_LIMITS.address),
    city: clampStr(profile.city, FIELD_LIMITS.cityStateCountry),
    state: clampStr(profile.state, FIELD_LIMITS.cityStateCountry),
    country: clampStr(profile.country, FIELD_LIMITS.cityStateCountry),
    postalCode: clampStr(profile.postalCode, FIELD_LIMITS.postalCode),
    phone: clampStr(profile.phone, FIELD_LIMITS.phone),
    email: clampStr(profile.email || '', FIELD_LIMITS.email),
    website: clampStr(profile.website || '', FIELD_LIMITS.email),
    currency: clampStr(profile.currency || '₦', FIELD_LIMITS.currency),
    logoDataUrl: profile.logoDataUrl || '',
    allowBackorders: Boolean(profile.allowBackorders),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(doc(db, 'company', 'profile'));
    if (existingSnap.exists()) {
      await updateDoc(doc(db, 'company', 'profile'), payload);
    } else {
      await setDoc(doc(db, 'company', 'profile'), payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ─── Generic & Specialized Entity Saves ────────────────────────────────────

export async function saveMachine(
  uid: string,
  actorName: string,
  data: Omit<Machine, 'id' | 'workspaceId' | 'ownerId'>,
  editId?: string
): Promise<string> {
  const id = editId || newId('mch');
  const fields = {
    machineId: clampStr(data.machineId, FIELD_LIMITS.shortCode),
    machineName: clampStr(data.machineName, FIELD_LIMITS.name),
    type: clampStr(data.type, FIELD_LIMITS.category),
    location: clampStr(data.location, FIELD_LIMITS.category),
    capacityPerDay: Number(data.capacityPerDay) || 0,
    status: data.status,
    lastMaintenance: clampStr(data.lastMaintenance, FIELD_LIMITS.date),
    nextMaintenance: clampStr(data.nextMaintenance, FIELD_LIMITS.date),
    remark: clampStr(data.remark, FIELD_LIMITS.remark),
    updatedAt: serverTimestamp(),
  };

  try {
    if (editId) {
      await updateDoc(doc(db, 'machines', id), fields);
      await appendAuditLog(uid, actorName, 'UPDATE', 'Machine', id, `Updated machine ${fields.machineName}`);
    } else {
      await setDoc(doc(db, 'machines', id), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
      await appendAuditLog(uid, actorName, 'CREATE', 'Machine', id, `Registered machine ${fields.machineName}`);
    }
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `machines/${id}`);
  }
  return id;
}

export async function saveItem(
  uid: string,
  actorName: string,
  data: Omit<ItemMaster, 'id' | 'workspaceId' | 'ownerId'>,
  editId?: string
): Promise<string> {
  const id = editId || newId('itm');
  const fields = {
    sku: clampStr(data.sku, FIELD_LIMITS.shortCode),
    itemName: clampStr(data.itemName, FIELD_LIMITS.longName),
    itemType: data.itemType,
    unit: clampStr(data.unit, FIELD_LIMITS.unit),
    reorderLevel: Math.max(0, Number(data.reorderLevel) || 0),
    standardCost: Math.max(0, Number(data.standardCost) || 0),
    remark: clampStr(data.remark, FIELD_LIMITS.remark),
    updatedAt: serverTimestamp(),
  };

  try {
    if (editId) {
      await updateDoc(doc(db, 'items', id), fields);
      await appendAuditLog(uid, actorName, 'UPDATE', 'Item', id, `Updated item ${fields.itemName}`);
    } else {
      await setDoc(doc(db, 'items', id), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
      await appendAuditLog(uid, actorName, 'CREATE', 'Item', id, `Created item ${fields.itemName} (${fields.sku})`);
    }
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `items/${id}`);
  }
  return id;
}

export async function recordInventoryTransaction(
  uid: string,
  actorName: string,
  data: Omit<InventoryTransaction, 'id' | 'workspaceId' | 'ownerId'>
): Promise<string> {
  const id = newId('inv');
  const qty = Number(data.quantity);
  const payload = {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    itemId: data.itemId,
    itemName: clampStr(data.itemName, FIELD_LIMITS.longName),
    unit: clampStr(data.unit, FIELD_LIMITS.unit),
    transactionType: data.transactionType,
    quantity: qty,
    transactionDate: clampStr(data.transactionDate || todayIso(), FIELD_LIMITS.date),
    referenceType: data.referenceType,
    referenceId: clampStr(data.referenceId, FIELD_LIMITS.id),
    remark: clampStr(data.remark, FIELD_LIMITS.remark),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'inventory_transactions', id), payload);
    await appendAuditLog(
      uid,
      actorName,
      data.transactionType === 'OUT' ? 'STOCK_OUT' : 'STOCK_IN',
      'Inventory',
      id,
      `${data.transactionType} ${qty} ${payload.unit} of ${payload.itemName}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `inventory_transactions/${id}`);
  }
  return id;
}

export async function saveProductionOrder(
  uid: string,
  actorName: string,
  data: Omit<ProductionOrder, 'id' | 'workspaceId' | 'ownerId'>,
  editId?: string
): Promise<string> {
  const id = editId || newId('po');
  const fields = {
    poId: clampStr(data.poId, FIELD_LIMITS.shortCode),
    productName: clampStr(data.productName, FIELD_LIMITS.longName),
    productItemId: clampStr(data.productItemId, FIELD_LIMITS.id),
    batchNo: clampStr(data.batchNo, FIELD_LIMITS.shortCode),
    startDate: clampStr(data.startDate, FIELD_LIMITS.date),
    endDate: clampStr(data.endDate, FIELD_LIMITS.date),
    materialsUsed: clampStr(data.materialsUsed, FIELD_LIMITS.materialsUsed),
    machineId: clampStr(data.machineId, FIELD_LIMITS.id),
    machineName: clampStr(data.machineName, FIELD_LIMITS.name),
    operatorId: clampStr(data.operatorId, FIELD_LIMITS.id),
    operatorName: clampStr(data.operatorName, FIELD_LIMITS.name),
    plannedQty: Math.max(0, Number(data.plannedQty) || 0),
    actualQty: Math.max(0, Number(data.actualQty) || 0),
    status: data.status,
    materialsIssued: Boolean(data.materialsIssued),
    remark: clampStr(data.remark, FIELD_LIMITS.remark),
    updatedAt: serverTimestamp(),
  };

  try {
    if (editId) {
      await updateDoc(doc(db, 'production_orders', id), fields);
      await appendAuditLog(uid, actorName, 'UPDATE', 'ProductionOrder', id, `Updated PO ${fields.poId} (${fields.status})`);
    } else {
      await setDoc(doc(db, 'production_orders', id), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
      await appendAuditLog(uid, actorName, 'CREATE', 'ProductionOrder', id, `Created PO ${fields.poId} for ${fields.productName}`);
    }
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `production_orders/${id}`);
  }
  return id;
}

export async function completeOrderWithBomStock(
  uid: string,
  actorName: string,
  order: ProductionOrder,
  bomLines: BomRecipe[],
  allItems: ItemMaster[]
): Promise<void> {
  const batch = writeBatch(db);
  const dateStr = todayIso();
  const outputQty = order.actualQty > 0 ? order.actualQty : order.plannedQty;

  batch.update(doc(db, 'production_orders', order.id), {
    status: 'Completed',
    actualQty: outputQty,
    endDate: order.endDate || dateStr,
    materialsIssued: true,
    updatedAt: serverTimestamp(),
  });

  if (!order.materialsIssued) {
    for (const line of bomLines) {
      const consumedQty = Math.round(line.qtyPerUnit * outputQty * 1000) / 1000;
      if (consumedQty > 0) {
        const txId = newId('inv');
        batch.set(doc(db, 'inventory_transactions', txId), {
          workspaceId: WORKSPACE_ID,
          ownerId: uid,
          itemId: line.componentItemId,
          itemName: line.componentName,
          unit: line.unit,
          transactionType: 'OUT',
          quantity: consumedQty,
          transactionDate: dateStr,
          referenceType: 'PRODUCTION',
          referenceId: order.id,
          remark: `BOM consumption for ${order.poId}`,
          createdAt: serverTimestamp(),
        });
      }
    }
  }

  if (order.productItemId && outputQty > 0) {
    const productItem = allItems.find((i) => i.id === order.productItemId);
    if (productItem) {
      const txId = newId('inv');
      batch.set(doc(db, 'inventory_transactions', txId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        itemId: productItem.id,
        itemName: productItem.itemName,
        unit: productItem.unit,
        transactionType: 'IN',
        quantity: outputQty,
        transactionDate: dateStr,
        referenceType: 'PRODUCTION',
        referenceId: order.id,
        remark: `Finished output from ${order.poId}`,
        createdAt: serverTimestamp(),
      });
    }
  }

  const audId = newId('aud');
  batch.set(doc(db, 'audit_logs', audId), {
    workspaceId: WORKSPACE_ID,
    actorUid: uid,
    actorName: clampStr(actorName, FIELD_LIMITS.name),
    action: 'STOCK_OUT',
    entityType: 'ProductionOrder',
    entityId: order.id,
    summary: `Completed ${order.poId} (${outputQty} units) and posted ledger movements`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `production_orders/${order.id}`);
  }
}

export async function saveEmployee(
  uid: string,
  actorName: string,
  data: Omit<Employee, 'id' | 'workspaceId' | 'ownerId'>,
  editId?: string
): Promise<string> {
  const id = editId || newId('emp');
  const batch = writeBatch(db);
  const baseFields = {
    name: clampStr(data.name, FIELD_LIMITS.name),
    role: clampStr(data.role, FIELD_LIMITS.category),
    shiftTime: clampStr(data.shiftTime, FIELD_LIMITS.category),
    department: clampStr(data.department, FIELD_LIMITS.category),
    remark: clampStr(data.remark, FIELD_LIMITS.remark),
    updatedAt: serverTimestamp(),
  };

  const privRef = doc(db, 'employees', id, 'private', 'contact');
  let privExists = false;
  if (editId) {
    batch.update(doc(db, 'employees', id), baseFields);
    try {
      const privSnap = await getDoc(privRef);
      privExists = privSnap.exists();
    } catch {
      privExists = false;
    }
  } else {
    batch.set(doc(db, 'employees', id), {
      workspaceId: WORKSPACE_ID,
      ownerId: uid,
      ...baseFields,
      createdAt: serverTimestamp(),
    });
  }

  const privFields = {
    email: clampStr(data.email || '', FIELD_LIMITS.email),
    phone: clampStr(data.phone || '', FIELD_LIMITS.phone),
    address: '',
    updatedAt: serverTimestamp(),
  };

  if (privExists) {
    batch.update(privRef, privFields);
  } else {
    batch.set(privRef, {
      ownerId: uid,
      ...privFields,
    });
  }

  try {
    await batch.commit();
    await appendAuditLog(uid, actorName, editId ? 'UPDATE' : 'CREATE', 'Employee', id, `${editId ? 'Updated' : 'Added'} employee ${baseFields.name}`);
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `employees/${id}`);
  }
  return id;
}

export async function loadEmployeePrivateContact(id: string): Promise<{ email: string; phone: string }> {
  try {
    const snap = await getDoc(doc(db, 'employees', id, 'private', 'contact'));
    if (!snap.exists()) return { email: '', phone: '' };
    const d = snap.data();
    return { email: String(d.email || ''), phone: String(d.phone || '') };
  } catch {
    return { email: '', phone: '' };
  }
}

export async function saveSupplier(
  uid: string,
  actorName: string,
  data: Omit<Supplier, 'id' | 'workspaceId' | 'ownerId'>,
  editId?: string
): Promise<string> {
  const id = editId || newId('sup');
  const batch = writeBatch(db);
  const baseFields = {
    supplierName: clampStr(data.supplierName, FIELD_LIMITS.longName),
    company: clampStr(data.company, FIELD_LIMITS.longName),
    productsSupplied: clampStr(data.productsSupplied, FIELD_LIMITS.productsSupplied),
    paymentTerms: clampStr(data.paymentTerms, FIELD_LIMITS.category),
    updatedAt: serverTimestamp(),
  };

  const privRef = doc(db, 'suppliers', id, 'private', 'contact');
  let privExists = false;
  if (editId) {
    batch.update(doc(db, 'suppliers', id), baseFields);
    try {
      const privSnap = await getDoc(privRef);
      privExists = privSnap.exists();
    } catch {
      privExists = false;
    }
  } else {
    batch.set(doc(db, 'suppliers', id), {
      workspaceId: WORKSPACE_ID,
      ownerId: uid,
      ...baseFields,
      createdAt: serverTimestamp(),
    });
  }

  const privFields = {
    email: clampStr(data.email || '', FIELD_LIMITS.email),
    phone: clampStr(data.phone || '', FIELD_LIMITS.phone),
    address: clampStr(data.address || '', FIELD_LIMITS.address),
    updatedAt: serverTimestamp(),
  };

  if (privExists) {
    batch.update(privRef, privFields);
  } else {
    batch.set(privRef, {
      ownerId: uid,
      ...privFields,
    });
  }

  try {
    await batch.commit();
    await appendAuditLog(uid, actorName, editId ? 'UPDATE' : 'CREATE', 'Supplier', id, `${editId ? 'Updated' : 'Added'} supplier ${baseFields.supplierName}`);
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `suppliers/${id}`);
  }
  return id;
}

export async function loadSupplierPrivateContact(
  id: string
): Promise<{ email: string; phone: string; address: string }> {
  try {
    const snap = await getDoc(doc(db, 'suppliers', id, 'private', 'contact'));
    if (!snap.exists()) return { email: '', phone: '', address: '' };
    const d = snap.data();
    return {
      email: String(d.email || ''),
      phone: String(d.phone || ''),
      address: String(d.address || ''),
    };
  } catch {
    return { email: '', phone: '', address: '' };
  }
}

export async function savePurchase(
  uid: string,
  actorName: string,
  data: Omit<Purchase, 'id' | 'workspaceId' | 'ownerId'>,
  editId?: string
): Promise<string> {
  const id = editId || newId('pur');
  const qty = Math.max(0.0001, Number(data.quantity) || 1);
  const price = Math.max(0, Number(data.unitPrice) || 0);
  const fields = {
    poNumber: clampStr(data.poNumber, FIELD_LIMITS.shortCode),
    supplierId: clampStr(data.supplierId, FIELD_LIMITS.id),
    supplierName: clampStr(data.supplierName, FIELD_LIMITS.longName),
    itemId: clampStr(data.itemId, FIELD_LIMITS.id),
    itemName: clampStr(data.itemName, FIELD_LIMITS.longName),
    quantity: qty,
    unitPrice: price,
    totalCost: Math.round(qty * price * 100) / 100,
    deliveryDate: clampStr(data.deliveryDate, FIELD_LIMITS.date),
    receivedToInventory: Boolean(data.receivedToInventory),
    remark: clampStr(data.remark, FIELD_LIMITS.remark),
    updatedAt: serverTimestamp(),
  };

  try {
    if (editId) {
      await updateDoc(doc(db, 'purchases', id), fields);
      await appendAuditLog(uid, actorName, 'UPDATE', 'Purchase', id, `Updated Purchase ${fields.poNumber}`);
    } else {
      await setDoc(doc(db, 'purchases', id), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
      await appendAuditLog(uid, actorName, 'CREATE', 'Purchase', id, `Created Purchase ${fields.poNumber} for ${fields.itemName}`);
    }
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `purchases/${id}`);
  }
  return id;
}

export async function receivePurchaseToStock(
  uid: string,
  actorName: string,
  purchase: Purchase,
  item: ItemMaster
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'purchases', purchase.id), {
    receivedToInventory: true,
    updatedAt: serverTimestamp(),
  });

  const txId = newId('inv');
  batch.set(doc(db, 'inventory_transactions', txId), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    itemId: item.id,
    itemName: item.itemName,
    unit: item.unit,
    transactionType: 'IN',
    quantity: purchase.quantity,
    transactionDate: purchase.deliveryDate || todayIso(),
    referenceType: 'PURCHASE',
    referenceId: purchase.id,
    remark: `Received PO ${purchase.poNumber} from ${purchase.supplierName}`,
    createdAt: serverTimestamp(),
  });

  const audId = newId('aud');
  batch.set(doc(db, 'audit_logs', audId), {
    workspaceId: WORKSPACE_ID,
    actorUid: uid,
    actorName: clampStr(actorName, FIELD_LIMITS.name),
    action: 'STOCK_IN',
    entityType: 'Purchase',
    entityId: purchase.id,
    summary: `Received ${purchase.quantity} ${item.unit} of ${item.itemName} from ${purchase.poNumber}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `purchases/${purchase.id}`);
  }
}

export async function saveExpense(
  uid: string,
  actorName: string,
  data: Omit<Expense, 'id' | 'workspaceId' | 'ownerId'>,
  editId?: string
): Promise<string> {
  const id = editId || newId('exp');
  const fields = {
    category: clampStr(data.category, FIELD_LIMITS.category),
    amount: Math.max(0.01, Number(data.amount) || 0.01),
    date: clampStr(data.date || todayIso(), FIELD_LIMITS.date),
    description: clampStr(data.description, FIELD_LIMITS.description),
    paymentMethod: clampStr(data.paymentMethod, 60),
    vendor: clampStr(data.vendor, FIELD_LIMITS.longName),
    approvedBy: clampStr(data.approvedBy, FIELD_LIMITS.name),
    status: data.status,
    department: clampStr(data.department, FIELD_LIMITS.category),
    updatedAt: serverTimestamp(),
  };

  try {
    if (editId) {
      await updateDoc(doc(db, 'expenses', id), fields);
      await appendAuditLog(uid, actorName, 'UPDATE', 'Expense', id, `Updated ${fields.category} expense (${fields.status})`);
    } else {
      await setDoc(doc(db, 'expenses', id), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
      await appendAuditLog(uid, actorName, 'CREATE', 'Expense', id, `Logged ${fields.category} expense of ${fields.amount}`);
    }
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `expenses/${id}`);
  }
  return id;
}

export async function saveQualityControl(
  uid: string,
  actorName: string,
  data: Omit<QualityControlRecord, 'id' | 'workspaceId' | 'ownerId'>,
  editId?: string
): Promise<string> {
  const id = editId || newId('qc');
  const checked = Math.max(0, Math.round(Number(data.qtyChecked) || 0));
  const defective = Math.min(checked, Math.max(0, Math.round(Number(data.qtyDefective) || 0)));
  const fields = {
    productionOrderId: clampStr(data.productionOrderId, FIELD_LIMITS.id),
    orderId: clampStr(data.orderId, FIELD_LIMITS.shortCode),
    batchNo: clampStr(data.batchNo, FIELD_LIMITS.shortCode),
    inspectionDate: clampStr(data.inspectionDate || todayIso(), FIELD_LIMITS.date),
    inspectedItems: clampStr(data.inspectedItems, 200),
    inspectorName: clampStr(data.inspectorName, FIELD_LIMITS.name),
    defectType: clampStr(data.defectType, FIELD_LIMITS.category),
    qtyChecked: checked,
    qtyDefective: defective,
    qcStatus: data.qcStatus,
    remark: clampStr(data.remark, FIELD_LIMITS.remark),
    updatedAt: serverTimestamp(),
  };

  try {
    if (editId) {
      await updateDoc(doc(db, 'quality_control', id), fields);
      await appendAuditLog(uid, actorName, 'UPDATE', 'QualityControl', id, `Updated QC for ${fields.orderId}`);
    } else {
      await setDoc(doc(db, 'quality_control', id), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
      await appendAuditLog(uid, actorName, 'CREATE', 'QualityControl', id, `Logged QC ${fields.qcStatus} for ${fields.orderId}`);
    }
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `quality_control/${id}`);
  }
  return id;
}

export async function saveBomRecipe(
  uid: string,
  actorName: string,
  data: Omit<BomRecipe, 'id' | 'workspaceId' | 'ownerId'>,
  editId?: string
): Promise<string> {
  const id = editId || newId('bom');
  const fields = {
    productItemId: data.productItemId,
    productName: clampStr(data.productName, FIELD_LIMITS.longName),
    componentItemId: data.componentItemId,
    componentName: clampStr(data.componentName, FIELD_LIMITS.longName),
    qtyPerUnit: Math.max(0.0001, Number(data.qtyPerUnit) || 1),
    unit: clampStr(data.unit, FIELD_LIMITS.unit),
    remark: clampStr(data.remark, FIELD_LIMITS.description),
    updatedAt: serverTimestamp(),
  };

  try {
    if (editId) {
      await updateDoc(doc(db, 'bom_recipes', id), fields);
    } else {
      await setDoc(doc(db, 'bom_recipes', id), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
    await appendAuditLog(uid, actorName, editId ? 'UPDATE' : 'CREATE', 'BOM', id, `${fields.productName} <- ${fields.qtyPerUnit} ${fields.unit} ${fields.componentName}`);
  } catch (err) {
    handleFirestoreError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `bom_recipes/${id}`);
  }
  return id;
}

export async function logMachineMaintenance(
  uid: string,
  actorName: string,
  data: Omit<MaintenanceLog, 'id' | 'workspaceId' | 'ownerId'>
): Promise<string> {
  const id = newId('mnt');
  const batch = writeBatch(db);
  batch.set(doc(db, 'maintenance_logs', id), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    machineId: data.machineId,
    machineName: clampStr(data.machineName, FIELD_LIMITS.name),
    maintenanceDate: clampStr(data.maintenanceDate || todayIso(), FIELD_LIMITS.date),
    maintenanceType: data.maintenanceType,
    technicianName: clampStr(data.technicianName, FIELD_LIMITS.name),
    cost: Math.max(0, Number(data.cost) || 0),
    nextScheduledDate: clampStr(data.nextScheduledDate, FIELD_LIMITS.date),
    notes: clampStr(data.notes, FIELD_LIMITS.remark),
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, 'machines', data.machineId), {
    lastMaintenance: clampStr(data.maintenanceDate || todayIso(), FIELD_LIMITS.date),
    nextMaintenance: clampStr(data.nextScheduledDate, FIELD_LIMITS.date),
    status: 'Active',
    updatedAt: serverTimestamp(),
  });

  const audId = newId('aud');
  batch.set(doc(db, 'audit_logs', audId), {
    workspaceId: WORKSPACE_ID,
    actorUid: uid,
    actorName: clampStr(actorName, FIELD_LIMITS.name),
    action: 'CREATE',
    entityType: 'MaintenanceLog',
    entityId: id,
    summary: `Logged ${data.maintenanceType} maintenance on ${data.machineName}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `maintenance_logs/${id}`);
  }
  return id;
}

export async function deleteEntityRecord(
  uid: string,
  actorName: string,
  colName: string,
  id: string,
  label: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, colName, id));
    await appendAuditLog(uid, actorName, 'DELETE', colName, id, `Deleted ${label}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${colName}/${id}`);
  }
}

// ─── Admin Directory, Access Requests & Audit Logs ──────────────────────────

export async function loadAdminDirectory(): Promise<{
  users: UserDirectoryEntry[];
  accessRequests: AccessRequest[];
  auditLogs: AuditLog[];
}> {
  const fetchCollection = async <T,>(
    path: string,
    q: ReturnType<typeof query>
  ): Promise<T[]> => {
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Record<string, unknown>),
      })) as T[];
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const [rawUsers, accessRequests, rawAuditLogs] = await Promise.all([
    fetchCollection<UserDirectoryEntry>('users', query(collection(db, 'users'), limit(100))),
    fetchCollection<AccessRequest>(
      'access_requests',
      query(collection(db, 'access_requests'), limit(50))
    ),
    fetchCollection<AuditLog>(
      'audit_logs',
      query(collection(db, 'audit_logs'), where('workspaceId', '==', WORKSPACE_ID), limit(150))
    ),
  ]);

  const privateInfos = await Promise.allSettled(
    rawUsers.map((u) => getDoc(doc(db, 'users', u.uid, 'private', 'info')))
  );

  const users = rawUsers.map((u, idx) => {
    const res = privateInfos[idx];
    if (res && res.status === 'fulfilled' && res.value.exists()) {
      const priv = res.value.data() as { email?: string; phone?: string; department?: string };
      return {
        ...u,
        email: u.email || priv.email || '',
        phone: u.phone || priv.phone || '',
        department: u.department || priv.department || DEFAULT_DEPARTMENT_BY_ROLE[u.role],
      };
    }
    return {
      ...u,
      department: u.department || DEFAULT_DEPARTMENT_BY_ROLE[u.role],
    };
  });

  const auditLogs = [...rawAuditLogs]
    .sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    })
    .slice(0, 100);

  return { users, accessRequests, auditLogs };
}

export interface ProvisionWorkerInput {
  displayName: string;
  username: string;
  workEmail?: string;
  password: string;
  role: UserRole;
  department: string;
}

export async function provisionWorkerWithPassword(
  adminUid: string,
  adminName: string,
  input: ProvisionWorkerInput
): Promise<{ uid: string; loginEmail: string; username: string }> {
  const cleanName = clampStr(input.displayName, FIELD_LIMITS.name);
  const username = clampStr(normalizeUsername(input.username || cleanName), 60);
  if (!username || username.length < 2) {
    throw new Error('Enter a valid username (at least 2 letters or numbers).');
  }
  if (!input.password || input.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const trimmedWorkEmail = (input.workEmail || '').trim().toLowerCase();
  const loginEmail = clampStr(
    trimmedWorkEmail || resolveLoginEmail(username),
    FIELD_LIMITS.email
  );
  const department = clampStr(
    input.department || DEFAULT_DEPARTMENT_BY_ROLE[input.role],
    FIELD_LIMITS.category
  );

  const secondaryAuth = await getProvisionerAuth();
  let newUid = '';

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, loginEmail, input.password);
    newUid = cred.user.uid;
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => undefined);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/email-already-in-use') {
      throw new Error(
        `An account already exists for "${loginEmail}". Choose another username or email.`
      );
    }
    if (code === 'auth/weak-password') {
      throw new Error('Password is too weak. Use at least 6 characters.');
    }
    if (code === 'auth/invalid-email') {
      throw new Error('The username or email address format is invalid.');
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Email/Password login is disabled in Firebase Console. Enable Authentication -> Sign-in method -> Email/Password first.'
      );
    }
    throw err instanceof Error ? err : new Error('Failed to create worker authentication account.');
  } finally {
    await signOut(secondaryAuth).catch(() => undefined);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'members', newUid), {
    uid: newUid,
    displayName: cleanName,
    username,
    role: input.role,
    department,
    status: 'Active',
    grantedBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', newUid), {
    uid: newUid,
    displayName: cleanName,
    username,
    role: input.role,
    department,
    status: 'Active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', newUid, 'private', 'info'), {
    uid: newUid,
    email: loginEmail,
    phone: '',
    department,
    updatedAt: serverTimestamp(),
  });

  if (input.role === 'Admin' || input.role === 'Superadmin') {
    batch.set(doc(db, 'admins', newUid), {
      uid: newUid,
      email: loginEmail,
      grantedBy: adminUid,
      createdAt: serverTimestamp(),
    });
  }

  if (input.role === 'Superadmin') {
    batch.set(doc(db, 'superadmins', newUid), {
      uid: newUid,
      email: loginEmail,
      grantedBy: adminUid,
      createdAt: serverTimestamp(),
    });
  }

  const audId = newId('aud');
  batch.set(doc(db, 'audit_logs', audId), {
    workspaceId: WORKSPACE_ID,
    actorUid: adminUid,
    actorName: clampStr(adminName, FIELD_LIMITS.name),
    action: 'ROLE_CHANGE',
    entityType: 'User',
    entityId: newUid,
    summary: `Assigned login @${username} (${loginEmail}) for ${cleanName} as ${input.role} [${department}]`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `members/${newUid}`);
  }

  return { uid: newUid, loginEmail, username };
}

export async function approveOrUpdateMemberRole(
  adminUid: string,
  adminName: string,
  targetUser: { uid: string; displayName: string; email?: string; username?: string },
  role: UserRole,
  status: 'Active' | 'Suspended',
  fromRequest?: boolean,
  department?: string
): Promise<void> {
  const batch = writeBatch(db);
  const memberRef = doc(db, 'members', targetUser.uid);
  const resolvedDept = clampStr(
    department || DEFAULT_DEPARTMENT_BY_ROLE[role],
    FIELD_LIMITS.category
  );

  const [memberSnap, adminSnap, superSnap, privSnap] = await Promise.all([
    getDoc(memberRef),
    getDoc(doc(db, 'admins', targetUser.uid)),
    getDoc(doc(db, 'superadmins', targetUser.uid)),
    getDoc(doc(db, 'users', targetUser.uid, 'private', 'info')),
  ]);

  if (memberSnap.exists()) {
    batch.update(memberRef, {
      displayName: clampStr(targetUser.displayName, FIELD_LIMITS.name),
      ...(targetUser.username ? { username: clampStr(targetUser.username, 60) } : {}),
      role,
      department: resolvedDept,
      status,
      grantedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(memberRef, {
      uid: targetUser.uid,
      displayName: clampStr(targetUser.displayName, FIELD_LIMITS.name),
      ...(targetUser.username ? { username: clampStr(targetUser.username, 60) } : {}),
      role,
      department: resolvedDept,
      status,
      grantedBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'users', targetUser.uid), {
    displayName: clampStr(targetUser.displayName, FIELD_LIMITS.name),
    role,
    department: resolvedDept,
    status,
    updatedAt: serverTimestamp(),
  });

  if (privSnap.exists()) {
    batch.update(doc(db, 'users', targetUser.uid, 'private', 'info'), {
      department: resolvedDept,
      updatedAt: serverTimestamp(),
    });
  }

  const shouldBeAdmin = status === 'Active' && (role === 'Admin' || role === 'Superadmin');
  const shouldBeSuperadmin = status === 'Active' && role === 'Superadmin';

  if (shouldBeAdmin && !adminSnap.exists()) {
    batch.set(doc(db, 'admins', targetUser.uid), {
      uid: targetUser.uid,
      email: clampStr(targetUser.email || 'admin@erp.plant', FIELD_LIMITS.email),
      grantedBy: adminUid,
      createdAt: serverTimestamp(),
    });
  } else if (!shouldBeAdmin && adminSnap.exists() && targetUser.uid !== adminUid) {
    batch.delete(doc(db, 'admins', targetUser.uid));
  }

  if (shouldBeSuperadmin && !superSnap.exists()) {
    batch.set(doc(db, 'superadmins', targetUser.uid), {
      uid: targetUser.uid,
      email: clampStr(targetUser.email || 'superadmin@erp.plant', FIELD_LIMITS.email),
      grantedBy: adminUid,
      createdAt: serverTimestamp(),
    });
  } else if (!shouldBeSuperadmin && superSnap.exists() && targetUser.uid !== adminUid) {
    batch.delete(doc(db, 'superadmins', targetUser.uid));
  }

  if (fromRequest) {
    batch.update(doc(db, 'access_requests', targetUser.uid), {
      status: 'Approved',
      updatedAt: serverTimestamp(),
    });
  }

  const audId = newId('aud');
  batch.set(doc(db, 'audit_logs', audId), {
    workspaceId: WORKSPACE_ID,
    actorUid: adminUid,
    actorName: clampStr(adminName, FIELD_LIMITS.name),
    action: 'ROLE_CHANGE',
    entityType: 'User',
    entityId: targetUser.uid,
    summary: `Set ${targetUser.displayName} role=${role}, dept=${resolvedDept}, status=${status}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `members/${targetUser.uid}`);
  }
}

export async function removeWorkspaceMember(
  adminUid: string,
  adminName: string,
  targetUser: { uid: string; displayName: string }
): Promise<void> {
  if (targetUser.uid === adminUid) {
    throw new Error('You cannot remove your own Executive Director account.');
  }

  const [memberSnap, userSnap, privSnap, adminSnap, superSnap] = await Promise.all([
    getDoc(doc(db, 'members', targetUser.uid)),
    getDoc(doc(db, 'users', targetUser.uid)),
    getDoc(doc(db, 'users', targetUser.uid, 'private', 'info')),
    getDoc(doc(db, 'admins', targetUser.uid)),
    getDoc(doc(db, 'superadmins', targetUser.uid)),
  ]);

  const batch = writeBatch(db);
  if (memberSnap.exists()) batch.delete(doc(db, 'members', targetUser.uid));
  if (adminSnap.exists()) batch.delete(doc(db, 'admins', targetUser.uid));
  if (superSnap.exists()) batch.delete(doc(db, 'superadmins', targetUser.uid));
  if (privSnap.exists()) batch.delete(doc(db, 'users', targetUser.uid, 'private', 'info'));
  if (userSnap.exists()) batch.delete(doc(db, 'users', targetUser.uid));

  const audId = newId('aud');
  batch.set(doc(db, 'audit_logs', audId), {
    workspaceId: WORKSPACE_ID,
    actorUid: adminUid,
    actorName: clampStr(adminName, FIELD_LIMITS.name),
    action: 'ROLE_CHANGE',
    entityType: 'User',
    entityId: targetUser.uid,
    summary: `Removed ${targetUser.displayName} from workspace access directory`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `members/${targetUser.uid}`);
  }
}

export async function sendWorkerPasswordReset(emailOrUsername: string): Promise<string> {
  const resolved = resolveLoginEmail(emailOrUsername);
  if (!resolved) {
    throw new Error('Enter a valid email address.');
  }
  if (isInternalPlantEmail(resolved)) {
    throw new Error(
      `Account "${resolved}" uses an internal plant username without an external email inbox. Ask the Executive Director to suspend it or create a new username.`
    );
  }
  await sendPasswordResetEmail(auth, resolved);
  return resolved;
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('No active password session found.');
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
  await reauthenticateWithCredential(currentUser, cred);
  await updatePassword(currentUser, newPassword);
}

export async function rejectAccessRequest(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'access_requests', uid), {
      status: 'Rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `access_requests/${uid}`);
  }
}

// ─── Explicit User-Triggered Sample Dataset Loader ──────────────────────────

export async function seedSampleManufacturingData(
  uid: string,
  actorName: string,
  existing: ErpDataset
): Promise<boolean> {
  if (existing.machines.length > 0 || existing.items.length > 0) {
    return false;
  }

  const batch = writeBatch(db);
  const nowDate = todayIso();
  const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
  const daysAhead = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

  // Company Profile
  batch.set(doc(db, 'company', 'profile'), {
    name: NIGER_SANITARY_DEFAULT_PROFILE.name,
    address: NIGER_SANITARY_DEFAULT_PROFILE.address,
    city: NIGER_SANITARY_DEFAULT_PROFILE.city,
    state: NIGER_SANITARY_DEFAULT_PROFILE.state,
    country: NIGER_SANITARY_DEFAULT_PROFILE.country,
    postalCode: NIGER_SANITARY_DEFAULT_PROFILE.postalCode,
    phone: NIGER_SANITARY_DEFAULT_PROFILE.phone,
    email: NIGER_SANITARY_DEFAULT_PROFILE.email || '',
    website: NIGER_SANITARY_DEFAULT_PROFILE.website || '',
    currency: NIGER_SANITARY_DEFAULT_PROFILE.currency,
    logoDataUrl: NIGER_SANITARY_DEFAULT_PROFILE.logoDataUrl,
    allowBackorders: false,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });

  // Machines
  const m1 = newId('mch');
  const m2 = newId('mch');
  const m3 = newId('mch');
  const machinesData = [
    {
      id: m1,
      machineId: 'CNC-01',
      machineName: 'Haas VF-2 CNC Mill',
      type: 'CNC',
      location: 'Floor A',
      capacityPerDay: 240,
      status: 'Active',
      lastMaintenance: daysAgo(18),
      nextMaintenance: daysAhead(12),
      remark: 'Primary precision milling unit',
    },
    {
      id: m2,
      machineId: 'PRS-02',
      machineName: 'Hydraulic Press 150T',
      type: 'Press',
      location: 'Floor A',
      capacityPerDay: 400,
      status: 'Active',
      lastMaintenance: daysAgo(40),
      nextMaintenance: daysAhead(4),
      remark: 'Due for hydraulic seal inspection',
    },
    {
      id: m3,
      machineId: 'LTH-03',
      machineName: 'Mazak Turning Lathe',
      type: 'Lathe',
      location: 'Floor B',
      capacityPerDay: 180,
      status: 'Under Maintenance',
      lastMaintenance: daysAgo(95),
      nextMaintenance: daysAgo(2),
      remark: 'Spindle bearing calibration overdue',
    },
  ];
  for (const m of machinesData) {
    const { id, ...rest } = m;
    batch.set(doc(db, 'machines', id), {
      workspaceId: WORKSPACE_ID,
      ownerId: uid,
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Items Master
  const itSteel = newId('itm');
  const itAlu = newId('itm');
  const itOil = newId('itm');
  const itBracket = newId('itm');
  const itemsData = [
    {
      id: itSteel,
      sku: 'RM-STL-304',
      itemName: 'Stainless Steel Sheet 304',
      itemType: 'RAW',
      unit: 'Kg',
      reorderLevel: 250,
      standardCost: 4200,
      remark: '2mm cold-rolled grade 304',
    },
    {
      id: itAlu,
      sku: 'RM-ALU-6061',
      itemName: 'Aluminum Billet 6061',
      itemType: 'RAW',
      unit: 'Kg',
      reorderLevel: 180,
      standardCost: 3600,
      remark: 'Extruded aerospace billet',
    },
    {
      id: itOil,
      sku: 'CS-LUB-46',
      itemName: 'Hydraulic Coolant ISO 46',
      itemType: 'CONSUMABLE',
      unit: 'Litre',
      reorderLevel: 60,
      standardCost: 2800,
      remark: 'CNC & Press lubrication',
    },
    {
      id: itBracket,
      sku: 'FG-BRK-90',
      itemName: 'Heavy Mounting Bracket 90mm',
      itemType: 'FINISHED',
      unit: 'Piece',
      reorderLevel: 100,
      standardCost: 14500,
      remark: 'Finished assembly SKU',
    },
  ];
  for (const it of itemsData) {
    const { id, ...rest } = it;
    batch.set(doc(db, 'items', id), {
      workspaceId: WORKSPACE_ID,
      ownerId: uid,
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Inventory Ledger (IN & OUT for perpetual stock math)
  const txRows = [
    { itemId: itSteel, itemName: 'Stainless Steel Sheet 304', unit: 'Kg', transactionType: 'IN', quantity: 900, transactionDate: daysAgo(22), referenceType: 'PURCHASE', referenceId: 'PUR-1001', remark: 'Initial stock receipt' },
    { itemId: itSteel, itemName: 'Stainless Steel Sheet 304', unit: 'Kg', transactionType: 'OUT', quantity: 480, transactionDate: daysAgo(6), referenceType: 'PRODUCTION', referenceId: 'PO-2026-01', remark: 'Issued to Bracket batch' },
    { itemId: itAlu, itemName: 'Aluminum Billet 6061', unit: 'Kg', transactionType: 'IN', quantity: 400, transactionDate: daysAgo(15), referenceType: 'PURCHASE', referenceId: 'PUR-1002', remark: 'Vendor batch receipt' },
    { itemId: itAlu, itemName: 'Aluminum Billet 6061', unit: 'Kg', transactionType: 'OUT', quantity: 270, transactionDate: daysAgo(3), referenceType: 'PRODUCTION', referenceId: 'PO-2026-02', remark: 'Issued to Floor A' },
    { itemId: itOil, itemName: 'Hydraulic Coolant ISO 46', unit: 'Litre', transactionType: 'IN', quantity: 80, transactionDate: daysAgo(19), referenceType: 'MANUAL', referenceId: '', remark: 'Drum replenishment' },
    { itemId: itOil, itemName: 'Hydraulic Coolant ISO 46', unit: 'Litre', transactionType: 'OUT', quantity: 42, transactionDate: daysAgo(4), referenceType: 'MANUAL', referenceId: '', remark: 'Machine top-up' },
    { itemId: itBracket, itemName: 'Heavy Mounting Bracket 90mm', unit: 'Piece', transactionType: 'IN', quantity: 310, transactionDate: daysAgo(5), referenceType: 'PRODUCTION', referenceId: 'PO-2026-01', remark: 'Completed work order' },
  ];
  for (const tx of txRows) {
    batch.set(doc(db, 'inventory_transactions', newId('inv')), {
      workspaceId: WORKSPACE_ID,
      ownerId: uid,
      ...tx,
      createdAt: serverTimestamp(),
    });
  }

  // BOM Recipe
  batch.set(doc(db, 'bom_recipes', newId('bom')), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    productItemId: itBracket,
    productName: 'Heavy Mounting Bracket 90mm',
    componentItemId: itSteel,
    componentName: 'Stainless Steel Sheet 304',
    qtyPerUnit: 1.5,
    unit: 'Kg',
    remark: 'Primary blank per bracket',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Employees & Suppliers
  const emp1 = newId('emp');
  const emp2 = newId('emp');
  batch.set(doc(db, 'employees', emp1), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    name: 'Chidi Okonkwo',
    role: 'Operator',
    shiftTime: 'Morning (6AM-2PM)',
    department: 'Production',
    remark: 'Lead CNC machinist',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'employees', emp2), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    name: 'Amina Bello',
    role: 'Inspector',
    shiftTime: 'Morning (6AM-2PM)',
    department: 'Production',
    remark: 'ISO dimensional QC lead',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const sup1 = newId('sup');
  batch.set(doc(db, 'suppliers', sup1), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    supplierName: 'Apex Metals Supply',
    company: 'Apex Metals & Alloys Ltd',
    productsSupplied: 'Stainless Steel Sheet 304',
    paymentTerms: 'Net 30',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Production Orders
  const po1 = newId('po');
  const po2 = newId('po');
  batch.set(doc(db, 'production_orders', po1), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    poId: 'PO-2026-01',
    productName: 'Heavy Mounting Bracket 90mm',
    productItemId: itBracket,
    batchNo: 'BCH-2601',
    startDate: daysAgo(7),
    endDate: daysAgo(5),
    materialsUsed: 'Stainless Steel Sheet 304',
    machineId: m1,
    machineName: 'Haas VF-2 CNC Mill',
    operatorId: emp1,
    operatorName: 'Chidi Okonkwo',
    plannedQty: 320,
    actualQty: 310,
    status: 'Completed',
    materialsIssued: true,
    remark: '96.9% plan attainment',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'production_orders', po2), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    poId: 'PO-2026-02',
    productName: 'Heavy Mounting Bracket 90mm',
    productItemId: itBracket,
    batchNo: 'BCH-2602',
    startDate: daysAgo(2),
    endDate: daysAhead(2),
    materialsUsed: 'Aluminum Billet 6061',
    machineId: m2,
    machineName: 'Hydraulic Press 150T',
    operatorId: emp1,
    operatorName: 'Chidi Okonkwo',
    plannedQty: 450,
    actualQty: 260,
    status: 'In Progress',
    materialsIssued: false,
    remark: 'Active shift batch',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Purchases (with slight price variance for analytics demo)
  batch.set(doc(db, 'purchases', newId('pur')), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    poNumber: 'PUR-1001',
    supplierId: sup1,
    supplierName: 'Apex Metals Supply',
    itemId: itSteel,
    itemName: 'Stainless Steel Sheet 304',
    quantity: 500,
    unitPrice: 4000,
    totalCost: 2000000,
    deliveryDate: daysAgo(22),
    receivedToInventory: true,
    remark: 'Contract baseline rate',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'purchases', newId('pur')), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    poNumber: 'PUR-1004',
    supplierId: sup1,
    supplierName: 'Apex Metals Supply',
    itemId: itSteel,
    itemName: 'Stainless Steel Sheet 304',
    quantity: 300,
    unitPrice: 4950,
    totalCost: 1485000,
    deliveryDate: nowDate,
    receivedToInventory: false,
    remark: 'Spot surcharge order',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Expenses (chronological across 4 months)
  const expRows = [
    { category: 'Utilities', amount: 340000, date: daysAgo(90), description: 'Plant grid power & diesel', paymentMethod: 'Transfer', vendor: 'Eko Industrial Power', approvedBy: 'Amina Bello', status: 'Paid', department: 'Production' },
    { category: 'Maintenance', amount: 280000, date: daysAgo(60), description: 'CNC coolant pump replacement', paymentMethod: 'Transfer', vendor: 'Apex Metals Supply', approvedBy: 'Amina Bello', status: 'Paid', department: 'Production' },
    { category: 'Labour', amount: 420000, date: daysAgo(30), description: 'Overtime shift allowance', paymentMethod: 'Transfer', vendor: 'Payroll', approvedBy: 'Amina Bello', status: 'Approved', department: 'HR' },
    { category: 'Transport', amount: 1150000, date: daysAgo(5), description: 'Expedited steel freight charter', paymentMethod: 'Transfer', vendor: 'Metro Freight', approvedBy: 'Amina Bello', status: 'Pending', department: 'Logistics' },
  ];
  for (const e of expRows) {
    batch.set(doc(db, 'expenses', newId('exp')), {
      workspaceId: WORKSPACE_ID,
      ownerId: uid,
      ...e,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Quality Control
  batch.set(doc(db, 'quality_control', newId('qc')), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    productionOrderId: po1,
    orderId: 'PO-2026-01',
    batchNo: 'BCH-2601',
    inspectionDate: daysAgo(5),
    inspectedItems: 'Heavy Mounting Bracket 90mm',
    inspectorName: 'Amina Bello',
    defectType: 'Dimensional',
    qtyChecked: 310,
    qtyDefective: 6,
    qcStatus: 'Pass',
    remark: 'Within 2% tolerance',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'quality_control', newId('qc')), {
    workspaceId: WORKSPACE_ID,
    ownerId: uid,
    productionOrderId: po2,
    orderId: 'PO-2026-02',
    batchNo: 'BCH-2602',
    inspectionDate: daysAgo(1),
    inspectedItems: 'Heavy Mounting Bracket 90mm',
    inspectorName: 'Amina Bello',
    defectType: 'Surface Defect',
    qtyChecked: 120,
    qtyDefective: 16,
    qcStatus: 'Fail',
    remark: 'Press die scuffing detected',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'audit_logs', newId('aud')), {
    workspaceId: WORKSPACE_ID,
    actorUid: uid,
    actorName: clampStr(actorName, FIELD_LIMITS.name),
    action: 'SEED',
    entityType: 'Workspace',
    entityId: WORKSPACE_ID,
    summary: 'Loaded sample manufacturing plant dataset',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_sample');
  }
  return true;
}
