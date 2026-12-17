import type {
  Customer,
  CustomerLedgerEntry,
  CustomerPayment,
  ErpDataset,
  PaymentStatus,
  SaleLineItem,
  SalesOrder,
} from '../types/erp';

export function roundMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export const round2 = roundMoney;

export function roundQty(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * 1000) / 1000;
}

export interface SaleLineDraft {
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountAmount?: number;
}

export interface ComputedSaleSummary {
  lines: SaleLineItem[];
  totalQuantity: number;
  subtotal: number;
  lineDiscountTotal: number;
  orderDiscount: number;
  discountTotal: number;
  taxRate: number;
  taxTotal: number;
  grandTotal: number;
}

/**
 * Trusted server-grade deterministic calculation engine for sales orders.
 * Never trusts pre-computed line totals or grand totals passed from forms.
 */
export function computeSaleSummary(
  draftLines: SaleLineDraft[],
  taxRateRaw = 0,
  orderDiscountRaw = 0
): ComputedSaleSummary {
  const cleanTaxRate = Math.max(0, Math.min(50, roundMoney(Number(taxRateRaw) || 0)));
  let totalQuantity = 0;
  let grossSubtotal = 0;
  let lineDiscountTotal = 0;

  const lines: SaleLineItem[] = [];
  for (const raw of draftLines) {
    const qty = roundQty(Math.max(0, Number(raw.quantity) || 0));
    if (qty <= 0 || !raw.itemId) continue;
    const unitPrice = roundMoney(Math.max(0, Number(raw.unitPrice) || 0));
    const lineGross = roundMoney(qty * unitPrice);
    const discountAmount = roundMoney(
      Math.min(lineGross, Math.max(0, Number(raw.discountAmount) || 0))
    );
    const lineTotal = roundMoney(Math.max(0, lineGross - discountAmount));

    lines.push({
      itemId: raw.itemId,
      sku: String(raw.sku || '').trim().slice(0, 60),
      itemName: String(raw.itemName || '').trim().slice(0, 140),
      unit: String(raw.unit || 'Piece').trim().slice(0, 40),
      quantity: qty,
      unitPrice,
      discountAmount,
      lineTotal,
    });

    totalQuantity = roundQty(totalQuantity + qty);
    grossSubtotal = roundMoney(grossSubtotal + lineGross);
    lineDiscountTotal = roundMoney(lineDiscountTotal + discountAmount);
  }

  const netAfterLineDisc = roundMoney(Math.max(0, grossSubtotal - lineDiscountTotal));
  const orderDiscount = roundMoney(
    Math.min(netAfterLineDisc, Math.max(0, Number(orderDiscountRaw) || 0))
  );
  const discountTotal = roundMoney(lineDiscountTotal + orderDiscount);
  const taxableBase = roundMoney(Math.max(0, grossSubtotal - discountTotal));
  const taxTotal = roundMoney((taxableBase * cleanTaxRate) / 100);
  const grandTotal = roundMoney(taxableBase + taxTotal);

  return {
    lines,
    totalQuantity,
    subtotal: grossSubtotal,
    lineDiscountTotal,
    orderDiscount,
    discountTotal,
    taxRate: cleanTaxRate,
    taxTotal,
    grandTotal,
  };
}

export function resolveSalePaymentStatus(
  grandTotal: number,
  amountPaid: number,
  dueDate: string,
  todayStr = new Date().toISOString().slice(0, 10),
  currentStatus?: PaymentStatus
): PaymentStatus {
  if (currentStatus === 'Refunded' || currentStatus === 'Reversed') return currentStatus;
  const outstanding = roundMoney(Math.max(0, grandTotal - amountPaid));
  if (outstanding <= 0.01) return 'Paid';
  if (amountPaid > 0.01) {
    if (dueDate && todayStr > dueDate) return 'Overdue';
    return 'Partially Paid';
  }
  if (dueDate && todayStr > dueDate) return 'Overdue';
  return 'Unpaid';
}

