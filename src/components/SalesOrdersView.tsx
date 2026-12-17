import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CreditCard,
  PackageCheck,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { formatCurrency, todayIso } from '../lib/constraints';
import { computeSaleSummary, round2 } from '../lib/salesCalculations';
import type { CreateSaleOrderInput } from '../services/salesFinanceService';
import type {
  CompanyProfile,
  Customer,
  ItemMaster,
  ItemStockSummary,
  PaymentMethodType,
  ReceiptRecord,
  SaleLineItem,
  SalesOrder,
} from '../types/erp';
import { StatusText } from './StatusText';

interface DraftLine {
  key: string;
  itemId: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
}

interface SalesOrdersViewProps {
  customers: Customer[];
  items: ItemMaster[];
  stockSummaries: ItemStockSummary[];
  salesOrders: SalesOrder[];
  receipts: ReceiptRecord[];
  company: CompanyProfile | null;
  currency: string;
  canWrite: boolean;
  preselectedCustomerId?: string | null;
  onClearPreselectedCustomer?: () => void;
  onCreateSale: (input: CreateSaleOrderInput) => Promise<{
    saleId: string;
    invoiceNo: string;
    invoiceReceiptId: string;
  }>;
  onRequestGoodsRelease: (
    sale: SalesOrder,
    customer: Customer,
    requestedReleaseDate: string,
    reason: string
  ) => Promise<void>;
  onSubmitRefundRequest: (
    sale: SalesOrder,
    input: {
      refundType: 'REFUND' | 'REVERSAL';
      amount: number;
      restoreStock: boolean;
      reason: string;
    }
  ) => Promise<void>;
  onOpenReceipt: (receipt: ReceiptRecord) => void;
  onOpenPaymentForCustomer: (customerId: string, saleId?: string) => void;
}

