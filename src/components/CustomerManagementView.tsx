import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CreditCard,
  Edit3,
  Eye,
  FileSpreadsheet,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  UserCheck,
  X,
} from 'lucide-react';
import { formatCurrency, todayIso } from '../lib/constraints';
import {
  computeCustomerAccountOverview,
  DATE_PERIOD_PRESETS,
  resolveDatePresetRange,
  type PeriodPreset,
} from '../lib/salesCalculations';
import type { CustomerFormInput } from '../services/salesFinanceService';
import type {
  Customer,
  CustomerPayment,
  ReceiptRecord,
  SalesOrder,
} from '../types/erp';
import { StatusText } from './StatusText';

const CUSTOMER_CATEGORIES = [
  'Distributor',
  'Wholesaler',
  'Retailer',
  'Contractor',
  'Corporate',
  'Walk-in',
];

interface CustomerManagementViewProps {
  customers: Customer[];
  salesOrders: SalesOrder[];
  customerPayments: CustomerPayment[];
  receipts: ReceiptRecord[];
  currency: string;
  canWrite: boolean;
  onSaveCustomer: (data: CustomerFormInput, editId?: string) => Promise<void>;
  onOpenReceipt: (receipt: ReceiptRecord) => void;
  onStartSaleForCustomer: (customerId: string) => void;
  onOpenPaymentForCustomer: (customerId: string, saleId?: string) => void;
  onOpenStatementForCustomer: (customerId: string) => void;
}