export interface CustomerAccountOverview {
  customer: Customer;
  totalPurchases: number;
  totalApprovedPaid: number;
  pendingPayments: number;
  outstandingDebt: number;
  transactionCount: number;
  lastPurchaseDate: string;
  availableCredit: number;
  isOverdue: boolean;
  overdueInvoicesCount: number;
  oldestDueDate: string;
}

export function computeCustomerAccountOverview(
  customer: Customer,
  salesOrders: SalesOrder[],
  payments: CustomerPayment[],
  ledger: CustomerLedgerEntry[] = [],
  todayStr = new Date().toISOString().slice(0, 10)
): CustomerAccountOverview {
  const custSales = salesOrders.filter((s) => s.customerId === customer.id);
  const activeSales = custSales.filter(
    (s) => s.paymentStatus !== 'Refunded' && s.paymentStatus !== 'Reversed'
  );
  const custPayments = payments.filter((p) => p.customerId === customer.id);
  const pendingPayments = roundMoney(
    custPayments
      .filter((p) => p.status === 'Pending Approval' || p.status === 'Submitted')
      .reduce((acc, p) => acc + (p.amount || 0), 0)
  );

  // Derive authoritative totals from ledger when available, otherwise from customer fields
  const custLedger = ledger.filter((l) => l.customerId === customer.id);
  let totalDebits = roundMoney(customer.openingBalance || 0);
  let totalCredits = 0;

  if (custLedger.length > 0) {
    totalDebits = roundMoney(
      (customer.openingBalance || 0) +
        custLedger
          .filter((l) => l.entryType !== 'OPENING')
          .reduce((acc, l) => acc + (l.debit || 0), 0)
    );
    totalCredits = roundMoney(
      custLedger.reduce((acc, l) => acc + (l.credit || 0), 0)
    );
  } else {
    totalDebits = roundMoney(
      (customer.openingBalance || 0) +
        activeSales.reduce((acc, s) => acc + (s.grandTotal || 0), 0)
    );
    totalCredits = roundMoney(
      custPayments
        .filter((p) => p.status === 'Approved' || p.status === 'Completed')
        .reduce((acc, p) => acc + (p.amount || 0), 0)
    );
  }

  const outstandingDebt = roundMoney(Math.max(0, totalDebits - totalCredits));
  const totalPurchases = roundMoney(
    activeSales.reduce((acc, s) => acc + (s.grandTotal || 0), 0)
  );
  const totalApprovedPaid = roundMoney(
    custPayments
      .filter((p) => p.status === 'Approved' || p.status === 'Completed')
      .reduce((acc, p) => acc + (p.amount || 0), 0)
  );

  const sortedDates = custSales
    .map((s) => s.saleDate)
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a));

  const overdueOrders = activeSales.filter(
    (s) => s.outstandingAmount > 0.01 && s.dueDate && s.dueDate < todayStr
  );
  const isOverdue = overdueOrders.length > 0;
  const oldestDueDate =
    overdueOrders
      .map((s) => s.dueDate)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))[0] || '—';

  return {
    customer,
    totalPurchases,
    totalApprovedPaid,
    pendingPayments,
    outstandingDebt,
    transactionCount: custSales.length,
    lastPurchaseDate: sortedDates[0] || customer.lastPurchaseDate || '—',
    availableCredit: roundMoney(Math.max(0, (customer.creditLimit || 0) - outstandingDebt)),
    isOverdue,
    overdueInvoicesCount: overdueOrders.length,
    oldestDueDate,
  };
}

export interface StatementRow {
  id: string;
  date: string;
  description: string;
  reference: string;
  entryType: CustomerLedgerEntry['entryType'];
  debit: number;
  credit: number;
  balance: number;
}

export interface ComputedAccountStatement {
  customer: Customer;
  openingBalance: number;
  totalDebits: number;
  totalCredits: number;
  closingBalance: number;
  rows: StatementRow[];
}

