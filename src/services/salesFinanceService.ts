import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Transaction,
} from 'firebase/firestore';
import {
  WORKSPACE_ID,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { clampStr, FIELD_LIMITS, todayIso } from '../lib/constraints';
import {
  computeSaleSummary,
  resolveSalePaymentStatus,
  round2,
} from '../lib/salesCalculations';
import type {
  ApprovalAuditLog,
  ApprovalRequestType,
  AuditLog,
  Customer,
  CustomerLedgerEntry,
  CustomerPayment,
  Expense,
  GoodsReleaseRequest,
  InvoiceRecord,
  ItemMaster,
  OutgoingPaymentRequest,
  PaymentMethodType,
  PurchaseRequestRecord,
  ReceiptRecord,
  RefundRequest,
  SaleLineItem,
  SalesOrder,
  UserRole,
} from '../types/erp';

function newId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function makeCode(prefix: string): string {
  const datePart = todayIso().replace(/-/g, '').slice(2);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${datePart}-${rand}`;
}

function buildSafeIdempotencyId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || `idem_${Date.now().toString(36)}`;
}

function getTxError(err: unknown, op: OperationType, path: string): never {
  if (err instanceof Error && !err.message.startsWith('{')) {
    if (
      err.message.includes('Duplicate') ||
      err.message.includes('Insufficient stock') ||
      err.message.includes('Only the Executive Director') ||
      err.message.includes('already been') ||
      err.message.includes('must be Approved') ||
      err.message.includes('inactive') ||
      err.message.includes('suspended') ||
      err.message.includes('exceeds') ||
      err.message.includes('comment') ||
      err.message.includes('Missing')
    ) {
      throw err;
    }
  }
  handleFirestoreError(err, op, path);
}

function writeApprovalAuditInTx(
  tx: Transaction,
  params: {
    actorUid: string;
    actorName: string;
    actorRole: UserRole;
    action: ApprovalAuditLog['action'];
    requestType: ApprovalRequestType;
    requestId: string;
    requestRef: string;
    amount: number;
    comment?: string;
  }
): void {
  const id = newId('apaud');
  tx.set(doc(db, 'approval_audit_logs', id), {
    workspaceId: WORKSPACE_ID,
    actorUid: params.actorUid,
    actorName: clampStr(params.actorName, FIELD_LIMITS.name),
    actorRole: clampStr(params.actorRole, 60),
    action: params.action,
    requestType: params.requestType,
    requestId: clampStr(params.requestId, FIELD_LIMITS.id),
    requestRef: clampStr(params.requestRef, FIELD_LIMITS.shortCode),
    amount: Math.max(0, round2(params.amount)),
    comment: clampStr(params.comment || '', FIELD_LIMITS.description),
    createdAt: serverTimestamp(),
  });
}

function writeSystemAuditInTx(
  tx: Transaction,
  actorUid: string,
  actorName: string,
  action: AuditLog['action'],
  entityType: string,
  entityId: string,
  summary: string
): void {
  const id = newId('aud');
  tx.set(doc(db, 'audit_logs', id), {
    workspaceId: WORKSPACE_ID,
    actorUid,
    actorName: clampStr(actorName, FIELD_LIMITS.name),
    action,
    entityType: clampStr(entityType, 60),
    entityId: clampStr(entityId, FIELD_LIMITS.id),
    summary: clampStr(summary, FIELD_LIMITS.summary),
    createdAt: serverTimestamp(),
  });
}

// ─── Customer Profile & PII Operations ──────────────────────────────────────

export interface CustomerFormInput {
  customerCode?: string;
  name: string;
  category: string;
  phone: string;
  email: string;
  address: string;
  dateRegistered: string;
  creditLimit: number;
  openingBalance: number;
  status: 'Active' | 'Inactive' | 'Suspended';
  notes: string;
}

export async function saveCustomer(
  uid: string,
  actorName: string,
  data: CustomerFormInput,
  editId?: string
): Promise<string> {
  const id = editId || newId('cust');
  const cleanName = clampStr(data.name, FIELD_LIMITS.companyName);
  if (!cleanName) throw new Error('Customer name or company name is required.');

  const cleanCode = clampStr(data.customerCode || makeCode('CUST'), FIELD_LIMITS.shortCode);
  const openingBal = Math.max(0, round2(Number(data.openingBalance) || 0));
  const creditLim = Math.max(0, round2(Number(data.creditLimit) || 0));
  const dateReg = clampStr(data.dateRegistered || todayIso(), FIELD_LIMITS.date);

  try {
    if (editId) {
      const batch = writeBatch(db);
      batch.update(doc(db, 'customers', id), {
        customerCode: cleanCode,
        name: cleanName,
        category: clampStr(data.category || 'Distributor', FIELD_LIMITS.category),
        creditLimit: creditLim,
        status: data.status,
        notes: clampStr(data.notes || '', FIELD_LIMITS.remark),
        updatedAt: serverTimestamp(),
      });

      const privRef = doc(db, 'customers', id, 'private', 'contact');
      const privSnap = await getDoc(privRef);
      const privFields = {
        email: clampStr(data.email || '', FIELD_LIMITS.email),
        phone: clampStr(data.phone || '', FIELD_LIMITS.phone),
        address: clampStr(data.address || '', FIELD_LIMITS.address),
        updatedAt: serverTimestamp(),
      };
      if (privSnap.exists()) {
        batch.update(privRef, privFields);
      } else {
        batch.set(privRef, { ownerId: uid, ...privFields });
      }

      const audId = newId('aud');
      batch.set(doc(db, 'audit_logs', audId), {
        workspaceId: WORKSPACE_ID,
        actorUid: uid,
        actorName: clampStr(actorName, FIELD_LIMITS.name),
        action: 'UPDATE',
        entityType: 'Customer',
        entityId: id,
        summary: `Updated customer ${cleanName} (${cleanCode})`,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      return id;
    }

    await runTransaction(db, async (tx) => {
      const custRef = doc(db, 'customers', id);
      tx.set(custRef, {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        customerCode: cleanCode,
        name: cleanName,
        category: clampStr(data.category || 'Distributor', FIELD_LIMITS.category),
        dateRegistered: dateReg,
        creditLimit: creditLim,
        openingBalance: openingBal,
        totalPurchases: 0,
        totalPaid: 0,
        outstandingBalance: openingBal,
        orderCount: 0,
        lastPurchaseDate: '',
        status: data.status,
        notes: clampStr(data.notes || '', FIELD_LIMITS.remark),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'customers', id, 'private', 'contact'), {
        ownerId: uid,
        email: clampStr(data.email || '', FIELD_LIMITS.email),
        phone: clampStr(data.phone || '', FIELD_LIMITS.phone),
        address: clampStr(data.address || '', FIELD_LIMITS.address),
        updatedAt: serverTimestamp(),
      });

      if (openingBal > 0) {
        tx.set(doc(db, 'customer_ledger', newId('cled')), {
          workspaceId: WORKSPACE_ID,
          ownerId: uid,
          customerId: id,
          customerName: cleanName,
          entryDate: dateReg,
          entryType: 'OPENING',
          description: `Opening balance brought forward for ${cleanCode}`,
          referenceType: 'OPENING',
          referenceId: id,
          referenceNo: cleanCode,
          debit: openingBal,
          credit: 0,
          balanceAfter: openingBal,
          actorUid: uid,
          actorName: clampStr(actorName, FIELD_LIMITS.name),
          createdAt: serverTimestamp(),
        });
      }

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'CREATE',
        'Customer',
        id,
        `Registered customer ${cleanName} (${cleanCode}) with credit limit ${creditLim}`
      );
    });
  } catch (err) {
    getTxError(err, editId ? OperationType.UPDATE : OperationType.CREATE, `customers/${id}`);
  }

  return id;
}

export async function loadCustomerPrivateContact(
  customerId: string
): Promise<{ email: string; phone: string; address: string }> {
  try {
    const snap = await getDoc(doc(db, 'customers', customerId, 'private', 'contact'));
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

export async function loadAllCustomersWithContacts(): Promise<Customer[]> {
  const q = query(
    collection(db, 'customers'),
    where('workspaceId', '==', WORKSPACE_ID),
    limit(200)
  );
  const snap = await getDocs(q);
  const raw = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Customer, 'id'>),
  }));

  const contacts = await Promise.allSettled(
    raw.map((c) => getDoc(doc(db, 'customers', c.id, 'private', 'contact')))
  );

  return raw.map((c, idx) => {
    const res = contacts[idx];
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

// ─── Sales Transaction Creation ─────────────────────────────────────────────

export interface CreateSaleOrderInput {
  customerId: string;
  saleDate: string;
  dueDate?: string;
  transactionType: 'Full Payment' | 'Part Payment' | 'Credit Sale';
  paymentMethod: PaymentMethodType;
  initialPaymentAmount: number;
  bankReference?: string;
  taxRate: number;
  notes?: string;
  items: Array<Pick<SaleLineItem, 'itemId' | 'sku' | 'itemName' | 'unit' | 'quantity' | 'unitPrice' | 'discountAmount'>>;
  allowBackorders: boolean;
  submitGoodsRelease: boolean;
  idempotencyKey: string;
  currentStockByItem: Map<string, number>;
  customerContact?: { email?: string; phone?: string; address?: string };
}

export interface CreateSaleResult {
  saleId: string;
  invoiceNo: string;
  invoiceReceiptId: string;
  paymentId?: string;
  releaseId?: string;
  creditExceptionRequired: boolean;
}

export async function createSaleOrder(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  input: CreateSaleOrderInput
): Promise<CreateSaleResult> {
  if (!input.items || input.items.length === 0) {
    throw new Error('Add at least one product to the sales order.');
  }

  const summary = computeSaleSummary(input.items, input.taxRate);
  if (summary.lines.length === 0 || summary.totalQuantity <= 0) {
    throw new Error('Enter valid positive quantities for selected products.');
  }

  // Stock availability verification (unless company policy allows backorders)
  if (!input.allowBackorders) {
    for (const line of summary.lines) {
      const available = input.currentStockByItem.get(line.itemId) ?? 0;
      if (line.quantity > available + 0.0001) {
        throw new Error(
          `Insufficient stock for ${line.itemName} (${line.sku}): requested ${line.quantity} ${line.unit}, available ${available} ${line.unit}.`
        );
      }
    }
  }

  let initialPay = Math.max(0, round2(Number(input.initialPaymentAmount) || 0));
  if (input.transactionType === 'Full Payment' && initialPay <= 0) {
    initialPay = summary.grandTotal;
  }
  if (input.transactionType === 'Credit Sale') {
    initialPay = 0;
  }
  if (initialPay > summary.grandTotal + 0.01) {
    throw new Error('Initial payment cannot exceed the calculated grand total.');
  }
  if (initialPay > summary.grandTotal) {
    initialPay = summary.grandTotal;
  }

  const saleId = newId('sale');
  const invoiceNo = makeCode('INV');
  const invoiceId = newId('invdoc');
  const invReceiptId = newId('rcp');
  const invReceiptNo = makeCode('INVRCP');
  const idemId = buildSafeIdempotencyId(`sale_${input.idempotencyKey}`);
  const saleDate = clampStr(input.saleDate || todayIso(), FIELD_LIMITS.date);
  const dueDate = clampStr(input.dueDate || '', FIELD_LIMITS.date);
  const nowDateTime = new Date().toISOString().replace('T', ' ').slice(0, 19);

  let createdPaymentId: string | undefined;
  let createdReleaseId: string | undefined;
  let creditExceptionFlag = false;

  try {
    await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'idempotency_keys', idemId);
      const custRef = doc(db, 'customers', input.customerId);
      const [idemSnap, custSnap] = await Promise.all([tx.get(idemRef), tx.get(custRef)]);

      if (idemSnap.exists()) {
        throw new Error('Duplicate sale submission prevented: this order has already been recorded.');
      }
      if (!custSnap.exists()) {
        throw new Error('Selected customer record does not exist.');
      }

      const cust = custSnap.data() as Omit<Customer, 'id'>;
      if (cust.status !== 'Active') {
        throw new Error(
          `Customer account "${cust.name}" is ${cust.status}. Only Active customers can place new orders.`
        );
      }

      const prevOutstanding = round2(Number(cust.outstandingBalance) || 0);
      const newOutstanding = round2(prevOutstanding + summary.grandTotal);
      const projectedNetAfterInitialPay = round2(prevOutstanding + summary.grandTotal - initialPay);
      const creditLimit = round2(Number(cust.creditLimit) || 0);

      creditExceptionFlag =
        creditLimit > 0 && projectedNetAfterInitialPay > creditLimit + 0.01;

      tx.set(idemRef, {
        workspaceId: WORKSPACE_ID,
        actorUid: uid,
        action: 'CREATE_SALE',
        createdAt: serverTimestamp(),
      });

      const releaseStatus = input.submitGoodsRelease ? 'Pending Approval' : 'Not Requested';

      tx.set(doc(db, 'sales_orders', saleId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        invoiceNo,
        receiptNo: invReceiptNo,
        customerId: input.customerId,
        customerCode: clampStr(cust.customerCode, FIELD_LIMITS.shortCode),
        customerName: clampStr(cust.name, FIELD_LIMITS.companyName),
        saleDate,
        dueDate,
        transactionType: input.transactionType,
        paymentMethod: input.paymentMethod,
        totalQuantity: summary.totalQuantity,
        subtotal: summary.subtotal,
        discountTotal: summary.discountTotal,
        taxRate: summary.taxRate,
        taxTotal: summary.taxTotal,
        grandTotal: summary.grandTotal,
        // Pending payments NEVER count as paid or reduce debt until ED approves
        amountPaid: 0,
        pendingPaymentAmount: initialPay,
        outstandingAmount: summary.grandTotal,
        paymentStatus: 'Unpaid',
        releaseStatus,
        creditExceptionRequired: creditExceptionFlag,
        creditExceptionApproved: false,
        processedByUid: uid,
        processedByName: clampStr(actorName, FIELD_LIMITS.name),
        notes: clampStr(input.notes || '', FIELD_LIMITS.remark),
        idempotencyKey: clampStr(input.idempotencyKey, FIELD_LIMITS.id),
        items: summary.lines,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (const line of summary.lines) {
        tx.set(doc(db, 'sale_items', newId('sitm')), {
          workspaceId: WORKSPACE_ID,
          ownerId: uid,
          saleId,
          invoiceNo,
          customerId: input.customerId,
          saleDate,
          itemId: line.itemId,
          sku: clampStr(line.sku, FIELD_LIMITS.shortCode),
          itemName: clampStr(line.itemName, FIELD_LIMITS.longName),
          unit: clampStr(line.unit, FIELD_LIMITS.unit),
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          discountAmount: line.discountAmount,
          lineTotal: line.lineTotal,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'invoices', invoiceId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        invoiceNo,
        saleId,
        customerId: input.customerId,
        customerCode: clampStr(cust.customerCode, FIELD_LIMITS.shortCode),
        customerName: clampStr(cust.name, FIELD_LIMITS.companyName),
        issueDate: saleDate,
        dueDate,
        grandTotal: summary.grandTotal,
        amountPaid: 0,
        balanceDue: summary.grandTotal,
        status: 'Unpaid',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Generate Formal INVOICE document (NOT proof of payment!)
      tx.set(doc(db, 'receipts', invReceiptId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        receiptNo: invReceiptNo,
        invoiceNo,
        documentKind: 'INVOICE',
        saleId,
        paymentId: '',
        customerId: input.customerId,
        customerCode: clampStr(cust.customerCode, FIELD_LIMITS.shortCode),
        customerName: clampStr(cust.name, FIELD_LIMITS.companyName),
        customerPhone: clampStr(input.customerContact?.phone || '', FIELD_LIMITS.phone),
        customerEmail: clampStr(input.customerContact?.email || '', FIELD_LIMITS.email),
        customerAddress: clampStr(input.customerContact?.address || '', FIELD_LIMITS.address),
        transactionDateTime: nowDateTime,
        paymentMethod: input.paymentMethod,
        processedByName: clampStr(actorName, FIELD_LIMITS.name),
        subtotal: summary.subtotal,
        discountTotal: summary.discountTotal,
        taxTotal: summary.taxTotal,
        grandTotal: summary.grandTotal,
        amountPaid: 0,
        previousBalance: prevOutstanding,
        remainingBalance: newOutstanding,
        paymentStatus: 'Unpaid',
        items: summary.lines,
        reprintCount: 0,
        notes: initialPay > 0
          ? `Proforma / Sales Invoice. Initial payment of ${initialPay.toLocaleString()} submitted for Executive Director confirmation.`
          : clampStr(input.notes || 'Sales Invoice issued awaiting payment & goods release authorization.', FIELD_LIMITS.remark),
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'customer_ledger', newId('cled')), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        customerId: input.customerId,
        customerName: clampStr(cust.name, FIELD_LIMITS.companyName),
        entryDate: saleDate,
        entryType: 'SALE',
        description: `Sales Invoice ${invoiceNo} (${summary.lines.length} product line${summary.lines.length > 1 ? 's' : ''})`,
        referenceType: 'SALE',
        referenceId: saleId,
        referenceNo: invoiceNo,
        debit: summary.grandTotal,
        credit: 0,
        balanceAfter: newOutstanding,
        actorUid: uid,
        actorName: clampStr(actorName, FIELD_LIMITS.name),
        createdAt: serverTimestamp(),
      });

      tx.update(custRef, {
        totalPurchases: round2((Number(cust.totalPurchases) || 0) + summary.grandTotal),
        outstandingBalance: newOutstanding,
        orderCount: (Number(cust.orderCount) || 0) + 1,
        lastPurchaseDate: saleDate,
        updatedAt: serverTimestamp(),
      });

      if (initialPay > 0) {
        const payId = newId('cpay');
        const payRef = makeCode('PAY');
        createdPaymentId = payId;
        tx.set(doc(db, 'customer_payments', payId), {
          workspaceId: WORKSPACE_ID,
          ownerId: uid,
          paymentRef: payRef,
          customerId: input.customerId,
          customerCode: clampStr(cust.customerCode, FIELD_LIMITS.shortCode),
          customerName: clampStr(cust.name, FIELD_LIMITS.companyName),
          saleId,
          invoiceNo,
          amount: initialPay,
          paymentMethod: input.paymentMethod,
          paymentDate: saleDate,
          bankReference: clampStr(input.bankReference || '', 120),
          evidenceNote: clampStr(
            input.transactionType === 'Full Payment'
              ? `Full payment recorded at sale creation for ${invoiceNo}`
              : `Initial part payment recorded at sale creation for ${invoiceNo}`,
            400
          ),
          notes: clampStr(input.notes || '', 400),
          status: 'Pending Approval',
          submittedByUid: uid,
          submittedByName: clampStr(actorName, FIELD_LIMITS.name),
          reviewedByUid: '',
          reviewedByName: '',
          reviewComment: '',
          receiptId: '',
          receiptNo: '',
          idempotencyKey: clampStr(`${input.idempotencyKey}_pay`, FIELD_LIMITS.id),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        writeApprovalAuditInTx(tx, {
          actorUid: uid,
          actorName,
          actorRole,
          action: 'SUBMIT',
          requestType: 'INCOMING_PAYMENT',
          requestId: payId,
          requestRef: payRef,
          amount: initialPay,
          comment: `Submitted initial ${input.paymentMethod} payment against ${invoiceNo}`,
        });
      }

      if (input.submitGoodsRelease) {
        const relId = newId('rel');
        const relNo = makeCode('REL');
        createdReleaseId = relId;
        tx.set(doc(db, 'goods_releases', relId), {
          workspaceId: WORKSPACE_ID,
          ownerId: uid,
          releaseNo: relNo,
          saleId,
          invoiceNo,
          customerId: input.customerId,
          customerCode: clampStr(cust.customerCode, FIELD_LIMITS.shortCode),
          customerName: clampStr(cust.name, FIELD_LIMITS.companyName),
          items: summary.lines,
          totalOrderValue: summary.grandTotal,
          amountPaid: 0,
          outstandingBalance: newOutstanding,
          reason: clampStr(
            creditExceptionFlag
              ? `Customer release for ${invoiceNo} (CREDIT LIMIT EXCEPTION: projected balance ${newOutstanding} exceeds limit ${creditLimit})`
              : `Standard warehouse goods release for ${invoiceNo}`,
            400
          ),
          requestedReleaseDate: saleDate,
          creditExceptionRequested: creditExceptionFlag,
          creditExceptionApproved: false,
          status: 'Pending Approval',
          stockDeducted: false,
          submittedByUid: uid,
          submittedByName: clampStr(actorName, FIELD_LIMITS.name),
          reviewedByUid: '',
          reviewedByName: '',
          reviewComment: '',
          dispatchedByUid: '',
          dispatchedByName: '',
          dispatchedAtIso: '',
          dispatchNotes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        writeApprovalAuditInTx(tx, {
          actorUid: uid,
          actorName,
          actorRole,
          action: 'SUBMIT',
          requestType: 'GOODS_RELEASE',
          requestId: relId,
          requestRef: relNo,
          amount: summary.grandTotal,
          comment: creditExceptionFlag
            ? 'Submitted with Credit Limit Exception flag'
            : 'Submitted for ED goods release authorization',
        });
      }

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'CREATE',
        'SalesOrder',
        saleId,
        `Created ${input.transactionType} ${invoiceNo} for ${cust.name} (${summary.grandTotal})`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.CREATE, `sales_orders/${saleId}`);
  }

  return {
    saleId,
    invoiceNo,
    invoiceReceiptId: invReceiptId,
    paymentId: createdPaymentId,
    releaseId: createdReleaseId,
    creditExceptionRequired: creditExceptionFlag,
  };
}

// ─── Incoming Customer Payment Submission & ED Approval ─────────────────────

export async function submitCustomerPaymentRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  input: {
    customerId: string;
    saleId?: string;
    amount: number;
    paymentMethod: PaymentMethodType;
    paymentDate: string;
    bankReference?: string;
    evidenceNote?: string;
    notes?: string;
    idempotencyKey: string;
  }
): Promise<string> {
  const amt = round2(Number(input.amount) || 0);
  if (amt <= 0) throw new Error('Payment amount must be greater than zero.');

  const payId = newId('cpay');
  const payRef = makeCode('PAY');
  const idemId = buildSafeIdempotencyId(`cpay_${input.idempotencyKey}`);
  const payDate = clampStr(input.paymentDate || todayIso(), FIELD_LIMITS.date);

  try {
    await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'idempotency_keys', idemId);
      const custRef = doc(db, 'customers', input.customerId);
      const saleRef = input.saleId ? doc(db, 'sales_orders', input.saleId) : null;

      const [idemSnap, custSnap, saleSnap] = await Promise.all([
        tx.get(idemRef),
        tx.get(custRef),
        saleRef ? tx.get(saleRef) : Promise.resolve(null),
      ]);

      if (idemSnap.exists()) {
        throw new Error('Duplicate payment submission prevented.');
      }
      if (!custSnap.exists()) {
        throw new Error('Customer record not found.');
      }

      const cust = custSnap.data() as Omit<Customer, 'id'>;
      let invoiceNo = '';
      let prevPending = 0;

      if (saleSnap && saleSnap.exists()) {
        const sale = saleSnap.data() as Omit<SalesOrder, 'id'>;
        invoiceNo = sale.invoiceNo;
        prevPending = Number(sale.pendingPaymentAmount) || 0;
        if (sale.paymentStatus === 'Refunded' || sale.paymentStatus === 'Reversed') {
          throw new Error(`Cannot log payment against ${sale.paymentStatus} order ${sale.invoiceNo}.`);
        }
        if (amt > (Number(sale.outstandingAmount) || 0) + 0.05) {
          throw new Error(
            `Payment (${amt}) exceeds remaining balance (${sale.outstandingAmount}) on ${sale.invoiceNo}.`
          );
        }
      }

      tx.set(idemRef, {
        workspaceId: WORKSPACE_ID,
        actorUid: uid,
        action: 'SUBMIT_CUSTOMER_PAYMENT',
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'customer_payments', payId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        paymentRef: payRef,
        customerId: input.customerId,
        customerCode: clampStr(cust.customerCode, FIELD_LIMITS.shortCode),
        customerName: clampStr(cust.name, FIELD_LIMITS.companyName),
        saleId: clampStr(input.saleId || '', FIELD_LIMITS.id),
        invoiceNo: clampStr(invoiceNo, FIELD_LIMITS.shortCode),
        amount: amt,
        paymentMethod: input.paymentMethod,
        paymentDate: payDate,
        bankReference: clampStr(input.bankReference || '', 120),
        evidenceNote: clampStr(input.evidenceNote || '', 400),
        notes: clampStr(input.notes || '', 400),
        status: 'Pending Approval',
        submittedByUid: uid,
        submittedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewedByUid: '',
        reviewedByName: '',
        reviewComment: '',
        receiptId: '',
        receiptNo: '',
        idempotencyKey: clampStr(input.idempotencyKey, FIELD_LIMITS.id),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (saleRef && saleSnap?.exists()) {
        tx.update(saleRef, {
          pendingPaymentAmount: round2(prevPending + amt),
          updatedAt: serverTimestamp(),
        });
      }

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'SUBMIT',
        requestType: 'INCOMING_PAYMENT',
        requestId: payId,
        requestRef: payRef,
        amount: amt,
        comment: clampStr(
          input.bankReference
            ? `Ref: ${input.bankReference}. ${input.evidenceNote || ''}`
            : input.evidenceNote || 'Submitted customer payment for verification',
          400
        ),
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'CREATE',
        'CustomerPayment',
        payId,
        `Submitted payment ${payRef} (${amt}) for ${cust.name} awaiting ED verification`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.CREATE, `customer_payments/${payId}`);
  }

  return payId;
}

export async function reviewCustomerPayment(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  paymentId: string,
  decision: 'APPROVE' | 'REJECT' | 'RETURN',
  comment: string,
  customerContact?: { email?: string; phone?: string; address?: string }
): Promise<{ receiptId?: string; receiptNo?: string }> {
  if (actorRole !== 'Superadmin') {
    throw new Error('Only the Executive Director can approve or reject incoming payments.');
  }
  if ((decision === 'REJECT' || decision === 'RETURN') && !comment.trim()) {
    throw new Error('Enter a reason or review comment when rejecting or returning a request.');
  }

  const idemId = buildSafeIdempotencyId(`rev_cpay_${paymentId}_${decision}`);
  const receiptId = newId('rcp');
  const receiptNo = makeCode('RCP');
  let generatedReceipt: { receiptId?: string; receiptNo?: string } = {};

  try {
    await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'idempotency_keys', idemId);
      const payRef = doc(db, 'customer_payments', paymentId);

      const [idemSnap, paySnap] = await Promise.all([tx.get(idemRef), tx.get(payRef)]);
      if (idemSnap.exists()) {
        throw new Error('This payment decision has already been recorded.');
      }
      if (!paySnap.exists()) {
        throw new Error('Payment record not found.');
      }

      const pay = paySnap.data() as Omit<CustomerPayment, 'id'>;
      if (
        pay.status !== 'Pending Approval' &&
        pay.status !== 'Submitted' &&
        pay.status !== 'Returned for Correction'
      ) {
        throw new Error(`Payment ${pay.paymentRef} is already ${pay.status}.`);
      }

      const custRef = doc(db, 'customers', pay.customerId);
      const saleRef = pay.saleId ? doc(db, 'sales_orders', pay.saleId) : null;

      // Locate matching invoice if saleId is attached
      let invSnapDoc: InvoiceRecord | null = null;
      if (pay.saleId) {
        const invQ = query(
          collection(db, 'invoices'),
          where('workspaceId', '==', WORKSPACE_ID),
          where('saleId', '==', pay.saleId),
          limit(1)
        );
        const invQuerySnap = await getDocs(invQ);
        if (!invQuerySnap.empty) {
          const d = invQuerySnap.docs[0];
          invSnapDoc = { id: d.id, ...(d.data() as Omit<InvoiceRecord, 'id'>) };
        }
      }

      const invRef = invSnapDoc ? doc(db, 'invoices', invSnapDoc.id) : null;
      const [custSnap, saleSnap, invSnap] = await Promise.all([
        tx.get(custRef),
        saleRef ? tx.get(saleRef) : Promise.resolve(null),
        invRef ? tx.get(invRef) : Promise.resolve(null),
      ]);

      tx.set(idemRef, {
        workspaceId: WORKSPACE_ID,
        actorUid: uid,
        action: `REVIEW_PAYMENT_${decision}`,
        createdAt: serverTimestamp(),
      });

      if (decision !== 'APPROVE') {
        const nextStatus = decision === 'REJECT' ? 'Rejected' : 'Returned for Correction';
        tx.update(payRef, {
          status: nextStatus,
          reviewedByUid: uid,
          reviewedByName: clampStr(actorName, FIELD_LIMITS.name),
          reviewComment: clampStr(comment, 400),
          updatedAt: serverTimestamp(),
        });

        if (decision === 'REJECT' && saleRef && saleSnap?.exists()) {
          const sale = saleSnap.data() as Omit<SalesOrder, 'id'>;
          tx.update(saleRef, {
            pendingPaymentAmount: Math.max(0, round2((Number(sale.pendingPaymentAmount) || 0) - pay.amount)),
            updatedAt: serverTimestamp(),
          });
        }

        writeApprovalAuditInTx(tx, {
          actorUid: uid,
          actorName,
          actorRole,
          action: decision,
          requestType: 'INCOMING_PAYMENT',
          requestId: paymentId,
          requestRef: pay.paymentRef,
          amount: pay.amount,
          comment,
        });

        writeSystemAuditInTx(
          tx,
          uid,
          actorName,
          decision === 'REJECT' ? 'REJECT' : 'RETURN',
          'CustomerPayment',
          paymentId,
          `${nextStatus} payment ${pay.paymentRef} (${pay.amount}): ${comment}`
        );
        return;
      }

      if (!custSnap.exists()) {
        throw new Error('Customer record missing; cannot post payment.');
      }
      const cust = custSnap.data() as Omit<Customer, 'id'>;
      const prevOutstanding = round2(Number(cust.outstandingBalance) || 0);
      const remainingCustBal = round2(prevOutstanding - pay.amount);

      let saleObj: (Omit<SalesOrder, 'id'>) | null = null;
      let nextSalePaid = pay.amount;
      let nextSaleOutstanding = 0;
      let nextSaleStatus: SalesOrder['paymentStatus'] = 'Paid';

      if (saleRef && saleSnap?.exists()) {
        saleObj = saleSnap.data() as Omit<SalesOrder, 'id'>;
        nextSalePaid = round2((Number(saleObj.amountPaid) || 0) + pay.amount);
        if (nextSalePaid > saleObj.grandTotal + 0.05) {
          throw new Error('Approved payment exceeds remaining invoice balance.');
        }
        nextSalePaid = Math.min(saleObj.grandTotal, nextSalePaid);
        nextSaleOutstanding = round2(Math.max(0, saleObj.grandTotal - nextSalePaid));
        nextSaleStatus = resolveSalePaymentStatus(
          saleObj.grandTotal,
          nextSalePaid,
          saleObj.dueDate
        );

        tx.update(saleRef, {
          amountPaid: nextSalePaid,
          pendingPaymentAmount: Math.max(
            0,
            round2((Number(saleObj.pendingPaymentAmount) || 0) - pay.amount)
          ),
          outstandingAmount: nextSaleOutstanding,
          paymentStatus: nextSaleStatus,
          receiptNo,
          updatedAt: serverTimestamp(),
        });

        if (invRef && invSnap?.exists()) {
          tx.update(invRef, {
            amountPaid: nextSalePaid,
            balanceDue: nextSaleOutstanding,
            status: nextSaleStatus,
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.update(custRef, {
        totalPaid: round2((Number(cust.totalPaid) || 0) + pay.amount),
        outstandingBalance: remainingCustBal,
        updatedAt: serverTimestamp(),
      });

      tx.update(payRef, {
        status: 'Approved',
        reviewedByUid: uid,
        reviewedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewComment: clampStr(comment || 'Approved and verified by Executive Director', 400),
        receiptId,
        receiptNo,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'customer_ledger', newId('cled')), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        customerId: pay.customerId,
        customerName: clampStr(cust.name, FIELD_LIMITS.companyName),
        entryDate: pay.paymentDate || todayIso(),
        entryType: 'PAYMENT',
        description: pay.invoiceNo
          ? `Verified Payment ${pay.paymentRef} (${pay.paymentMethod}) for ${pay.invoiceNo}`
          : `Verified Account Payment ${pay.paymentRef} (${pay.paymentMethod})`,
        referenceType: 'PAYMENT',
        referenceId: paymentId,
        referenceNo: pay.paymentRef,
        debit: 0,
        credit: pay.amount,
        balanceAfter: remainingCustBal,
        actorUid: uid,
        actorName: clampStr(actorName, FIELD_LIMITS.name),
        createdAt: serverTimestamp(),
      });

      const docKind = saleObj ? 'SALES_RECEIPT' : 'PAYMENT_RECEIPT';
      const nowDateTime = new Date().toISOString().replace('T', ' ').slice(0, 19);

      tx.set(doc(db, 'receipts', receiptId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        receiptNo,
        invoiceNo: clampStr(pay.invoiceNo || '', FIELD_LIMITS.shortCode),
        documentKind: docKind,
        saleId: clampStr(pay.saleId || '', FIELD_LIMITS.id),
        paymentId,
        customerId: pay.customerId,
        customerCode: clampStr(cust.customerCode, FIELD_LIMITS.shortCode),
        customerName: clampStr(cust.name, FIELD_LIMITS.companyName),
        customerPhone: clampStr(customerContact?.phone || '', FIELD_LIMITS.phone),
        customerEmail: clampStr(customerContact?.email || '', FIELD_LIMITS.email),
        customerAddress: clampStr(customerContact?.address || '', FIELD_LIMITS.address),
        transactionDateTime: nowDateTime,
        paymentMethod: pay.paymentMethod,
        processedByName: clampStr(pay.submittedByName || actorName, FIELD_LIMITS.name),
        subtotal: saleObj ? saleObj.subtotal : pay.amount,
        discountTotal: saleObj ? saleObj.discountTotal : 0,
        taxTotal: saleObj ? saleObj.taxTotal : 0,
        grandTotal: saleObj ? saleObj.grandTotal : pay.amount,
        amountPaid: pay.amount,
        previousBalance: prevOutstanding,
        remainingBalance: remainingCustBal,
        paymentStatus: saleObj
          ? nextSaleStatus
          : remainingCustBal <= 0
            ? 'Paid'
            : 'Partially Paid',
        items: saleObj ? saleObj.items : [],
        reprintCount: 0,
        notes: clampStr(
          pay.bankReference
            ? `Verified Ref: ${pay.bankReference}. ${pay.notes || ''}`
            : pay.notes || 'Payment confirmed & verified.',
          FIELD_LIMITS.remark
        ),
        createdAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'APPROVE',
        requestType: 'INCOMING_PAYMENT',
        requestId: paymentId,
        requestRef: pay.paymentRef,
        amount: pay.amount,
        comment: comment || `Confirmed payment receipt ${receiptNo}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'APPROVE',
        'CustomerPayment',
        paymentId,
        `Approved payment ${pay.paymentRef} (${pay.amount}) for ${cust.name}; issued ${receiptNo}`
      );

      generatedReceipt = { receiptId, receiptNo };
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `customer_payments/${paymentId}`);
  }

  return generatedReceipt;
}