export function CustomerManagementView({
  customers,
  salesOrders,
  customerPayments,
  receipts,
  currency,
  canWrite,
  onSaveCustomer,
  onOpenReceipt,
  onStartSaleForCustomer,
  onOpenPaymentForCustomer,
  onOpenStatementForCustomer,
}: CustomerManagementViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Customer['status']>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  // Customer Account Dashboard filters
  const [dashTab, setDashTab] = useState<'purchases' | 'payments'>('purchases');
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset['key']>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // Modal Form state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [form, setForm] = useState<CustomerFormInput>({
    customerCode: '',
    name: '',
    category: 'Distributor',
    phone: '',
    email: '',
    address: '',
    dateRegistered: todayIso(),
    creditLimit: 500000,
    openingBalance: 0,
    status: 'Active',
    notes: '',
  });

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (q) {
        const hay = `${c.customerCode} ${c.name} ${c.phone || ''} ${c.email || ''} ${c.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [customers, search, statusFilter, categoryFilter]);

  const portfolioStats = useMemo(() => {
    const totalReceivables = customers.reduce((s, c) => s + Math.max(0, c.outstandingBalance), 0);
    const activeCount = customers.filter((c) => c.status === 'Active').length;
    const creditAlertCount = customers.filter(
      (c) => c.creditLimit > 0 && c.outstandingBalance > c.creditLimit
    ).length;
    return {
      totalCustomers: customers.length,
      activeCount,
      totalReceivables,
      creditAlertCount,
    };
  }, [customers]);

  const openCreateModal = () => {
    setEditingCustomer(null);
    setFormErr('');
    setForm({
      customerCode: '',
      name: '',
      category: 'Distributor',
      phone: '',
      email: '',
      address: '',
      dateRegistered: todayIso(),
      creditLimit: 500000,
      openingBalance: 0,
      status: 'Active',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingCustomer(c);
    setFormErr('');
    setForm({
      customerCode: c.customerCode,
      name: c.name,
      category: c.category || 'Distributor',
      phone: c.phone || '',
      email: c.email || '',
      address: c.address || '',
      dateRegistered: c.dateRegistered,
      creditLimit: c.creditLimit,
      openingBalance: c.openingBalance,
      status: c.status,
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  // Dashboard data for selected customer
  const dashboardData = useMemo(() => {
    if (!selectedCustomer) return null;
    const overview = computeCustomerAccountOverview(
      selectedCustomer,
      salesOrders,
      customerPayments
    );
    const range = resolveDatePresetRange(periodPreset, customFrom, customTo);
    const custSales = salesOrders
      .filter((s) => s.customerId === selectedCustomer.id)
      .filter((s) => {
        if (range.dateFrom && s.saleDate < range.dateFrom) return false;
        if (range.dateTo && s.saleDate > range.dateTo) return false;
        return true;
      })
      .sort((a, b) => b.saleDate.localeCompare(a.saleDate));

    const custPayments = customerPayments
      .filter((p) => p.customerId === selectedCustomer.id)
      .filter((p) => {
        if (range.dateFrom && p.paymentDate < range.dateFrom) return false;
        if (range.dateTo && p.paymentDate > range.dateTo) return false;
        return true;
      })
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

    return { overview, custSales, custPayments };
  }, [selectedCustomer, salesOrders, customerPayments, periodPreset, customFrom, customTo]);

  // ─── Customer Account Dashboard Sub-View ──────────────────────────────────
  if (selectedCustomer && dashboardData) {
    const { overview, custSales, custPayments } = dashboardData;
    const creditUtilPct =
      selectedCustomer.creditLimit > 0
        ? Math.round((selectedCustomer.outstandingBalance / selectedCustomer.creditLimit) * 100)
        : 0;

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedCustomerId(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#0D1E3A] hover:bg-[#F8FAFC] dark:hover:bg-[#13294B] rounded-md"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Customers
            </button>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
                  {selectedCustomer.name}
                </h2>
                <span className="font-mono text-xs text-[#0A4DA2] dark:text-[#60A5FA] font-semibold">
                  {selectedCustomer.customerCode}
                </span>
                <StatusText value={selectedCustomer.status} />
              </div>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                {selectedCustomer.category} · Registered {selectedCustomer.dateRegistered}
                {selectedCustomer.phone ? ` · ${selectedCustomer.phone}` : ''}
                {selectedCustomer.email ? ` · ${selectedCustomer.email}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canWrite && (
              <>
                <button
                  type="button"
                  onClick={() => onStartSaleForCustomer(selectedCustomer.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] rounded-md"
                >
                  <ShoppingCart className="w-3.5 h-3.5 text-[#F9E2AF]" />
                  New Sale
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPaymentForCustomer(selectedCustomer.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#063A7A] dark:text-[#F9E2AF] bg-[#FFFDF5] dark:bg-[#13294B] border border-[#D4AF37]/50 hover:bg-[#FEF3C7]/40 rounded-md"
                >
                  <CreditCard className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Record Payment
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onOpenStatementForCustomer(selectedCustomer.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#0D1E3A] hover:bg-[#F8FAFC] dark:hover:bg-[#13294B] rounded-md"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#0A4DA2]" />
              Account Statement
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={() => openEditModal(selectedCustomer)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md hover:bg-[#F8FAFC]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Profile
              </button>
            )}
          </div>
        </div>

        {/* Account Overview Strip */}
        <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 sm:divide-x divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          <div className="px-5 py-4 space-y-0.5">
            <div className="text-xs font-medium text-[#475569] dark:text-slate-400">
              Total Purchases
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
              {formatCurrency(overview.totalPurchases, currency)}
            </div>
            <div className="text-[11px] text-[#475569]">
              {overview.transactionCount} order(s) · Last: {overview.lastPurchaseDate || 'None'}
            </div>
          </div>

          <div className="px-5 py-4 space-y-0.5">
            <div className="text-xs font-medium text-[#475569] dark:text-slate-400">
              Confirmed Amount Paid
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA]">
              {formatCurrency(overview.totalApprovedPaid, currency)}
            </div>
            <div className="text-[11px] text-[#475569]">
              {overview.pendingPayments > 0
                ? `${formatCurrency(overview.pendingPayments, currency)} awaiting ED confirmation`
                : 'Verified receipts posted'}
            </div>
          </div>

          <div className="px-5 py-4 space-y-0.5">
            <div className="text-xs font-medium text-[#475569] dark:text-slate-400">
              Outstanding Debt
            </div>
            <div
              className={`text-xl font-bold font-mono tabular-nums ${
                overview.outstandingDebt > 0
                  ? 'text-[#DC2626] dark:text-[#FCA5A5]'
                  : 'text-[#0A4DA2] dark:text-[#60A5FA]'
              }`}
            >
              {formatCurrency(overview.outstandingDebt, currency)}
            </div>
            <div className="text-[11px] text-[#475569]">
              Opening bal: {formatCurrency(selectedCustomer.openingBalance, currency)}
            </div>
          </div>

          <div className="px-5 py-4 space-y-0.5">
            <div className="text-xs font-medium text-[#475569] dark:text-slate-400">
              Credit Policy Limit
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#B8860B] dark:text-[#F9E2AF]">
              {formatCurrency(selectedCustomer.creditLimit, currency)}
            </div>
            <div className="text-[11px] text-[#475569]">
              {selectedCustomer.creditLimit > 0
                ? `${creditUtilPct}% credit utilized`
                : 'Cash / Advance only'}
            </div>
          </div>

          <div className="px-5 py-4 space-y-1">
            <div className="text-xs font-medium text-[#475569] dark:text-slate-400">
              Address &amp; Notes
            </div>
            <div className="text-xs text-[#0F172A] dark:text-slate-200 line-clamp-2">
              {selectedCustomer.address || 'No street address on file'}
            </div>
            {selectedCustomer.notes && (
              <div className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                {selectedCustomer.notes}
              </div>
            )}
          </div>
        </div>

        {/* History Tabs & Date Filters */}
        <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDashTab('purchases')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                dashTab === 'purchases'
                  ? 'bg-[#0A4DA2] text-white'
                  : 'text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              Purchase History ({custSales.length})
            </button>
            <button
              type="button"
              onClick={() => setDashTab('payments')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                dashTab === 'payments'
                  ? 'bg-[#0A4DA2] text-white'
                  : 'text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              Payment History ({custPayments.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={periodPreset}
              onChange={(e) => setPeriodPreset(e.target.value as PeriodPreset['key'])}
              className="px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            >
              {DATE_PERIOD_PRESETS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
            {periodPreset === 'custom' && (
              <>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-2 py-1.5 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
                <span>to</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-2 py-1.5 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </>
            )}
          </div>
        </div>

        {dashTab === 'purchases' ? (
          <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-slate-400">
                    <th className="px-4 py-2.5 font-semibold">Invoice / Receipt</th>
                    <th className="px-4 py-2.5 font-semibold">Date</th>
                    <th className="px-4 py-2.5 font-semibold">Products &amp; Qty</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Grand Total</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Amount Paid</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Balance</th>
                    <th className="px-4 py-2.5 font-semibold">Payment Status</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
                  {custSales.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs text-[#475569]">
                        No sales transactions recorded in this date period.
                      </td>
                    </tr>
                  ) : (
                    custSales.map((s) => {
                      const docForSale =
                        receipts.find((r) => r.saleId === s.id && r.documentKind === 'SALES_RECEIPT') ||
                        receipts.find((r) => r.saleId === s.id);
                      return (
                        <tr key={s.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                          <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0A4DA2] dark:text-[#60A5FA] whitespace-nowrap">
                            <div>{s.invoiceNo}</div>
                            {s.receiptNo && (
                              <div className="text-[10px] text-[#475569]">{s.receiptNo}</div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">{s.saleDate}</td>
                          <td className="px-4 py-2.5 text-xs">
                            {s.items.map((l) => `${l.itemName} (${l.quantity} ${l.unit})`).join(', ')}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                            {formatCurrency(s.grandTotal, currency)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA] whitespace-nowrap">
                            <div>{formatCurrency(s.amountPaid, currency)}</div>
                            {s.pendingPaymentAmount > 0 && (
                              <div className="text-[10px] text-[#B8860B]">
                                +{formatCurrency(s.pendingPaymentAmount, currency)} pending ED
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[#DC2626] dark:text-[#FCA5A5] whitespace-nowrap">
                            {formatCurrency(s.outstandingAmount, currency)}
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusText value={s.paymentStatus} />
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                            {docForSale && (
                              <button
                                type="button"
                                onClick={() => onOpenReceipt(docForSale)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-[#E2E8F0] dark:border-[#1E3A5F] rounded hover:bg-[#F0F7FF] dark:hover:bg-[#13294B]"
                              >
                                <Receipt className="w-3 h-3 text-[#0A4DA2]" />
                                View Doc
                              </button>
                            )}
                            {canWrite && s.outstandingAmount > 0 && s.paymentStatus !== 'Refunded' && s.paymentStatus !== 'Reversed' && (
                              <button
                                type="button"
                                onClick={() => onOpenPaymentForCustomer(selectedCustomer.id, s.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#0A4DA2] border border-[#0A4DA2]/30 rounded hover:bg-[#F0F7FF]"
                              >
                                Pay Balance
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
        ) : (
          <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-slate-400">
                    <th className="px-4 py-2.5 font-semibold">Reference</th>
                    <th className="px-4 py-2.5 font-semibold">Date</th>
                    <th className="px-4 py-2.5 font-semibold">Method &amp; Bank Ref</th>
                    <th className="px-4 py-2.5 font-semibold">Invoice</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                    <th className="px-4 py-2.5 font-semibold">Verification Status</th>
                    <th className="px-4 py-2.5 font-semibold">Received By</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
                  {custPayments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs text-[#475569]">
                        No customer payments recorded in this date period.
                      </td>
                    </tr>
                  ) : (
                    custPayments.map((p) => {
                      const matchedRcp = p.receiptId
                        ? receipts.find((r) => r.id === p.receiptId)
                        : undefined;
                      return (
                        <tr key={p.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                          <td className="px-4 py-2.5 font-mono text-xs font-semibold">{p.paymentRef}</td>
                          <td className="px-4 py-2.5 font-mono text-xs">{p.paymentDate}</td>
                          <td className="px-4 py-2.5 text-xs">
                            <div>{p.paymentMethod}</div>
                            {p.bankReference && (
                              <div className="font-mono text-[10px] text-[#475569]">Ref: {p.bankReference}</div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs">{p.invoiceNo || 'Account Credit'}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">
                            {formatCurrency(p.amount, currency)}
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusText value={p.status} />
                            {p.reviewComment && (
                              <div className="text-[10px] text-[#475569] max-w-44 truncate">{p.reviewComment}</div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-xs">
                            <div>{p.submittedByName}</div>
                            {p.reviewedByName && (
                              <div className="text-[10px] text-[#475569]">ED: {p.reviewedByName}</div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {p.status === 'Approved' && matchedRcp ? (
                              <button
                                type="button"
                                onClick={() => onOpenReceipt(matchedRcp)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#0A4DA2] border border-[#E2E8F0] rounded hover:bg-[#F0F7FF]"
                              >
                                <Receipt className="w-3 h-3" />
                                {matchedRcp.receiptNo}
                              </button>
                            ) : (
                              <span className="text-[11px] text-[#475569]">Pending ED verification</span>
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
        )}
      </div>
    );
  }

  // ─── Customer Directory List ──────────────────────────────────────────────
  return (
    <div className="space-y-5">
      {/* Portfolio KPI Strip */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#E2E8F0] dark:divide-[#1E3A5F]">
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Total Customers</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
            {portfolioStats.totalCustomers}
          </div>
          <div className="text-[11px] text-[#475569]">{portfolioStats.activeCount} active accounts</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Total Receivables</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-[#FCA5A5]">
            {formatCurrency(portfolioStats.totalReceivables, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">Confirmed customer balances</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Credit Limit Alerts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#B8860B] dark:text-[#F9E2AF]">
            {portfolioStats.creditAlertCount}
          </div>
          <div className="text-[11px] text-[#475569]">Accounts exceeding credit cap</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Verified Orders</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA]">
            {salesOrders.length}
          </div>
          <div className="text-[11px] text-[#475569]">Permanent sales history</div>
        </div>
      </div>

      {/* Filter & Register Bar */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-52 max-w-sm">
            <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer code, name, phone..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Categories</option>
            {CUSTOMER_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | Customer['status'])}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] rounded-md whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
            Register Customer
          </button>
        )}
      </div>

      {/* Customer Directory Table */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-slate-400">
                <th className="px-4 py-2.5 font-semibold">Customer ID &amp; Name</th>
                <th className="px-4 py-2.5 font-semibold">Category &amp; Contact</th>
                <th className="px-4 py-2.5 font-semibold text-right">Total Purchases</th>
                <th className="px-4 py-2.5 font-semibold text-right">Confirmed Paid</th>
                <th className="px-4 py-2.5 font-semibold text-right">Outstanding Bal</th>
                <th className="px-4 py-2.5 font-semibold text-right">Credit Limit</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-[#475569]">
                    No customer profiles match your filter. Click &ldquo;Register Customer&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((c) => {
                  const overCap = c.creditLimit > 0 && c.outstandingBalance > c.creditLimit;
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40 cursor-pointer"
                      onClick={() => setSelectedCustomerId(c.id)}
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#0F172A] dark:text-white">{c.name}</div>
                        <div className="font-mono text-[11px] text-[#0A4DA2] dark:text-[#60A5FA]">
                          {c.customerCode} · {c.orderCount} order(s)
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <div className="font-medium text-[#0F172A] dark:text-slate-200">{c.category || 'Distributor'}</div>
                        <div className="text-[#475569] dark:text-slate-400">
                          {c.phone || c.email || 'Contact restricted / not set'}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCurrency(c.totalPurchases, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA] whitespace-nowrap">
                        {formatCurrency(c.totalPaid, currency)}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                          overCap
                            ? 'text-[#DC2626] dark:text-[#FCA5A5]'
                            : c.outstandingBalance > 0
                              ? 'text-[#B8860B] dark:text-[#F9E2AF]'
                              : 'text-[#0A4DA2] dark:text-[#60A5FA]'
                        }`}
                      >
                        {formatCurrency(c.outstandingBalance, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs text-[#475569] whitespace-nowrap">
                        {formatCurrency(c.creditLimit, currency)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusText value={c.status} />
                      </td>
                      <td
                        className="px-4 py-2.5 text-right whitespace-nowrap space-x-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCustomerId(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0A4DA2] dark:text-[#60A5FA] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded hover:bg-[#F0F7FF] dark:hover:bg-[#13294B]"
                        >
                          <Eye className="w-3 h-3" />
                          Dashboard
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#475569] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded hover:bg-[#F8FAFC]"
                            title="Edit customer profile"
                          >
                            <Edit3 className="w-3 h-3" />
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

      {/* Register / Edit Customer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            className="w-full max-w-xl bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setFormErr('');
              setSaving(true);
              try {
                await onSaveCustomer(form, editingCustomer?.id);
                setModalOpen(false);
              } catch (err) {
                setFormErr(err instanceof Error ? err.message : 'Failed to save customer.');
              } finally {
                setSaving(false);
              }
            }}
          >
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm text-[#0F172A] dark:text-white">
                <UserCheck className="w-4 h-4 text-[#0A4DA2]" />
                <span>{editingCustomer ? `Edit ${editingCustomer.name}` : 'Register Customer Profile'}</span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#475569] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[75vh] overflow-y-auto text-sm">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Customer / Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Kano Sanitary Distributors Ltd."
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Customer ID (auto-generated if blank)
                </label>
                <input
                  type="text"
                  value={form.customerCode}
                  onChange={(e) => setForm({ ...form, customerCode: e.target.value })}
                  placeholder="Auto (CUST-YYMMDD-XXXX)"
                  className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                >
                  {CUSTOMER_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+234..."
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="accounts@customer.com"
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Business / Residential Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Street, industrial layout, city, state"
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Credit Limit ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.creditLimit}
                  onChange={(e) => setForm({ ...form, creditLimit: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Opening Balance ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  disabled={Boolean(editingCustomer)}
                  value={form.openingBalance}
                  onChange={(e) => setForm({ ...form, openingBalance: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] disabled:opacity-60 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Date Registered
                </label>
                <input
                  type="date"
                  disabled={Boolean(editingCustomer)}
                  value={form.dateRegistered}
                  onChange={(e) => setForm({ ...form, dateRegistered: e.target.value })}
                  className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] disabled:opacity-60 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Account Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as Customer['status'] })}
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1">
                  Customer Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>

              {formErr && (
                <div className="sm:col-span-2 text-xs text-[#DC2626] dark:text-[#FCA5A5]">
                  {formErr}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#1E3A5F] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-[#475569] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] disabled:opacity-50 rounded-md"
              >
                {saving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Register Customer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