export function computeCustomerAccountStatement(
  customer: Customer,
  ledgerEntries: CustomerLedgerEntry[],
  dateFrom?: string,
  dateTo?: string
): ComputedAccountStatement {
  const entries = ledgerEntries
    .filter((e) => e.customerId === customer.id && e.entryType !== 'OPENING')
    .slice()
    .sort((a, b) => {
      const dCmp = (a.entryDate || '').localeCompare(b.entryDate || '');
      if (dCmp !== 0) return dCmp;
      const tA = a.createdAt ? a.createdAt.toMillis() : 0;
      const tB = b.createdAt ? b.createdAt.toMillis() : 0;
      if (tA !== tB) return tA - tB;
      return a.id.localeCompare(b.id);
    });

  let openingBalance = roundMoney(customer.openingBalance || 0);
  const inPeriod: CustomerLedgerEntry[] = [];

  for (const e of entries) {
    if (dateFrom && e.entryDate < dateFrom) {
      openingBalance = roundMoney(openingBalance + (e.debit || 0) - (e.credit || 0));
      continue;
    }
    if (dateTo && e.entryDate > dateTo) {
      continue;
    }
    inPeriod.push(e);
  }

  let running = openingBalance;
  let totalDebits = 0;
  let totalCredits = 0;

  const rows: StatementRow[] = inPeriod.map((e) => {
    const debit = roundMoney(e.debit || 0);
    const credit = roundMoney(e.credit || 0);
    running = roundMoney(running + debit - credit);
    totalDebits = roundMoney(totalDebits + debit);
    totalCredits = roundMoney(totalCredits + credit);
    return {
      id: e.id,
      date: e.entryDate,
      description: e.description,
      reference: e.referenceNo || e.referenceId || '—',
      entryType: e.entryType,
      debit,
      credit,
      balance: running,
    };
  });

  return {
    customer,
    openingBalance,
    totalDebits,
    totalCredits,
    closingBalance: running,
    rows,
  };
}

export interface PeriodPreset {
  key: 'week' | 'month' | 'last-month' | 'year' | 'last-year' | 'all' | 'custom';
  label: string;
}

export const DATE_PERIOD_PRESETS: PeriodPreset[] = [
  { key: 'all', label: 'All Time' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'last-month', label: 'Last Month' },
  { key: 'year', label: 'This Year' },
  { key: 'last-year', label: 'Previous Year' },
  { key: 'custom', label: 'Custom Range' },
];

export function resolveDatePresetRange(
  preset: PeriodPreset['key'],
  customFrom = '',
  customTo = '',
  refDate = new Date()
): { dateFrom: string; dateTo: string } {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const y = refDate.getFullYear();
  const m = refDate.getMonth();

  switch (preset) {
    case 'week': {
      const day = refDate.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      const start = new Date(refDate);
      start.setDate(refDate.getDate() + diff);
      return { dateFrom: iso(start), dateTo: iso(refDate) };
    }
    case 'month':
      return { dateFrom: iso(new Date(y, m, 1)), dateTo: iso(new Date(y, m + 1, 0)) };
    case 'last-month':
      return { dateFrom: iso(new Date(y, m - 1, 1)), dateTo: iso(new Date(y, m, 0)) };
    case 'year':
      return { dateFrom: `${y}-01-01`, dateTo: `${y}-12-31` };
    case 'last-year':
      return { dateFrom: `${y - 1}-01-01`, dateTo: `${y - 1}-12-31` };
    case 'custom':
      return { dateFrom: customFrom, dateTo: customTo };
    case 'all':
    default:
      return { dateFrom: '', dateTo: '' };
  }
}

export interface CustomerFinancialReportBundle {
  dailySales: Array<{ date: string; orders: number; subtotal: number; grandTotal: number; paid: number; outstanding: number }>;
  weeklySales: Array<{ weekStart: string; orders: number; grandTotal: number; paid: number; outstanding: number }>;
  monthlySales: Array<{ month: string; orders: number; grandTotal: number; paid: number; outstanding: number }>;
  annualSales: Array<{ year: string; orders: number; grandTotal: number; paid: number; outstanding: number }>;
  salesByCustomer: Array<{ customerId: string; customerCode: string; customerName: string; orders: number; grandTotal: number; paid: number; outstanding: number }>;
  salesByProduct: Array<{ itemId: string; sku: string; itemName: string; unit: string; quantitySold: number; revenue: number }>;
  customerDebtors: CustomerAccountOverview[];
  totalDebtorsAmount: number;
  totalSalesValue: number;
  totalVerifiedPaymentsReceived: number;
  totalPendingPayments: number;
  paymentsReceived: CustomerPayment[];
  partiallyPaidInvoices: SalesOrder[];
  fullyPaidInvoices: SalesOrder[];
  overdueAccounts: CustomerAccountOverview[];
  topCustomers: CustomerAccountOverview[];
}