export async function incrementReceiptReprint(receipt: ReceiptRecord): Promise<void> {
  try {
    await updateDoc(doc(db, 'receipts', receipt.id), {
      reprintCount: (Number(receipt.reprintCount) || 0) + 1,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `receipts/${receipt.id}`);
  }
}

// ─── Goods Release Approval & Warehouse Single-Dispatch ─────────────────────

export async function submitGoodsReleaseRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  sale: SalesOrder,
  customer: Customer,
  input: {
    requestedReleaseDate: string;
    reason: string;
  }
): Promise<string> {
  if (!input.reason.trim()) {
    throw new Error('Enter a reason or delivery instruction for the goods release request.');
  }
  const relId = newId('rel');
  const relNo = makeCode('REL');
  const creditExceptionRequested =
    customer.creditLimit > 0 && customer.outstandingBalance > customer.creditLimit + 0.01;

  try {
    await runTransaction(db, async (tx) => {
      const saleRef = doc(db, 'sales_orders', sale.id);
      const saleSnap = await tx.get(saleRef);
      if (!saleSnap.exists()) throw new Error('Sales order not found.');
      const liveSale = saleSnap.data() as Omit<SalesOrder, 'id'>;
      if (liveSale.releaseStatus === 'Pending Approval' || liveSale.releaseStatus === 'Approved' || liveSale.releaseStatus === 'Released') {
        throw new Error(`Goods release is already ${liveSale.releaseStatus} for ${liveSale.invoiceNo}.`);
      }

      tx.set(doc(db, 'goods_releases', relId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        releaseNo: relNo,
        saleId: sale.id,
        invoiceNo: liveSale.invoiceNo,
        customerId: liveSale.customerId,
        customerCode: liveSale.customerCode,
        customerName: liveSale.customerName,
        items: liveSale.items,
        totalOrderValue: liveSale.grandTotal,
        amountPaid: liveSale.amountPaid,
        outstandingBalance: customer.outstandingBalance,
        reason: clampStr(input.reason, 400),
        requestedReleaseDate: clampStr(input.requestedReleaseDate || todayIso(), FIELD_LIMITS.date),
        creditExceptionRequested,
        creditExceptionApproved: false,
        status: 'Pending Approval',
        stockDeducted: false,
        submittedByUid: uid,
        submittedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewedByUid: '',
        reviewedByName: '',
        reviewComment: '',
        dispatchedByUid: '',
        dispatchedByName: '',
        dispatchedAtIso: '',
        dispatchNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(saleRef, {
        releaseStatus: 'Pending Approval',
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'SUBMIT',
        requestType: 'GOODS_RELEASE',
        requestId: relId,
        requestRef: relNo,
        amount: liveSale.grandTotal,
        comment: input.reason,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'CREATE',
        'GoodsRelease',
        relId,
        `Submitted goods release ${relNo} for ${liveSale.invoiceNo}`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.CREATE, `goods_releases/${relId}`);
  }

  return relId;
}

export async function reviewGoodsReleaseRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  releaseId: string,
  decision: 'APPROVE' | 'REJECT' | 'RETURN',
  comment: string
): Promise<void> {
  if (actorRole !== 'Superadmin') {
    throw new Error('Only the Executive Director can approve or reject Goods Release requests.');
  }
  if ((decision === 'REJECT' || decision === 'RETURN') && !comment.trim()) {
    throw new Error('Enter a reason/comment when rejecting or returning a Goods Release request.');
  }

  try {
    await runTransaction(db, async (tx) => {
      const relRef = doc(db, 'goods_releases', releaseId);
      const relSnap = await tx.get(relRef);
      if (!relSnap.exists()) throw new Error('Goods Release request not found.');
      const rel = relSnap.data() as Omit<GoodsReleaseRequest, 'id'>;
      if (
        rel.status !== 'Pending Approval' &&
        rel.status !== 'Submitted' &&
        rel.status !== 'Returned for Correction'
      ) {
        throw new Error(`Goods release ${rel.releaseNo} is already ${rel.status}.`);
      }

      const saleRef = doc(db, 'sales_orders', rel.saleId);
      const saleSnap = await tx.get(saleRef);

      const nextStatus =
        decision === 'APPROVE'
          ? 'Approved'
          : decision === 'REJECT'
            ? 'Rejected'
            : 'Returned for Correction';

      tx.update(relRef, {
        status: nextStatus,
        creditExceptionApproved: decision === 'APPROVE' ? Boolean(rel.creditExceptionRequested) : false,
        reviewedByUid: uid,
        reviewedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewComment: clampStr(comment || (decision === 'APPROVE' ? 'Approved for warehouse dispatch' : ''), 400),
        updatedAt: serverTimestamp(),
      });

      if (saleSnap.exists()) {
        tx.update(saleRef, {
          releaseStatus:
            decision === 'APPROVE'
              ? 'Approved'
              : decision === 'REJECT'
                ? 'Rejected'
                : 'Pending Approval',
          ...(decision === 'APPROVE' && rel.creditExceptionRequested
            ? { creditExceptionApproved: true }
            : {}),
          updatedAt: serverTimestamp(),
        });
      }

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: decision,
        requestType: 'GOODS_RELEASE',
        requestId: releaseId,
        requestRef: rel.releaseNo,
        amount: rel.totalOrderValue,
        comment: comment || `Decision: ${nextStatus}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        decision === 'APPROVE' ? 'APPROVE' : decision === 'REJECT' ? 'REJECT' : 'RETURN',
        'GoodsRelease',
        releaseId,
        `${nextStatus} Goods Release ${rel.releaseNo} for ${rel.invoiceNo}`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `goods_releases/${releaseId}`);
  }
}

export async function dispatchApprovedGoodsRelease(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  releaseId: string,
  dispatchNotes: string,
  allItems: ItemMaster[],
  currentStockByItem: Map<string, number>,
  allowBackorders: boolean
): Promise<void> {
  if (actorRole !== 'WarehouseOfficer' && actorRole !== 'Superadmin') {
    throw new Error('Only Warehouse / Storekeeper or Executive Director can dispatch approved releases.');
  }

  const idemId = buildSafeIdempotencyId(`dispatch_rel_${releaseId}`);

  try {
    await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'idempotency_keys', idemId);
      const relRef = doc(db, 'goods_releases', releaseId);
      const [idemSnap, relSnap] = await Promise.all([tx.get(idemRef), tx.get(relRef)]);

      if (idemSnap.exists()) {
        throw new Error('Goods Release has already been dispatched.');
      }
      if (!relSnap.exists()) throw new Error('Goods Release record not found.');

      const rel = relSnap.data() as Omit<GoodsReleaseRequest, 'id'>;
      if (rel.status !== 'Approved' || rel.stockDeducted) {
        throw new Error(
          `Release ${rel.releaseNo} must be Approved and un-dispatched before inventory deduction (current status: ${rel.status}).`
        );
      }

      if (!allowBackorders) {
        for (const line of rel.items) {
          const avail = currentStockByItem.get(line.itemId) ?? 0;
          if (line.quantity > avail + 0.0001) {
            throw new Error(
              `Insufficient stock to dispatch ${line.itemName}: need ${line.quantity} ${line.unit}, on hand ${avail} ${line.unit}.`
            );
          }
        }
      }

      const saleRef = doc(db, 'sales_orders', rel.saleId);
      const saleSnap = await tx.get(saleRef);

      tx.set(idemRef, {
        workspaceId: WORKSPACE_ID,
        actorUid: uid,
        action: 'DISPATCH_GOODS_RELEASE',
        createdAt: serverTimestamp(),
      });

      const txDate = todayIso();
      rel.items.forEach((line, idx) => {
        const matchedItem = allItems.find((i) => i.id === line.itemId);
        const invTxId = buildSafeIdempotencyId(`inv_rel_${releaseId}_${idx}`);
        tx.set(doc(db, 'inventory_transactions', invTxId), {
          workspaceId: WORKSPACE_ID,
          ownerId: uid,
          itemId: line.itemId,
          itemName: clampStr(matchedItem?.itemName || line.itemName, FIELD_LIMITS.longName),
          unit: clampStr(matchedItem?.unit || line.unit, FIELD_LIMITS.unit),
          transactionType: 'OUT',
          quantity: line.quantity,
          transactionDate: txDate,
          referenceType: 'SALE',
          referenceId: rel.saleId,
          remark: clampStr(
            `Goods Release ${rel.releaseNo} (${rel.invoiceNo}) to ${rel.customerName}`,
            FIELD_LIMITS.remark
          ),
          createdAt: serverTimestamp(),
        });
      });

      tx.update(relRef, {
        status: 'Completed',
        stockDeducted: true,
        dispatchedByUid: uid,
        dispatchedByName: clampStr(actorName, FIELD_LIMITS.name),
        dispatchedAtIso: new Date().toISOString().replace('T', ' ').slice(0, 19),
        dispatchNotes: clampStr(dispatchNotes || 'Dispatched from warehouse', 400),
        updatedAt: serverTimestamp(),
      });

      if (saleSnap.exists()) {
        tx.update(saleRef, {
          releaseStatus: 'Released',
          updatedAt: serverTimestamp(),
        });
      }

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'DISPATCH',
        requestType: 'GOODS_RELEASE',
        requestId: releaseId,
        requestRef: rel.releaseNo,
        amount: rel.totalOrderValue,
        comment: dispatchNotes || 'Warehouse dispatched approved order and deducted inventory once',
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'STOCK_OUT',
        'GoodsRelease',
        releaseId,
        `Dispatched ${rel.releaseNo} (${rel.invoiceNo}) and deducted stock for ${rel.items.length} line(s)`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `goods_releases/${releaseId}`);
  }
}

// ─── Outgoing Payments Workflow ─────────────────────────────────────────────

export async function submitOutgoingPaymentRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  input: {
    beneficiaryName: string;
    beneficiaryAccount?: string;
    paymentCategory: OutgoingPaymentRequest['paymentCategory'];
    paymentPurpose: string;
    relatedRefType: OutgoingPaymentRequest['relatedRefType'];
    relatedRefId?: string;
    relatedRefNo?: string;
    amount: number;
    paymentMethod: OutgoingPaymentRequest['paymentMethod'];
    requestedDate: string;
    supportingRef?: string;
    department?: string;
    idempotencyKey: string;
  }
): Promise<string> {
  const amt = round2(Number(input.amount) || 0);
  if (amt <= 0) throw new Error('Outgoing payment amount must be greater than zero.');
  if (!input.beneficiaryName.trim()) throw new Error('Beneficiary name is required.');
  if (!input.paymentPurpose.trim()) throw new Error('Payment purpose/justification is required.');

  const payReqId = newId('opay');
  const reqNo = makeCode('OPAY');
  const idemId = buildSafeIdempotencyId(`opay_${input.idempotencyKey}`);

  try {
    await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'idempotency_keys', idemId);
      const idemSnap = await tx.get(idemRef);
      if (idemSnap.exists()) throw new Error('Duplicate outgoing payment request prevented.');

      tx.set(idemRef, {
        workspaceId: WORKSPACE_ID,
        actorUid: uid,
        action: 'SUBMIT_OUTGOING_PAYMENT',
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'outgoing_payments', payReqId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        requestNo: reqNo,
        beneficiaryName: clampStr(input.beneficiaryName, FIELD_LIMITS.companyName),
        beneficiaryAccount: clampStr(input.beneficiaryAccount || '', FIELD_LIMITS.companyName),
        paymentCategory: input.paymentCategory,
        paymentPurpose: clampStr(input.paymentPurpose, 400),
        relatedRefType: input.relatedRefType,
        relatedRefId: clampStr(input.relatedRefId || '', FIELD_LIMITS.id),
        relatedRefNo: clampStr(input.relatedRefNo || '', FIELD_LIMITS.shortCode),
        amount: amt,
        paymentMethod: input.paymentMethod,
        requestedDate: clampStr(input.requestedDate || todayIso(), FIELD_LIMITS.date),
        supportingRef: clampStr(input.supportingRef || '', 160),
        department: clampStr(input.department || 'Finance', FIELD_LIMITS.category),
        status: 'Pending Approval',
        submittedByUid: uid,
        submittedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewedByUid: '',
        reviewedByName: '',
        reviewComment: '',
        executedRef: '',
        executedDate: '',
        executedByUid: '',
        executedByName: '',
        executionNotes: '',
        idempotencyKey: clampStr(input.idempotencyKey, FIELD_LIMITS.id),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'SUBMIT',
        requestType: 'OUTGOING_PAYMENT',
        requestId: payReqId,
        requestRef: reqNo,
        amount: amt,
        comment: input.paymentPurpose,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'CREATE',
        'OutgoingPayment',
        payReqId,
        `Submitted outgoing payment ${reqNo} (${amt}) to ${input.beneficiaryName}`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.CREATE, `outgoing_payments/${payReqId}`);
  }

  return payReqId;
}

export async function reviewOutgoingPaymentRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  payReqId: string,
  decision: 'APPROVE' | 'REJECT' | 'RETURN',
  comment: string
): Promise<void> {
  if (actorRole !== 'Superadmin') {
    throw new Error('Only the Executive Director can approve or reject outgoing payments.');
  }
  if ((decision === 'REJECT' || decision === 'RETURN') && !comment.trim()) {
    throw new Error('Enter a reason/comment when rejecting or returning a payment request.');
  }

  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'outgoing_payments', payReqId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Outgoing payment request not found.');
      const data = snap.data() as Omit<OutgoingPaymentRequest, 'id'>;
      if (
        data.status !== 'Pending Approval' &&
        data.status !== 'Submitted' &&
        data.status !== 'Returned for Correction'
      ) {
        throw new Error(`Outgoing payment ${data.requestNo} is already ${data.status}.`);
      }

      const nextStatus =
        decision === 'APPROVE'
          ? 'Approved'
          : decision === 'REJECT'
            ? 'Rejected'
            : 'Returned for Correction';

      tx.update(ref, {
        status: nextStatus,
        reviewedByUid: uid,
        reviewedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewComment: clampStr(comment || (decision === 'APPROVE' ? 'Approved for finance disbursement' : ''), 400),
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: decision,
        requestType: 'OUTGOING_PAYMENT',
        requestId: payReqId,
        requestRef: data.requestNo,
        amount: data.amount,
        comment: comment || `Decision: ${nextStatus}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        decision === 'APPROVE' ? 'APPROVE' : decision === 'REJECT' ? 'REJECT' : 'RETURN',
        'OutgoingPayment',
        payReqId,
        `${nextStatus} outgoing payment ${data.requestNo} (${data.amount})`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `outgoing_payments/${payReqId}`);
  }
}

export async function executeApprovedOutgoingPayment(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  payReqId: string,
  input: {
    paymentMethod: OutgoingPaymentRequest['paymentMethod'];
    executedRef: string;
    executedDate: string;
    executionNotes?: string;
    finalStatus?: 'Processing' | 'Completed';
  }
): Promise<void> {
  if (!['Superadmin', 'Admin', 'FinanceOfficer'].includes(actorRole)) {
    throw new Error('Only Finance, Administration, or Executive Director can reconcile approved payments.');
  }
  if (!input.executedRef.trim()) {
    throw new Error('Enter the actual bank / transfer reference or voucher number to reconcile payment.');
  }

  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'outgoing_payments', payReqId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Outgoing payment request not found.');
      const data = snap.data() as Omit<OutgoingPaymentRequest, 'id'>;
      if (data.status !== 'Approved' && data.status !== 'Processing') {
        throw new Error(
          `Payment ${data.requestNo} must be Approved by the Executive Director before execution (status: ${data.status}).`
        );
      }

      const nextStatus = input.finalStatus || 'Completed';
      tx.update(ref, {
        status: nextStatus,
        paymentMethod: input.paymentMethod,
        executedRef: clampStr(input.executedRef, 120),
        executedDate: clampStr(input.executedDate || todayIso(), FIELD_LIMITS.date),
        executedByUid: uid,
        executedByName: clampStr(actorName, FIELD_LIMITS.name),
        executionNotes: clampStr(input.executionNotes || '', 400),
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'EXECUTE',
        requestType: 'OUTGOING_PAYMENT',
        requestId: payReqId,
        requestRef: data.requestNo,
        amount: data.amount,
        comment: `Executed via ${input.paymentMethod} Ref ${input.executedRef}. ${input.executionNotes || ''}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'EXECUTE',
        'OutgoingPayment',
        payReqId,
        `Executed outgoing payment ${data.requestNo} (Ref: ${input.executedRef})`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `outgoing_payments/${payReqId}`);
  }
}

// ─── Expense Approval Workflow ──────────────────────────────────────────────

export async function submitExpenseWorkflowRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  input: {
    category: string;
    amount: number;
    date: string;
    description: string;
    paymentMethod: string;
    vendor: string;
    department: string;
    businessReason: string;
    supportingRef?: string;
  }
): Promise<string> {
  const amt = round2(Number(input.amount) || 0);
  if (amt <= 0) throw new Error('Expense amount must be greater than zero.');

  const expId = newId('exp');
  try {
    await runTransaction(db, async (tx) => {
      tx.set(doc(db, 'expenses', expId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        category: clampStr(input.category, FIELD_LIMITS.category),
        amount: amt,
        date: clampStr(input.date || todayIso(), FIELD_LIMITS.date),
        description: clampStr(input.description, FIELD_LIMITS.description),
        paymentMethod: clampStr(input.paymentMethod, 60),
        vendor: clampStr(input.vendor, FIELD_LIMITS.longName),
        approvedBy: '',
        status: 'Pending',
        department: clampStr(input.department, FIELD_LIMITS.category),
        workflowStatus: 'Pending Approval',
        businessReason: clampStr(input.businessReason || input.description, 400),
        supportingRef: clampStr(input.supportingRef || '', 160),
        submittedByUid: uid,
        submittedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewedByUid: '',
        reviewedByName: '',
        reviewComment: '',
        executedRef: '',
        executedDate: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'SUBMIT',
        requestType: 'EXPENSE',
        requestId: expId,
        requestRef: expId.slice(-8).toUpperCase(),
        amount: amt,
        comment: `${input.category}: ${input.businessReason || input.description}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'CREATE',
        'Expense',
        expId,
        `Submitted expense ${input.category} (${amt}) for ED approval`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.CREATE, `expenses/${expId}`);
  }
  return expId;
}

export async function reviewExpenseWorkflowRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  expenseId: string,
  decision: 'APPROVE' | 'REJECT' | 'RETURN',
  comment: string
): Promise<void> {
  if (actorRole !== 'Superadmin') {
    throw new Error('Only the Executive Director can approve or reject expense requests.');
  }
  if ((decision === 'REJECT' || decision === 'RETURN') && !comment.trim()) {
    throw new Error('Enter a reason/comment when rejecting or returning an expense request.');
  }

  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'expenses', expenseId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Expense record not found.');
      const exp = snap.data() as Omit<Expense, 'id'>;
      if (exp.status !== 'Pending') {
        throw new Error(`Expense is already ${exp.status}.`);
      }

      const nextStatus: Expense['status'] =
        decision === 'APPROVE' ? 'Approved' : decision === 'REJECT' ? 'Rejected' : 'Pending';
      const nextWf =
        decision === 'APPROVE'
          ? 'Approved'
          : decision === 'REJECT'
            ? 'Rejected'
            : 'Returned for Correction';

      tx.update(ref, {
        status: nextStatus,
        workflowStatus: nextWf,
        approvedBy: decision === 'APPROVE' ? clampStr(actorName, FIELD_LIMITS.name) : '',
        reviewedByUid: uid,
        reviewedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewComment: clampStr(comment || (decision === 'APPROVE' ? 'Approved by Executive Director' : ''), 400),
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: decision,
        requestType: 'EXPENSE',
        requestId: expenseId,
        requestRef: expenseId.slice(-8).toUpperCase(),
        amount: exp.amount,
        comment: comment || `Decision: ${nextWf}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        decision === 'APPROVE' ? 'APPROVE' : decision === 'REJECT' ? 'REJECT' : 'RETURN',
        'Expense',
        expenseId,
        `${nextWf} expense (${exp.category}, ${exp.amount})`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `expenses/${expenseId}`);
  }
}

export async function payApprovedExpense(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  expenseId: string,
  executedRef: string,
  paymentMethod: string,
  executedDate: string
): Promise<void> {
  if (!['Superadmin', 'Admin', 'FinanceOfficer'].includes(actorRole)) {
    throw new Error('Only Finance, Administration, or Executive Director can mark approved expenses Paid.');
  }
  if (!executedRef.trim()) {
    throw new Error('Payment / voucher reference number is required.');
  }

  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'expenses', expenseId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Expense record not found.');
      const exp = snap.data() as Omit<Expense, 'id'>;
      if (exp.status !== 'Approved') {
        throw new Error(`Expense must be Approved by Executive Director before marking Paid.`);
      }

      tx.update(ref, {
        status: 'Paid',
        workflowStatus: 'Completed',
        paymentMethod: clampStr(paymentMethod || exp.paymentMethod, 60),
        executedRef: clampStr(executedRef, 120),
        executedDate: clampStr(executedDate || todayIso(), FIELD_LIMITS.date),
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'EXECUTE',
        requestType: 'EXPENSE',
        requestId: expenseId,
        requestRef: expenseId.slice(-8).toUpperCase(),
        amount: exp.amount,
        comment: `Paid via ${paymentMethod} Ref: ${executedRef}`,
      });
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `expenses/${expenseId}`);
  }
}

// ─── Purchase Request Workflow & PO Conversion ──────────────────────────────

export async function submitPurchaseRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  input: {
    supplierId?: string;
    supplierName: string;
    itemId: string;
    sku: string;
    itemName: string;
    quantity: number;
    currentStockLevel: number;
    unitCost: number;
    deliveryTerms?: string;
    expectedDeliveryDate?: string;
    reasonForPurchase: string;
    supportingQuoteRef?: string;
    department?: string;
  }
): Promise<string> {
  const qty = Math.max(0.0001, Number(input.quantity) || 0);
  const unitCost = Math.max(0, round2(Number(input.unitCost) || 0));
  const totalCost = round2(qty * unitCost);
  if (!input.reasonForPurchase.trim()) {
    throw new Error('Enter a justification/reason for the purchase request.');
  }

  const prId = newId('preq');
  const reqNo = makeCode('PR');

  try {
    await runTransaction(db, async (tx) => {
      tx.set(doc(db, 'purchase_requests', prId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        requestNo: reqNo,
        supplierId: clampStr(input.supplierId || '', FIELD_LIMITS.id),
        supplierName: clampStr(input.supplierName, FIELD_LIMITS.longName),
        itemId: input.itemId,
        sku: clampStr(input.sku, FIELD_LIMITS.shortCode),
        itemName: clampStr(input.itemName, FIELD_LIMITS.longName),
        quantity: qty,
        currentStockLevel: round2(Number(input.currentStockLevel) || 0),
        unitCost,
        totalCost,
        deliveryTerms: clampStr(input.deliveryTerms || '', 160),
        expectedDeliveryDate: clampStr(input.expectedDeliveryDate || todayIso(), FIELD_LIMITS.date),
        reasonForPurchase: clampStr(input.reasonForPurchase, 400),
        supportingQuoteRef: clampStr(input.supportingQuoteRef || '', 160),
        department: clampStr(input.department || 'Procurement', FIELD_LIMITS.category),
        status: 'Pending Approval',
        convertedPoId: '',
        convertedPoNumber: '',
        submittedByUid: uid,
        submittedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewedByUid: '',
        reviewedByName: '',
        reviewComment: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'SUBMIT',
        requestType: 'PURCHASE_REQUEST',
        requestId: prId,
        requestRef: reqNo,
        amount: totalCost,
        comment: `${qty} x ${input.itemName} from ${input.supplierName}: ${input.reasonForPurchase}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'CREATE',
        'PurchaseRequest',
        prId,
        `Submitted Purchase Request ${reqNo} (${totalCost}) for ${input.itemName}`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.CREATE, `purchase_requests/${prId}`);
  }

  return prId;
}

export async function reviewPurchaseRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  prId: string,
  decision: 'APPROVE' | 'REJECT' | 'RETURN',
  comment: string
): Promise<void> {
  if (actorRole !== 'Superadmin') {
    throw new Error('Only the Executive Director can approve or reject purchase requests.');
  }
  if ((decision === 'REJECT' || decision === 'RETURN') && !comment.trim()) {
    throw new Error('Enter a reason/comment when rejecting or returning a purchase request.');
  }

  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'purchase_requests', prId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Purchase request not found.');
      const pr = snap.data() as Omit<PurchaseRequestRecord, 'id'>;
      if (
        pr.status !== 'Pending Approval' &&
        pr.status !== 'Submitted' &&
        pr.status !== 'Returned for Correction'
      ) {
        throw new Error(`Purchase request ${pr.requestNo} is already ${pr.status}.`);
      }

      const nextStatus =
        decision === 'APPROVE'
          ? 'Approved'
          : decision === 'REJECT'
            ? 'Rejected'
            : 'Returned for Correction';

      tx.update(ref, {
        status: nextStatus,
        reviewedByUid: uid,
        reviewedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewComment: clampStr(comment || (decision === 'APPROVE' ? 'Approved for PO issuance' : ''), 400),
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: decision,
        requestType: 'PURCHASE_REQUEST',
        requestId: prId,
        requestRef: pr.requestNo,
        amount: pr.totalCost,
        comment: comment || `Decision: ${nextStatus}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        decision === 'APPROVE' ? 'APPROVE' : decision === 'REJECT' ? 'REJECT' : 'RETURN',
        'PurchaseRequest',
        prId,
        `${nextStatus} Purchase Request ${pr.requestNo} (${pr.totalCost})`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `purchase_requests/${prId}`);
  }
}

export async function convertApprovedPurchaseRequestToPo(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  prId: string
): Promise<{ poId: string; poNumber: string }> {
  if (!['Superadmin', 'Admin', 'FinanceOfficer', 'Manager'].includes(actorRole)) {
    throw new Error('Not authorized to convert Purchase Requests into Purchase Orders.');
  }

  const poId = newId('pur');
  const poNumber = makeCode('PO');

  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'purchase_requests', prId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Purchase request not found.');
      const pr = snap.data() as Omit<PurchaseRequestRecord, 'id'>;

      if (pr.status !== 'Approved') {
        throw new Error(
          `Purchase request ${pr.requestNo} cannot convert to PO until Approved by Executive Director (current: ${pr.status}).`
        );
      }

      tx.set(doc(db, 'purchases', poId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        poNumber,
        supplierId: pr.supplierId || '',
        supplierName: pr.supplierName,
        itemId: pr.itemId,
        itemName: pr.itemName,
        quantity: pr.quantity,
        unitPrice: pr.unitCost,
        totalCost: pr.totalCost,
        deliveryDate: pr.expectedDeliveryDate || todayIso(),
        receivedToInventory: false,
        remark: clampStr(`Converted from approved PR ${pr.requestNo}: ${pr.reasonForPurchase}`, FIELD_LIMITS.remark),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(ref, {
        status: 'Completed',
        convertedPoId: poId,
        convertedPoNumber: poNumber,
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'EXECUTE',
        requestType: 'PURCHASE_REQUEST',
        requestId: prId,
        requestRef: pr.requestNo,
        amount: pr.totalCost,
        comment: `Converted approved PR ${pr.requestNo} into Purchase Order ${poNumber}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'CREATE',
        'Purchase',
        poId,
        `Issued PO ${poNumber} from approved Purchase Request ${pr.requestNo}`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `purchase_requests/${prId}`);
  }

  return { poId, poNumber };
}

// ─── Refund & Sales Reversal Workflow ───────────────────────────────────────

export async function submitRefundRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  sale: SalesOrder,
  input: {
    refundType: 'REFUND' | 'REVERSAL';
    amount: number;
    restoreStock: boolean;
    reason: string;
  }
): Promise<string> {
  const amt = round2(Number(input.amount) || 0);
  if (amt <= 0 || amt > sale.grandTotal + 0.05) {
    throw new Error('Refund/Reversal amount must be between 0.01 and the sale grand total.');
  }
  if (!input.reason.trim()) {
    throw new Error('Provide a justification for the refund or sales reversal.');
  }
  if (sale.paymentStatus === 'Refunded' || sale.paymentStatus === 'Reversed') {
    throw new Error(`Order ${sale.invoiceNo} has already been ${sale.paymentStatus}.`);
  }

  const refundId = newId('ref');
  const refundNo = makeCode('RFND');

  try {
    await runTransaction(db, async (tx) => {
      tx.set(doc(db, 'refund_requests', refundId), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        refundNo,
        saleId: sale.id,
        invoiceNo: sale.invoiceNo,
        customerId: sale.customerId,
        customerName: sale.customerName,
        refundType: input.refundType,
        amount: amt,
        restoreStock: Boolean(input.restoreStock),
        reason: clampStr(input.reason, 400),
        status: 'Pending Approval',
        submittedByUid: uid,
        submittedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewedByUid: '',
        reviewedByName: '',
        reviewComment: '',
        stockRestored: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'SUBMIT',
        requestType: 'REFUND',
        requestId: refundId,
        requestRef: refundNo,
        amount: amt,
        comment: `${input.refundType} request for ${sale.invoiceNo}: ${input.reason}`,
      });
    });
  } catch (err) {
    getTxError(err, OperationType.CREATE, `refund_requests/${refundId}`);
  }

  return refundId;
}

export async function reviewRefundRequest(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  refundId: string,
  decision: 'APPROVE' | 'REJECT' | 'RETURN',
  comment: string,
  allItems: ItemMaster[]
): Promise<void> {
  if (actorRole !== 'Superadmin') {
    throw new Error('Only the Executive Director can approve or reject refund/reversal requests.');
  }
  if ((decision === 'REJECT' || decision === 'RETURN') && !comment.trim()) {
    throw new Error('Enter a reason/comment when rejecting or returning a refund request.');
  }

  const idemId = buildSafeIdempotencyId(`rev_ref_${refundId}_${decision}`);

  try {
    await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'idempotency_keys', idemId);
      const refDoc = doc(db, 'refund_requests', refundId);
      const [idemSnap, refSnap] = await Promise.all([tx.get(idemRef), tx.get(refDoc)]);

      if (idemSnap.exists()) throw new Error('Refund decision already processed.');
      if (!refSnap.exists()) throw new Error('Refund request not found.');

      const refund = refSnap.data() as Omit<RefundRequest, 'id'>;
      if (
        refund.status !== 'Pending Approval' &&
        refund.status !== 'Submitted' &&
        refund.status !== 'Returned for Correction'
      ) {
        throw new Error(`Refund request ${refund.refundNo} is already ${refund.status}.`);
      }

      const saleRef = doc(db, 'sales_orders', refund.saleId);
      const custRef = doc(db, 'customers', refund.customerId);

      // Query invoice & completed goods release before writes
      const [invQSnap, relQSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'invoices'),
            where('workspaceId', '==', WORKSPACE_ID),
            where('saleId', '==', refund.saleId),
            limit(1)
          )
        ),
        getDocs(
          query(
            collection(db, 'goods_releases'),
            where('workspaceId', '==', WORKSPACE_ID),
            where('saleId', '==', refund.saleId),
            limit(5)
          )
        ),
      ]);

      const invRef = invQSnap.empty ? null : doc(db, 'invoices', invQSnap.docs[0].id);
      const [saleSnap, custSnap, invSnap] = await Promise.all([
        tx.get(saleRef),
        tx.get(custRef),
        invRef ? tx.get(invRef) : Promise.resolve(null),
      ]);

      tx.set(idemRef, {
        workspaceId: WORKSPACE_ID,
        actorUid: uid,
        action: `REVIEW_REFUND_${decision}`,
        createdAt: serverTimestamp(),
      });

      if (decision !== 'APPROVE') {
        const nextStatus = decision === 'REJECT' ? 'Rejected' : 'Returned for Correction';
        tx.update(refDoc, {
          status: nextStatus,
          reviewedByUid: uid,
          reviewedByName: clampStr(actorName, FIELD_LIMITS.name),
          reviewComment: clampStr(comment, 400),
          updatedAt: serverTimestamp(),
        });

        writeApprovalAuditInTx(tx, {
          actorUid: uid,
          actorName,
          actorRole,
          action: decision,
          requestType: 'REFUND',
          requestId: refundId,
          requestRef: refund.refundNo,
          amount: refund.amount,
          comment,
        });
        return;
      }

      if (!saleSnap.exists() || !custSnap.exists()) {
        throw new Error('Related sale or customer record missing.');
      }

      const sale = saleSnap.data() as Omit<SalesOrder, 'id'>;
      const cust = custSnap.data() as Omit<Customer, 'id'>;

      const prevBal = round2(Number(cust.outstandingBalance) || 0);
      const nextCustBal = round2(prevBal - refund.amount);

      const newOrderStatus = refund.refundType === 'REVERSAL' ? 'Reversed' : 'Refunded';
      const nextOutstandingOnSale = Math.max(0, round2(sale.outstandingAmount - refund.amount));
      const nextPaidOnSale = Math.min(sale.amountPaid, round2(sale.grandTotal - nextOutstandingOnSale));

      const wasStockDispatched = relQSnap.docs.some((d) => Boolean((d.data() as GoodsReleaseRequest).stockDeducted));
      let restoredNow = false;

      if (refund.restoreStock && wasStockDispatched) {
        restoredNow = true;
        const txDate = todayIso();
        sale.items.forEach((line, idx) => {
          const itemObj = allItems.find((i) => i.id === line.itemId);
          tx.set(doc(db, 'inventory_transactions', buildSafeIdempotencyId(`inv_ref_${refundId}_${idx}`)), {
            workspaceId: WORKSPACE_ID,
            ownerId: uid,
            itemId: line.itemId,
            itemName: clampStr(itemObj?.itemName || line.itemName, FIELD_LIMITS.longName),
            unit: clampStr(itemObj?.unit || line.unit, FIELD_LIMITS.unit),
            transactionType: 'IN',
            quantity: line.quantity,
            transactionDate: txDate,
            referenceType: 'REFUND',
            referenceId: refund.saleId,
            remark: clampStr(
              `Stock restored via approved ${refund.refundType} ${refund.refundNo} (${sale.invoiceNo})`,
              FIELD_LIMITS.remark
            ),
            createdAt: serverTimestamp(),
          });
        });
      }

      tx.update(saleRef, {
        amountPaid: nextPaidOnSale,
        outstandingAmount: nextOutstandingOnSale,
        paymentStatus: newOrderStatus,
        updatedAt: serverTimestamp(),
      });

      if (invRef && invSnap?.exists()) {
        tx.update(invRef, {
          amountPaid: nextPaidOnSale,
          balanceDue: nextOutstandingOnSale,
          status: newOrderStatus,
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(custRef, {
        outstandingBalance: nextCustBal,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'customer_ledger', newId('cled')), {
        workspaceId: WORKSPACE_ID,
        ownerId: uid,
        customerId: refund.customerId,
        customerName: cust.name,
        entryDate: todayIso(),
        entryType: refund.refundType === 'REVERSAL' ? 'REVERSAL' : 'REFUND',
        description: `Approved ${refund.refundType} ${refund.refundNo} for ${sale.invoiceNo}: ${refund.reason}`,
        referenceType: refund.refundType,
        referenceId: refundId,
        referenceNo: refund.refundNo,
        debit: 0,
        credit: refund.amount,
        balanceAfter: nextCustBal,
        actorUid: uid,
        actorName: clampStr(actorName, FIELD_LIMITS.name),
        createdAt: serverTimestamp(),
      });

      tx.update(refDoc, {
        status: 'Approved',
        reviewedByUid: uid,
        reviewedByName: clampStr(actorName, FIELD_LIMITS.name),
        reviewComment: clampStr(comment || 'Approved by Executive Director', 400),
        stockRestored: restoredNow,
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'REVERSAL',
        requestType: 'REFUND',
        requestId: refundId,
        requestRef: refund.refundNo,
        amount: refund.amount,
        comment: `${refund.refundType} approved${restoredNow ? ' with inventory restoration' : ''}`,
      });

      writeSystemAuditInTx(
        tx,
        uid,
        actorName,
        'REVERSAL',
        'RefundRequest',
        refundId,
        `Approved ${refund.refundType} ${refund.refundNo} (${refund.amount}) on ${sale.invoiceNo}`
      );
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `refund_requests/${refundId}`);
  }
}