export function SalesOrdersView({
  customers,
  items,
  stockSummaries,
  salesOrders,
  receipts,
  company,
  currency,
  canWrite,
  preselectedCustomerId,
  onClearPreselectedCustomer,
  onCreateSale,
  onRequestGoodsRelease,
  onSubmitRefundRequest,
  onOpenReceipt,
  onOpenPaymentForCustomer,
}: SalesOrdersViewProps) {
  const allowBackorders = Boolean(company?.allowBackorders);

  const stockMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of stockSummaries) {
      m.set(s.item.id, s.onHand);
    }
    return m;
  }, [stockSummaries]);

  const activeCustomers = useMemo(
    () => customers.filter((c) => c.status === 'Active'),
    [customers]
  );

  // Orders filter
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Sale Builder Modal State
  const [builderOpen, setBuilderOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [saleDate, setSaleDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState('');
  const [transactionType, setTransactionType] = useState<
    'Full Payment' | 'Part Payment' | 'Credit Sale'
  >('Full Payment');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('Bank Transfer');
  const [initialPaymentAmount, setInitialPaymentAmount] = useState<number>(0);
  const [bankReference, setBankReference] = useState('');
  const [taxRate, setTaxRate] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [submitGoodsRelease, setSubmitGoodsRelease] = useState(true);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [idemKey, setIdemKey] = useState('');
  const [submittingSale, setSubmittingSale] = useState(false);
  const [saleErr, setSaleErr] = useState('');

  // Goods Release Quick Modal
  const [releaseTarget, setReleaseTarget] = useState<SalesOrder | null>(null);
  const [releaseDate, setReleaseDate] = useState(todayIso());
  const [releaseReason, setReleaseReason] = useState('');
  const [releasing, setReleasing] = useState(false);

  // Refund / Reversal Modal
  const [refundTarget, setRefundTarget] = useState<SalesOrder | null>(null);
  const [refundType, setRefundType] = useState<'REFUND' | 'REVERSAL'>('REVERSAL');
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [restoreStock, setRestoreStock] = useState(true);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const openBuilder = (custIdOverride?: string) => {
    const defaultItem = items.find((i) => i.itemType === 'FINISHED') || items[0];
    setCustomerId(custIdOverride || activeCustomers[0]?.id || '');
    setSaleDate(todayIso());
    setDueDate('');
    setTransactionType('Full Payment');
    setPaymentMethod('Bank Transfer');
    setInitialPaymentAmount(defaultItem ? defaultItem.standardCost : 0);
    setBankReference('');
    setTaxRate(0);
    setNotes('');
    setSubmitGoodsRelease(true);
    setLines(
      defaultItem
        ? [
            {
              key: `ln_${Date.now()}`,
              itemId: defaultItem.id,
              quantity: 1,
              unitPrice: defaultItem.standardCost || 0,
              discountAmount: 0,
            },
          ]
        : []
    );
    setIdemKey(`sale_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    setSaleErr('');
    setBuilderOpen(true);
  };

  useEffect(() => {
    if (preselectedCustomerId && canWrite) {
      openBuilder(preselectedCustomerId);
      onClearPreselectedCustomer?.();
    }
  }, [preselectedCustomerId]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) || null,
    [customers, customerId]
  );

  const resolvedLineInputs = useMemo(() => {
    return lines
      .map((ln) => {
        const it = items.find((i) => i.id === ln.itemId);
        if (!it) return null;
        return {
          itemId: it.id,
          sku: it.sku,
          itemName: it.itemName,
          unit: it.unit,
          quantity: ln.quantity,
          unitPrice: ln.unitPrice,
          discountAmount: ln.discountAmount,
        };
      })
      .filter((x): x is Pick<SaleLineItem, 'itemId' | 'sku' | 'itemName' | 'unit' | 'quantity' | 'unitPrice' | 'discountAmount'> => x !== null);
  }, [lines, items]);

  const computedSummary = useMemo(
    () => computeSaleSummary(resolvedLineInputs, taxRate),
    [resolvedLineInputs, taxRate]
  );

  const effectiveInitialPay =
    transactionType === 'Full Payment'
      ? computedSummary.grandTotal
      : transactionType === 'Credit Sale'
        ? 0
        : Math.min(computedSummary.grandTotal, Math.max(0, round2(initialPaymentAmount)));

  const projectedBalance = selectedCustomer
    ? round2(selectedCustomer.outstandingBalance + computedSummary.grandTotal - effectiveInitialPay)
    : 0;

  const creditExceeded =
    Boolean(selectedCustomer) &&
    (selectedCustomer?.creditLimit || 0) > 0 &&
    projectedBalance > (selectedCustomer?.creditLimit || 0) + 0.01;

  const stockViolationLine = useMemo(() => {
    if (allowBackorders) return null;
    for (const ln of resolvedLineInputs) {
      const avail = stockMap.get(ln.itemId) ?? 0;
      if (ln.quantity > avail + 0.0001) {
        return { itemName: ln.itemName, requested: ln.quantity, available: avail, unit: ln.unit };
      }
    }
    return null;
  }, [resolvedLineInputs, stockMap, allowBackorders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...salesOrders]
      .sort((a, b) => b.saleDate.localeCompare(a.saleDate))
      .filter((s) => {
        if (statusFilter !== 'ALL' && s.paymentStatus !== statusFilter) return false;
        if (q) {
          const hay = `${s.invoiceNo} ${s.receiptNo || ''} ${s.customerName} ${s.customerCode} ${s.items.map((i) => i.itemName).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [salesOrders, search, statusFilter]);

  const totals = useMemo(() => {
    const active = salesOrders.filter((s) => s.paymentStatus !== 'Refunded' && s.paymentStatus !== 'Reversed');
    return {
      totalSalesValue: active.reduce((s, o) => s + o.grandTotal, 0),
      confirmedPaid: active.reduce((s, o) => s + o.amountPaid, 0),
      outstanding: active.reduce((s, o) => s + o.outstandingAmount, 0),
      creditCount: active.filter((o) => o.outstandingAmount > 0).length,
    };
  }, [salesOrders]);

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#E2E8F0] dark:divide-[#1E3A5F]">
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Gross Sales Orders</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
            {formatCurrency(totals.totalSalesValue, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">{salesOrders.length} total order(s)</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Confirmed Cash Received</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA]">
            {formatCurrency(totals.confirmedPaid, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">ED-verified payments only</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Open Invoice Balance</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-[#FCA5A5]">
            {formatCurrency(totals.outstanding, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">{totals.creditCount} unpaid/part-paid invoice(s)</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Backorder Policy</div>
          <div className="text-xl font-bold text-[#0F172A] dark:text-white">
            {allowBackorders ? 'Permitted' : 'Strict Stock'}
          </div>
          <div className="text-[11px] text-[#475569]">
            {allowBackorders ? 'Orders allowed above on-hand' : 'Blocks sales exceeding available stock'}
          </div>
        </div>
      </div>

      {/* Filter & Create Toolbar */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-52 max-w-sm">
            <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice, customer, product..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Overdue">Overdue</option>
            <option value="Refunded">Refunded</option>
            <option value="Reversed">Reversed</option>
          </select>
        </div>

        {canWrite && (
          <button
            type="button"
            disabled={activeCustomers.length === 0 || items.length === 0}
            onClick={() => openBuilder()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] disabled:opacity-50 rounded-md whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
            New Customer Sale
          </button>
        )}
      </div>

      {/* Orders Table */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-slate-400">
                <th className="px-4 py-2.5 font-semibold">Invoice / Date</th>
                <th className="px-4 py-2.5 font-semibold">Customer</th>
                <th className="px-4 py-2.5 font-semibold">Products</th>
                <th className="px-4 py-2.5 font-semibold text-right">Grand Total</th>
                <th className="px-4 py-2.5 font-semibold text-right">Confirmed Paid</th>
                <th className="px-4 py-2.5 font-semibold text-right">Outstanding</th>
                <th className="px-4 py-2.5 font-semibold">Payment / Release</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-[#475569]">
                    No sales orders recorded yet.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((s) => {
                  const docForSale =
                    receipts.find((r) => r.saleId === s.id && r.documentKind === 'SALES_RECEIPT') ||
                    receipts.find((r) => r.saleId === s.id);
                  const custObj = customers.find((c) => c.id === s.customerId);
                  return (
                    <tr key={s.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-[#0A4DA2] dark:text-[#60A5FA]">
                          {s.invoiceNo}
                        </div>
                        <div className="font-mono text-[11px] text-[#475569]">{s.saleDate}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[#0F172A] dark:text-white">{s.customerName}</div>
                        <div className="font-mono text-[11px] text-[#475569]">{s.customerCode} · {s.transactionType}</div>
                      </td>
                      <td className="px-4 py-2.5 text-xs max-w-xs">
                        {s.items.map((l) => `${l.itemName} × ${l.quantity}`).join(', ')}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                        {formatCurrency(s.grandTotal, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA] whitespace-nowrap">
                        <div>{formatCurrency(s.amountPaid, currency)}</div>
                        {s.pendingPaymentAmount > 0 && (
                          <div className="text-[10px] text-[#B8860B]">
                            +{formatCurrency(s.pendingPaymentAmount, currency)} pending
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[#DC2626] dark:text-[#FCA5A5] whitespace-nowrap">
                        {formatCurrency(s.outstandingAmount, currency)}
                      </td>
                      <td className="px-4 py-2.5 space-y-0.5">
                        <StatusText value={s.paymentStatus} />
                        <div className="text-[11px] text-[#475569]">
                          Release: <span className="font-medium">{s.releaseStatus}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                        {docForSale && (
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(docForSale)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-[#E2E8F0] dark:border-[#1E3A5F] rounded hover:bg-[#F0F7FF] dark:hover:bg-[#13294B]"
                            title="View printable invoice or receipt"
                          >
                            <Receipt className="w-3 h-3 text-[#0A4DA2]" />
                            Doc
                          </button>
                        )}
                        {canWrite && s.outstandingAmount > 0 && s.paymentStatus !== 'Refunded' && s.paymentStatus !== 'Reversed' && (
                          <button
                            type="button"
                            onClick={() => onOpenPaymentForCustomer(s.customerId, s.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#0A4DA2] border border-[#0A4DA2]/30 rounded hover:bg-[#F0F7FF]"
                            title="Record customer payment for ED verification"
                          >
                            <CreditCard className="w-3 h-3" />
                            Pay
                          </button>
                        )}
                        {canWrite &&
                          custObj &&
                          (s.releaseStatus === 'Not Requested' || s.releaseStatus === 'Rejected') &&
                          s.paymentStatus !== 'Refunded' &&
                          s.paymentStatus !== 'Reversed' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReleaseTarget(s);
                                setReleaseDate(todayIso());
                                setReleaseReason(`Warehouse release for ${s.invoiceNo}`);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#B8860B] border border-[#D4AF37]/50 rounded hover:bg-[#FFFDF5]"
                              title="Submit Goods Release approval request"
                            >
                              <PackageCheck className="w-3 h-3" />
                              Release
                            </button>
                          )}
                        {canWrite &&
                          s.paymentStatus !== 'Refunded' &&
                          s.paymentStatus !== 'Reversed' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRefundTarget(s);
                                setRefundType(s.amountPaid > 0 ? 'REFUND' : 'REVERSAL');
                                setRefundAmount(s.grandTotal);
                                setRestoreStock(s.releaseStatus === 'Released');
                                setRefundReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#DC2626] border border-[#FCA5A5]/60 rounded hover:bg-[#FEF2F2]"
                              title="Submit refund or reversal request for ED approval"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Multi-Product Sales Builder Modal */}
      {builderOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-4"
          onClick={() => setBuilderOpen(false)}
        >
          <form
            className="w-full max-w-4xl bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!selectedCustomer) {
                setSaleErr('Select an Active customer.');
                return;
              }
              if (stockViolationLine) {
                setSaleErr(
                  `Stock limit reached for ${stockViolationLine.itemName}: available ${stockViolationLine.available} ${stockViolationLine.unit}.`
                );
                return;
              }
              setSaleErr('');
              setSubmittingSale(true);
              try {
                const res = await onCreateSale({
                  customerId: selectedCustomer.id,
                  saleDate,
                  dueDate,
                  transactionType,
                  paymentMethod,
                  initialPaymentAmount: effectiveInitialPay,
                  bankReference,
                  taxRate,
                  notes,
                  items: resolvedLineInputs,
                  allowBackorders,
                  submitGoodsRelease,
                  idempotencyKey: idemKey,
                  currentStockByItem: stockMap,
                  customerContact: {
                    email: selectedCustomer.email,
                    phone: selectedCustomer.phone,
                    address: selectedCustomer.address,
                  },
                });
                setBuilderOpen(false);
                const createdInvoice = receipts.find((r) => r.id === res.invoiceReceiptId);
                if (createdInvoice) onOpenReceipt(createdInvoice);
              } catch (err) {
                setSaleErr(err instanceof Error ? err.message : 'Failed to create sales order.');
              } finally {
                setSubmittingSale(false);
              }
            }}
          >
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 font-semibold text-sm text-[#0F172A] dark:text-white">
                <ShoppingCart className="w-4 h-4 text-[#0A4DA2]" />
                <span>Create Customer Sales Order</span>
              </div>
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                className="p-1 text-[#475569] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto text-sm">
              {/* Customer & Dates */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                    Select Customer *
                  </label>
                  <select
                    required
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                  >
                    <option value="">Choose active customer...</option>
                    {activeCustomers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.customerCode}) · Debt: {formatCurrency(c.outstandingBalance, currency)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                    Sale Date
                  </label>
                  <input
                    type="date"
                    required
                    value={saleDate}
                    onChange={(e) => setSaleDate(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                    Due Date (Credit/Part Pay)
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                  />
                </div>
              </div>

              {selectedCustomer && (
                <div className="bg-[#F0F7FF] dark:bg-[#07152B] border border-[#BBDEFB] dark:border-[#1E3A5F] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span>
                    Current Balance:{' '}
                    <strong className="font-mono">{formatCurrency(selectedCustomer.outstandingBalance, currency)}</strong>
                  </span>
                  <span>
                    Credit Limit:{' '}
                    <strong className="font-mono">{formatCurrency(selectedCustomer.creditLimit, currency)}</strong>
                  </span>
                  <span>
                    Projected Balance:{' '}
                    <strong className={`font-mono ${creditExceeded ? 'text-[#DC2626]' : 'text-[#0A4DA2] dark:text-[#60A5FA]'}`}>
                      {formatCurrency(projectedBalance, currency)}
                    </strong>
                  </span>
                </div>
              )}

              {/* Product Lines Builder */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Products Purchased ({lines.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const nextItem = items.find((i) => i.itemType === 'FINISHED') || items[0];
                      if (!nextItem) return;
                      setLines((prev) => [
                        ...prev,
                        {
                          key: `ln_${Date.now()}_${prev.length}`,
                          itemId: nextItem.id,
                          quantity: 1,
                          unitPrice: nextItem.standardCost || 0,
                          discountAmount: 0,
                        },
                      ]);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0A4DA2] border border-[#0A4DA2]/40 rounded hover:bg-[#F0F7FF]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Product Line
                  </button>
                </div>

                <div className="border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-[#475569]">
                        <th className="px-3 py-2 font-semibold">Product (SKU / Stock)</th>
                        <th className="px-3 py-2 font-semibold w-24">Qty</th>
                        <th className="px-3 py-2 font-semibold w-32">Unit Price</th>
                        <th className="px-3 py-2 font-semibold w-28">Discount</th>
                        <th className="px-3 py-2 font-semibold text-right w-32">Line Total</th>
                        <th className="px-2 py-2 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
                      {lines.map((ln, idx) => {
                        const matched = items.find((i) => i.id === ln.itemId);
                        const avail = stockMap.get(ln.itemId) ?? 0;
                        const computedLine = Math.max(0, round2(ln.quantity * ln.unitPrice - ln.discountAmount));
                        const overStock = !allowBackorders && ln.quantity > avail + 0.0001;
                        return (
                          <tr key={ln.key}>
                            <td className="px-3 py-2">
                              <select
                                value={ln.itemId}
                                onChange={(e) => {
                                  const nextIt = items.find((i) => i.id === e.target.value);
                                  setLines((prev) =>
                                    prev.map((row, rIdx) =>
                                      rIdx === idx
                                        ? {
                                            ...row,
                                            itemId: e.target.value,
                                            unitPrice: nextIt?.standardCost || 0,
                                          }
                                        : row
                                    )
                                  );
                                }}
                                className="w-full px-2 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded"
                              >
                                {items.map((it) => (
                                  <option key={it.id} value={it.id}>
                                    {it.itemName} ({it.sku}) · Stock: {stockMap.get(it.id) ?? 0} {it.unit}
                                  </option>
                                ))}
                              </select>
                              {overStock && (
                                <div className="text-[10px] text-[#DC2626] mt-0.5 font-medium">
                                  Exceeds stock on hand ({avail} {matched?.unit})
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0.01}
                                step="any"
                                value={ln.quantity}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((r, rIdx) =>
                                      rIdx === idx ? { ...r, quantity: Number(e.target.value) || 0 } : r
                                    )
                                  )
                                }
                                className="w-full px-2 py-1.5 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={ln.unitPrice}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((r, rIdx) =>
                                      rIdx === idx ? { ...r, unitPrice: Number(e.target.value) || 0 } : r
                                    )
                                  )
                                }
                                className="w-full px-2 py-1.5 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={ln.discountAmount}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((r, rIdx) =>
                                      rIdx === idx
                                        ? { ...r, discountAmount: Number(e.target.value) || 0 }
                                        : r
                                    )
                                  )
                                }
                                className="w-full px-2 py-1.5 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded"
                              />
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                              {formatCurrency(computedLine, currency)}
                            </td>
                            <td className="px-2 py-2 text-center">
                              <button
                                type="button"
                                disabled={lines.length <= 1}
                                onClick={() => setLines((prev) => prev.filter((_, rIdx) => rIdx !== idx))}
                                className="p-1 text-[#DC2626] disabled:opacity-30"
                                title="Remove product line"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payment & Totals Split */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <div className="space-y-3 bg-[#F8FAFC] dark:bg-[#07152B] p-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
                        Transaction Type
                      </label>
                      <select
                        value={transactionType}
                        onChange={(e) => {
                          const val = e.target.value as 'Full Payment' | 'Part Payment' | 'Credit Sale';
                          setTransactionType(val);
                          if (val === 'Full Payment') setInitialPaymentAmount(computedSummary.grandTotal);
                          if (val === 'Credit Sale') setInitialPaymentAmount(0);
                        }}
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                      >
                        <option value="Full Payment">Full Payment</option>
                        <option value="Part Payment">Part Payment</option>
                        <option value="Credit Sale">Credit Sale</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
                        Payment Method
                      </label>
                      <select
                        disabled={transactionType === 'Credit Sale'}
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodType)}
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#0D1E3A] disabled:opacity-50 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                      >
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash">Cash</option>
                        <option value="POS">POS</option>
                        <option value="Mobile Payment">Mobile Payment</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  {transactionType !== 'Credit Sale' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          Initial Amount ({currency})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={computedSummary.grandTotal}
                          step="0.01"
                          disabled={transactionType === 'Full Payment'}
                          value={
                            transactionType === 'Full Payment'
                              ? computedSummary.grandTotal
                              : initialPaymentAmount
                          }
                          onChange={(e) => setInitialPaymentAmount(Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-2 text-xs font-mono bg-white dark:bg-[#0D1E3A] disabled:opacity-60 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#475569] mb-1">
                          Transfer / Teller Ref
                        </label>
                        <input
                          type="text"
                          value={bankReference}
                          onChange={(e) => setBankReference(e.target.value)}
                          placeholder="Optional bank ref"
                          className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#475569] mb-1">
                        Tax Rate (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        value={taxRate}
                        onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs pt-5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={submitGoodsRelease}
                        onChange={(e) => setSubmitGoodsRelease(e.target.checked)}
                        className="rounded border-[#CBD5E1]"
                      />
                      <span>Submit Goods Release Request</span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#475569] mb-1">Order Notes</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Delivery instructions or invoice remarks..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                    />
                  </div>
                </div>

                <div className="bg-[#F8FAFC] dark:bg-[#07152B] p-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] space-y-2 text-xs">
                  <div className="flex justify-between text-[#475569]">
                    <span>Total Quantity Purchased</span>
                    <span className="font-mono font-semibold">{computedSummary.totalQuantity}</span>
                  </div>
                  <div className="flex justify-between text-[#475569]">
                    <span>Gross Subtotal</span>
                    <span className="font-mono">{formatCurrency(computedSummary.subtotal, currency)}</span>
                  </div>
                  <div className="flex justify-between text-[#DC2626]">
                    <span>Discount</span>
                    <span className="font-mono">-{formatCurrency(computedSummary.discountTotal, currency)}</span>
                  </div>
                  <div className="flex justify-between text-[#475569]">
                    <span>Tax ({taxRate}%)</span>
                    <span className="font-mono">{formatCurrency(computedSummary.taxTotal, currency)}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-[#0F172A] dark:text-white pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                    <span>Grand Total</span>
                    <span className="font-mono">{formatCurrency(computedSummary.grandTotal, currency)}</span>
                  </div>
                  <div className="flex justify-between text-[#0A4DA2] dark:text-[#60A5FA]">
                    <span>Submitted Payment (Awaiting ED Verification)</span>
                    <span className="font-mono font-semibold">{formatCurrency(effectiveInitialPay, currency)}</span>
                  </div>
                  <div className="flex justify-between text-[#DC2626] dark:text-[#FCA5A5]">
                    <span>Unverified / Credit Balance on Order</span>
                    <span className="font-mono font-semibold">
                      {formatCurrency(Math.max(0, computedSummary.grandTotal - effectiveInitialPay), currency)}
                    </span>
                  </div>

                  {creditExceeded && (
                    <div className="mt-2 p-2.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-[#92400E] dark:text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D4AF37]" />
                      <span>
                        Projected balance exceeds customer credit limit. Order will be flagged for{' '}
                        <strong>Executive Director Credit Exception Approval</strong> prior to goods dispatch.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {saleErr && (
                <div className="p-3 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 text-xs text-[#DC2626] dark:text-[#FCA5A5]">
                  {saleErr}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#1E3A5F] flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-[#475569] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingSale || resolvedLineInputs.length === 0 || Boolean(stockViolationLine)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] disabled:opacity-50 rounded-md"
              >
                {submittingSale ? 'Confirming Sale...' : 'Confirm Sale & Generate Invoice'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Goods Release Request Modal */}
      {releaseTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => setReleaseTarget(null)}
        >
          <form
            className="w-full max-w-md bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const custObj = customers.find((c) => c.id === releaseTarget.customerId);
              if (!custObj) return;
              setReleasing(true);
              try {
                await onRequestGoodsRelease(releaseTarget, custObj, releaseDate, releaseReason);
                setReleaseTarget(null);
              } finally {
                setReleasing(false);
              }
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-[#0F172A] dark:text-white">
                Request Goods Release · {releaseTarget.invoiceNo}
              </h3>
              <button type="button" onClick={() => setReleaseTarget(null)}>
                <X className="w-4 h-4 text-[#475569]" />
              </button>
            </div>
            <div className="text-xs text-[#475569] space-y-1">
              <div>Customer: <strong>{releaseTarget.customerName}</strong></div>
              <div>Items: {releaseTarget.items.map((l) => `${l.itemName} (${l.quantity} ${l.unit})`).join(', ')}</div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">Requested Release Date</label>
              <input
                type="date"
                required
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">Justification / Dispatch Notes *</label>
              <textarea
                rows={3}
                required
                value={releaseReason}
                onChange={(e) => setReleaseReason(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReleaseTarget(null)} className="px-3 py-1.5 text-xs border rounded-md">
                Cancel
              </button>
              <button
                type="submit"
                disabled={releasing}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] rounded-md"
              >
                {releasing ? 'Submitting...' : 'Submit to Executive Director'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Controlled Refund / Reversal Request Modal */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => setRefundTarget(null)}
        >
          <form
            className="w-full max-w-md bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmittingRefund(true);
              try {
                await onSubmitRefundRequest(refundTarget, {
                  refundType,
                  amount: refundAmount,
                  restoreStock,
                  reason: refundReason,
                });
                setRefundTarget(null);
              } finally {
                setSubmittingRefund(false);
              }
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-[#DC2626] dark:text-[#FCA5A5]">
                Request Refund / Sales Reversal · {refundTarget.invoiceNo}
              </h3>
              <button type="button" onClick={() => setRefundTarget(null)}>
                <X className="w-4 h-4 text-[#475569]" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-[#475569] mb-1">Request Type</label>
                <select
                  value={refundType}
                  onChange={(e) => setRefundType(e.target.value as 'REFUND' | 'REVERSAL')}
                  className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                >
                  <option value="REFUND">Refund (Credit / Cash Back)</option>
                  <option value="REVERSAL">Full Sales Reversal</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#475569] mb-1">Amount ({currency})</label>
                <input
                  type="number"
                  min={0.01}
                  max={refundTarget.grandTotal}
                  step="0.01"
                  required
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>
            </div>

            {refundTarget.releaseStatus === 'Released' && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={restoreStock}
                  onChange={(e) => setRestoreStock(e.target.checked)}
                />
                <span>Restore dispatched stock quantities back into inventory ledger upon ED approval</span>
              </label>
            )}

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Mandatory Reversal Reason *
              </label>
              <textarea
                rows={3}
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Explain why this order is being reversed or refunded..."
                className="w-full px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="px-3 py-1.5 text-xs border rounded-md">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingRefund}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md"
              >
                {submittingRefund ? 'Submitting...' : 'Submit for ED Approval'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