function getIsoWeekStart(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function computeCustomerFinancialReports(
  dataset: ErpDataset,
  dateFrom = '',
  dateTo = ''
): CustomerFinancialReportBundle {
  const today = new Date().toISOString().slice(0, 10);
  const inRange = (d: string) => {
    if (!dateFrom && !dateTo) return true;
    if (!d) return false;
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const validSales = dataset.salesOrders.filter(
    (s) => s.paymentStatus !== 'Refunded' && s.paymentStatus !== 'Reversed' && inRange(s.saleDate)
  );

  const dailyMap = new Map<string, { orders: number; subtotal: number; grandTotal: number; paid: number; outstanding: number }>();
  const weeklyMap = new Map<string, { orders: number; grandTotal: number; paid: number; outstanding: number }>();
  const monthlyMap = new Map<string, { orders: number; grandTotal: number; paid: number; outstanding: number }>();
  const annualMap = new Map<string, { orders: number; grandTotal: number; paid: number; outstanding: number }>();
  const byCustMap = new Map<string, { customerId: string; customerCode: string; customerName: string; orders: number; grandTotal: number; paid: number; outstanding: number }>();
  const byProdMap = new Map<string, { itemId: string; sku: string; itemName: string; unit: string; quantitySold: number; revenue: number }>();

  let totalSalesValue = 0;

  for (const s of validSales) {
    totalSalesValue = roundMoney(totalSalesValue + s.grandTotal);
    const dKey = s.saleDate || 'Unknown';
    const wKey = getIsoWeekStart(dKey);
    const mKey = dKey.slice(0, 7);
    const yKey = dKey.slice(0, 4);

    const dEntry = dailyMap.get(dKey) || { orders: 0, subtotal: 0, grandTotal: 0, paid: 0, outstanding: 0 };
    dEntry.orders += 1;
    dEntry.subtotal = roundMoney(dEntry.subtotal + s.subtotal);
    dEntry.grandTotal = roundMoney(dEntry.grandTotal + s.grandTotal);
    dEntry.paid = roundMoney(dEntry.paid + s.amountPaid);
    dEntry.outstanding = roundMoney(dEntry.outstanding + s.outstandingAmount);
    dailyMap.set(dKey, dEntry);

    const wEntry = weeklyMap.get(wKey) || { orders: 0, grandTotal: 0, paid: 0, outstanding: 0 };
    wEntry.orders += 1;
    wEntry.grandTotal = roundMoney(wEntry.grandTotal + s.grandTotal);
    wEntry.paid = roundMoney(wEntry.paid + s.amountPaid);
    wEntry.outstanding = roundMoney(wEntry.outstanding + s.outstandingAmount);
    weeklyMap.set(wKey, wEntry);

    const mEntry = monthlyMap.get(mKey) || { orders: 0, grandTotal: 0, paid: 0, outstanding: 0 };
    mEntry.orders += 1;
    mEntry.grandTotal = roundMoney(mEntry.grandTotal + s.grandTotal);
    mEntry.paid = roundMoney(mEntry.paid + s.amountPaid);
    mEntry.outstanding = roundMoney(mEntry.outstanding + s.outstandingAmount);
    monthlyMap.set(mKey, mEntry);

    const yEntry = annualMap.get(yKey) || { orders: 0, grandTotal: 0, paid: 0, outstanding: 0 };
    yEntry.orders += 1;
    yEntry.grandTotal = roundMoney(yEntry.grandTotal + s.grandTotal);
    yEntry.paid = roundMoney(yEntry.paid + s.amountPaid);
    yEntry.outstanding = roundMoney(yEntry.outstanding + s.outstandingAmount);
    annualMap.set(yKey, yEntry);

    const cEntry = byCustMap.get(s.customerId) || {
      customerId: s.customerId,
      customerCode: s.customerCode,
      customerName: s.customerName,
      orders: 0,
      grandTotal: 0,
      paid: 0,
      outstanding: 0,
    };
    cEntry.orders += 1;
    cEntry.grandTotal = roundMoney(cEntry.grandTotal + s.grandTotal);
    cEntry.paid = roundMoney(cEntry.paid + s.amountPaid);
    cEntry.outstanding = roundMoney(cEntry.outstanding + s.outstandingAmount);
    byCustMap.set(s.customerId, cEntry);

    for (const line of s.items || []) {
      const pEntry = byProdMap.get(line.itemId) || {
        itemId: line.itemId,
        sku: line.sku,
        itemName: line.itemName,
        unit: line.unit,
        quantitySold: 0,
        revenue: 0,
      };
      pEntry.quantitySold = roundQty(pEntry.quantitySold + line.quantity);
      pEntry.revenue = roundMoney(pEntry.revenue + line.lineTotal);
      byProdMap.set(line.itemId, pEntry);
    }
  }

  const verifiedPayments = dataset.customerPayments.filter(
    (p) => (p.status === 'Approved' || p.status === 'Completed') && inRange(p.paymentDate)
  );
  const totalVerifiedPaymentsReceived = roundMoney(
    verifiedPayments.reduce((acc, p) => acc + (p.amount || 0), 0)
  );
  const totalPendingPayments = roundMoney(
    dataset.customerPayments
      .filter((p) => (p.status === 'Pending Approval' || p.status === 'Submitted') && inRange(p.paymentDate))
      .reduce((acc, p) => acc + (p.amount || 0), 0)
  );

  const overviews = dataset.customers.map((c) =>
    computeCustomerAccountOverview(c, dataset.salesOrders, dataset.customerPayments, dataset.customerLedger, today)
  );
  const customerDebtors = overviews
    .filter((o) => o.outstandingDebt > 0.01)
    .sort((a, b) => b.outstandingDebt - a.outstandingDebt);
  const totalDebtorsAmount = roundMoney(
    customerDebtors.reduce((acc, o) => acc + o.outstandingDebt, 0)
  );

  const partiallyPaidInvoices = validSales.filter((s) => s.paymentStatus === 'Partially Paid');
  const fullyPaidInvoices = validSales.filter((s) => s.paymentStatus === 'Paid');
  const overdueAccounts = overviews.filter((o) => o.isOverdue && o.outstandingDebt > 0.01);
  const topCustomers = [...overviews].sort((a, b) => b.totalPurchases - a.totalPurchases);

  return {
    dailySales: Array.from(dailyMap.entries())
      .map(([date, v]) => ({ date, ...v }))
      .sort((a, b) => b.date.localeCompare(a.date)),
    weeklySales: Array.from(weeklyMap.entries())
      .map(([weekStart, v]) => ({ weekStart, ...v }))
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart)),
    monthlySales: Array.from(monthlyMap.entries())
      .map(([month, v]) => ({ month, ...v }))
      .sort((a, b) => b.month.localeCompare(a.month)),
    annualSales: Array.from(annualMap.entries())
      .map(([year, v]) => ({ year, ...v }))
      .sort((a, b) => b.year.localeCompare(a.year)),
    salesByCustomer: Array.from(byCustMap.values()).sort((a, b) => b.grandTotal - a.grandTotal),
    salesByProduct: Array.from(byProdMap.values()).sort((a, b) => b.revenue - a.revenue),
    customerDebtors,
    totalDebtorsAmount,
    totalSalesValue,
    totalVerifiedPaymentsReceived,
    totalPendingPayments,
    paymentsReceived: [...verifiedPayments].sort((a, b) =>
      b.paymentDate.localeCompare(a.paymentDate)
    ),
    partiallyPaidInvoices,
    fullyPaidInvoices,
    overdueAccounts,
    topCustomers,
  };
}