// ─── Resubmit Returned Request Helpers ──────────────────────────────────────

export async function resubmitReturnedCustomerPayment(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  payment: CustomerPayment,
  updates: {
    paymentMethod: PaymentMethodType;
    paymentDate: string;
    bankReference: string;
    evidenceNote: string;
    notes: string;
  }
): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'customer_payments', payment.id);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Payment record not found.');
      const cur = snap.data() as Omit<CustomerPayment, 'id'>;
      if (cur.status !== 'Returned for Correction') {
        throw new Error('Only Returned for Correction requests can be resubmitted.');
      }

      tx.update(ref, {
        paymentMethod: updates.paymentMethod,
        paymentDate: clampStr(updates.paymentDate || todayIso(), FIELD_LIMITS.date),
        bankReference: clampStr(updates.bankReference, 120),
        evidenceNote: clampStr(updates.evidenceNote, 400),
        notes: clampStr(updates.notes, 400),
        status: 'Pending Approval',
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'RESUBMIT',
        requestType: 'INCOMING_PAYMENT',
        requestId: payment.id,
        requestRef: cur.paymentRef,
        amount: cur.amount,
        comment: `Resubmitted after correction: ${updates.evidenceNote || updates.notes}`,
      });
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `customer_payments/${payment.id}`);
  }
}

export async function resubmitReturnedGoodsRelease(
  uid: string,
  actorName: string,
  actorRole: UserRole,
  release: GoodsReleaseRequest,
  updates: {
    reason: string;
    requestedReleaseDate: string;
  }
): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'goods_releases', release.id);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Goods release not found.');
      const cur = snap.data() as Omit<GoodsReleaseRequest, 'id'>;
      if (cur.status !== 'Returned for Correction') {
        throw new Error('Only Returned for Correction requests can be resubmitted.');
      }

      tx.update(ref, {
        reason: clampStr(updates.reason, 400),
        requestedReleaseDate: clampStr(updates.requestedReleaseDate || todayIso(), FIELD_LIMITS.date),
        status: 'Pending Approval',
        updatedAt: serverTimestamp(),
      });

      writeApprovalAuditInTx(tx, {
        actorUid: uid,
        actorName,
        actorRole,
        action: 'RESUBMIT',
        requestType: 'GOODS_RELEASE',
        requestId: release.id,
        requestRef: cur.releaseNo,
        amount: cur.totalOrderValue,
        comment: `Resubmitted: ${updates.reason}`,
      });
    });
  } catch (err) {
    getTxError(err, OperationType.UPDATE, `goods_releases/${release.id}`);
  }
}
