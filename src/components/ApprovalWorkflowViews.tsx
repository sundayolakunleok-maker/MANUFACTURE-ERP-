import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  Eye,
  FileCheck2,
  PackageCheck,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { formatCurrency, todayIso } from '../lib/constraints';
import { exportRowsToExcel } from '../services/excelService';
import type {
  ApprovalAuditLog,
  ApprovalRequestType,
  Customer,
  CustomerPayment,
  Expense,
  GoodsReleaseRequest,
  ItemMaster,
  ItemStockSummary,
  OutgoingPaymentRequest,
  PaymentMethodType,
  PurchaseRequestRecord,
  ReceiptRecord,
  RefundRequest,
  SalesOrder,
  Supplier,
  UserRole,
} from '../types/erp';
import { StatusText } from './StatusText';

type ReviewDecision = 'APPROVE' | 'REJECT' | 'RETURN';

// Shared Decision Modal for Executive Director
function ReviewDecisionModal({
  open,
  title,
  subtitle,
  details,
  defaultDecision,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  subtitle: string;
  details: Array<[string, string]>;
  defaultDecision: ReviewDecision;
  onClose: () => void;
  onConfirm: (decision: ReviewDecision, comment: string) => Promise<void>;
}) {
  const [decision, setDecision] = useState<ReviewDecision>(defaultDecision);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setDecision(defaultDecision);
    setComment('');
    setErr('');
  }, [defaultDecision, open, title]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        className="w-full max-w-lg bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          if ((decision === 'REJECT' || decision === 'RETURN') && !comment.trim()) {
            setErr('Enter a reason or comment before rejecting or returning a request.');
            return;
          }
          setErr('');
          setSubmitting(true);
          try {
            await onConfirm(decision, comment.trim());
            onClose();
          } catch (error) {
            setErr(error instanceof Error ? error.message : 'Review failed.');
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-sm text-[#0F172A] dark:text-white">{title}</h3>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">{subtitle}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[#475569]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg p-3 space-y-1.5">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <span className="text-[#475569] dark:text-slate-400">{label}</span>
                <span className="font-medium text-right text-[#0F172A] dark:text-slate-100">{value}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setDecision('APPROVE')}
              className={`py-2 px-2 rounded-md font-semibold border ${
                decision === 'APPROVE'
                  ? 'bg-[#0A4DA2] text-white border-[#0A4DA2]'
                  : 'bg-white dark:bg-[#07152B] text-[#0A4DA2] border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => setDecision('RETURN')}
              className={`py-2 px-2 rounded-md font-semibold border ${
                decision === 'RETURN'
                  ? 'bg-[#B8860B] text-white border-[#B8860B]'
                  : 'bg-white dark:bg-[#07152B] text-[#B8860B] border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              Return to Staff
            </button>
            <button
              type="button"
              onClick={() => setDecision('REJECT')}
              className={`py-2 px-2 rounded-md font-semibold border ${
                decision === 'REJECT'
                  ? 'bg-[#DC2626] text-white border-[#DC2626]'
                  : 'bg-white dark:bg-[#07152B] text-[#DC2626] border-[#E2E8F0] dark:border-[#1E3A5F]'
              }`}
            >
              Reject
            </button>
          </div>

          <div>
            <label className="block font-medium text-[#475569] dark:text-slate-300 mb-1">
              Executive Director Comment {decision !== 'APPROVE' ? '*' : '(Optional)'}
            </label>
            <textarea
              rows={3}
              required={decision !== 'APPROVE'}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                decision === 'APPROVE'
                  ? 'Optional approval note...'
                  : 'Required: explain reason for rejection or required correction...'
              }
              className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            />
          </div>

          {err && <div className="text-[#DC2626] font-medium">{err}</div>}
        </div>

        <div className="px-5 py-3 border-t border-[#E2E8F0] dark:border-[#1E3A5F] flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs border rounded-md">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`px-4 py-1.5 text-xs font-semibold text-white rounded-md ${
              decision === 'APPROVE'
                ? 'bg-[#0A4DA2] hover:bg-[#063A7A]'
                : decision === 'RETURN'
                  ? 'bg-[#B8860B]'
                  : 'bg-[#DC2626]'
            }`}
          >
            {submitting
              ? 'Recording...'
              : decision === 'APPROVE'
                ? 'Confirm Approval'
                : decision === 'RETURN'
                  ? 'Return for Correction'
                  : 'Confirm Rejection'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── 1. Customer Payments View ───────────────────────────────────────────────

export function CustomerPaymentsView({
  customers,
  salesOrders,
  customerPayments,
  receipts,
  currency,
  userRole,
  preselectedTarget,
  onClearPreselectedTarget,
  onSubmitPayment,
  onReviewPayment,
  onResubmitPayment,
  onOpenReceipt,
}: {
  customers: Customer[];
  salesOrders: SalesOrder[];
  customerPayments: CustomerPayment[];
  receipts: ReceiptRecord[];
  currency: string;
  userRole: UserRole;
  preselectedTarget?: { customerId: string; saleId?: string } | null;
  onClearPreselectedTarget?: () => void;
  onSubmitPayment: (input: {
    customerId: string;
    saleId?: string;
    amount: number;
    paymentMethod: PaymentMethodType;
    paymentDate: string;
    bankReference?: string;
    evidenceNote?: string;
    notes?: string;
    idempotencyKey: string;
  }) => Promise<void>;
  onReviewPayment: (payment: CustomerPayment, decision: ReviewDecision, comment: string) => Promise<void>;
  onResubmitPayment: (
    payment: CustomerPayment,
    updates: {
      paymentMethod: PaymentMethodType;
      paymentDate: string;
      bankReference: string;
      evidenceNote: string;
      notes: string;
    }
  ) => Promise<void>;
  onOpenReceipt: (receipt: ReceiptRecord) => void;
}) {
  const isSuperadmin = userRole === 'Superadmin';
  const canCreate = ['Superadmin', 'Admin', 'FinanceOfficer', 'SalesOfficer'].includes(userRole);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // New Payment Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [customerId, setCustomerId] = useState(customers[0]?.id || '');
  const [saleId, setSaleId] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('Bank Transfer');
  const [paymentDate, setPaymentDate] = useState(todayIso());
  const [bankReference, setBankReference] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [notes, setNotes] = useState('');
  const [idemKey, setIdemKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  // Review / Resubmit Modals
  const [reviewTarget, setReviewTarget] = useState<{
    payment: CustomerPayment;
    decision: ReviewDecision;
  } | null>(null);
  const [resubmitTarget, setResubmitTarget] = useState<CustomerPayment | null>(null);

  const openModal = (custId?: string, sId?: string) => {
    const cid = custId || customers[0]?.id || '';
    setCustomerId(cid);
    setSaleId(sId || '');
    const matchedSale = sId ? salesOrders.find((s) => s.id === sId) : undefined;
    const matchedCust = customers.find((c) => c.id === cid);
    setAmount(matchedSale ? matchedSale.outstandingAmount : matchedCust?.outstandingBalance || 0);
    setPaymentMethod('Bank Transfer');
    setPaymentDate(todayIso());
    setBankReference('');
    setEvidenceNote('');
    setNotes('');
    setIdemKey(`cpay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    setErr('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (preselectedTarget && canCreate) {
      openModal(preselectedTarget.customerId, preselectedTarget.saleId);
      onClearPreselectedTarget?.();
    }
  }, [preselectedTarget]);

  const customerOpenInvoices = useMemo(
    () =>
      salesOrders.filter(
        (s) =>
          s.customerId === customerId &&
          s.outstandingAmount > 0 &&
          s.paymentStatus !== 'Refunded' &&
          s.paymentStatus !== 'Reversed'
      ),
    [salesOrders, customerId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...customerPayments]
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
      .filter((p) => {
        if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
        if (q) {
          const hay = `${p.paymentRef} ${p.customerName} ${p.invoiceNo || ''} ${p.bankReference || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [customerPayments, statusFilter, search]);

  const stats = useMemo(() => {
    const pending = customerPayments.filter((p) => p.status === 'Pending Approval' || p.status === 'Returned for Correction');
    const approved = customerPayments.filter((p) => p.status === 'Approved');
    return {
      pendingCount: pending.length,
      pendingSum: pending.reduce((s, p) => s + p.amount, 0),
      approvedSum: approved.reduce((s, p) => s + p.amount, 0),
      rejectedCount: customerPayments.filter((p) => p.status === 'Rejected').length,
    };
  }, [customerPayments]);

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0] dark:divide-[#1E3A5F]">
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569]">Confirmed Customer Receipts</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA]">
            {formatCurrency(stats.approvedSum, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">Verified &amp; posted to balances</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569]">Pending ED Verification</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#B8860B] dark:text-[#F9E2AF]">
            {formatCurrency(stats.pendingSum, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">
            {stats.pendingCount} request(s) · excluded from customer debt reduction until approved
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569]">Rejected Submissions</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-[#FCA5A5]">
            {stats.rejectedCount}
          </div>
          <div className="text-[11px] text-[#475569]">Audit-preserved rejected entries</div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-52 max-w-sm">
            <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search payment ref, customer, bank ref..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Returned for Correction">Returned for Correction</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        {canCreate && (
          <button
            type="button"
            disabled={customers.length === 0}
            onClick={() => openModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] disabled:opacity-50 rounded-md"
          >
            <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
            Submit Customer Payment
          </button>
        )}
      </div>

      {/* Payments Table */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569]">
                <th className="px-4 py-2.5 font-semibold">Payment Ref</th>
                <th className="px-4 py-2.5 font-semibold">Customer</th>
                <th className="px-4 py-2.5 font-semibold">Method &amp; Evidence</th>
                <th className="px-4 py-2.5 font-semibold">Invoice</th>
                <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                <th className="px-4 py-2.5 font-semibold">Status &amp; Review</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-[#475569]">
                    No customer payment submissions match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const rcp = p.receiptId ? receipts.find((r) => r.id === p.receiptId) : undefined;
                  const canReview =
                    isSuperadmin &&
                    ['Pending Approval', 'Submitted', 'Returned for Correction'].includes(p.status);
                  return (
                    <tr key={p.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-[#0A4DA2] dark:text-[#60A5FA]">
                          {p.paymentRef}
                        </div>
                        <div className="font-mono text-[11px] text-[#475569]">{p.paymentDate}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[#0F172A] dark:text-white">{p.customerName}</div>
                        <div className="text-[11px] text-[#475569]">By {p.submittedByName}</div>
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <div className="font-medium">{p.paymentMethod}</div>
                        {p.bankReference && (
                          <div className="font-mono text-[11px] text-[#475569]">Ref: {p.bankReference}</div>
                        )}
                        {p.evidenceNote && (
                          <div className="text-[11px] text-[#475569] max-w-52 truncate">{p.evidenceNote}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.invoiceNo || 'Account Balance'}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                        {formatCurrency(p.amount, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <StatusText value={p.status} />
                        {p.reviewComment && (
                          <div className="text-[11px] text-[#475569] max-w-48 truncate">{p.reviewComment}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                        {rcp && (
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(rcp)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs border rounded hover:bg-[#F0F7FF]"
                          >
                            <Receipt className="w-3 h-3 text-[#0A4DA2]" />
                            {rcp.receiptNo}
                          </button>
                        )}
                        {canCreate && p.status === 'Returned for Correction' && (
                          <button
                            type="button"
                            onClick={() => setResubmitTarget(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#B8860B] border border-[#D4AF37]/50 rounded hover:bg-[#FFFDF5]"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Resubmit
                          </button>
                        )}
                        {canReview && (
                          <>
                            <button
                              type="button"
                              onClick={() => setReviewTarget({ payment: p, decision: 'APPROVE' })}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] rounded"
                            >
                              Verify &amp; Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewTarget({ payment: p, decision: 'REJECT' })}
                              className="px-2 py-1 text-xs text-[#DC2626] border border-[#FCA5A5] rounded hover:bg-[#FEF2F2]"
                            >
                              Reject
                            </button>
                          </>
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

      {/* Submit Payment Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            className="w-full max-w-lg bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4 text-sm"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setErr('');
              setSaving(true);
              try {
                await onSubmitPayment({
                  customerId,
                  saleId: saleId || undefined,
                  amount,
                  paymentMethod,
                  paymentDate,
                  bankReference,
                  evidenceNote,
                  notes,
                  idempotencyKey: idemKey,
                });
                setModalOpen(false);
              } catch (error) {
                setErr(error instanceof Error ? error.message : 'Failed to submit payment.');
              } finally {
                setSaving(false);
              }
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-[#0F172A] dark:text-white">
                <CreditCard className="w-4 h-4 text-[#0A4DA2]" />
                <span>Submit Customer Payment for Verification</span>
              </div>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4 text-[#475569]" />
              </button>
            </div>

            <div className="p-2.5 rounded bg-blue-50 dark:bg-[#07152B] border border-blue-200 dark:border-[#1E3A5F] text-xs text-[#063A7A] dark:text-blue-200">
              Payment requests remain <strong>Pending Approval</strong> until verified by the Executive Director. Debt balance and official payment receipt update only upon approval.
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">Customer *</label>
              <select
                required
                value={customerId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setCustomerId(cid);
                  setSaleId('');
                  const c = customers.find((x) => x.id === cid);
                  setAmount(c?.outstandingBalance || 0);
                }}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.customerCode}) · Debt: {formatCurrency(c.outstandingBalance, currency)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                Apply Against Invoice (Optional)
              </label>
              <select
                value={saleId}
                onChange={(e) => {
                  const sId = e.target.value;
                  setSaleId(sId);
                  if (sId) {
                    const inv = customerOpenInvoices.find((x) => x.id === sId);
                    if (inv) setAmount(inv.outstandingAmount);
                  }
                }}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
              >
                <option value="">General Account Debt Payment</option>
                {customerOpenInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNo} · {inv.saleDate} · Due: {formatCurrency(inv.outstandingAmount, currency)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Amount Received ({currency}) *
                </label>
                <input
                  type="number"
                  required
                  min={0.01}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodType)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="POS">POS</option>
                  <option value="Mobile Payment">Mobile Payment</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Payment Date</label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Bank / POS Reference</label>
                <input
                  type="text"
                  value={bankReference}
                  onChange={(e) => setBankReference(e.target.value)}
                  placeholder="NIP / Teller / Auth ref"
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">Verification Evidence / Bank Details</label>
              <input
                type="text"
                value={evidenceNote}
                onChange={(e) => setEvidenceNote(e.target.value)}
                placeholder="Account credited, bank alert sender name, cash voucher ID..."
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
              />
            </div>

            {err && <div className="text-xs text-[#DC2626]">{err}</div>}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 text-xs border rounded-md">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] rounded-md"
              >
                {saving ? 'Submitting...' : 'Submit for ED Verification'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Resubmit Returned Payment Modal */}
      {resubmitTarget && (
        <ResubmitPaymentModal
          payment={resubmitTarget}
          currency={currency}
          onClose={() => setResubmitTarget(null)}
          onResubmit={onResubmitPayment}
        />
      )}

      <ReviewDecisionModal
        open={Boolean(reviewTarget)}
        title={`Review Customer Payment · ${reviewTarget?.payment.paymentRef || ''}`}
        subtitle={reviewTarget?.payment.customerName || ''}
        details={
          reviewTarget
            ? [
                ['Amount', formatCurrency(reviewTarget.payment.amount, currency)],
                ['Method', reviewTarget.payment.paymentMethod],
                ['Bank Ref', reviewTarget.payment.bankReference || 'None'],
                ['Invoice', reviewTarget.payment.invoiceNo || 'Account Balance'],
                ['Submitted By', reviewTarget.payment.submittedByName],
                ['Evidence', reviewTarget.payment.evidenceNote || '—'],
              ]
            : []
        }
        defaultDecision={reviewTarget?.decision || 'APPROVE'}
        onClose={() => setReviewTarget(null)}
        onConfirm={async (dec, comment) => {
          if (reviewTarget) await onReviewPayment(reviewTarget.payment, dec, comment);
        }}
      />
    </div>
  );
}

function ResubmitPaymentModal({
  payment,
  currency,
  onClose,
  onResubmit,
}: {
  payment: CustomerPayment;
  currency: string;
  onClose: () => void;
  onResubmit: (
    p: CustomerPayment,
    updates: {
      paymentMethod: PaymentMethodType;
      paymentDate: string;
      bankReference: string;
      evidenceNote: string;
      notes: string;
    }
  ) => Promise<void>;
}) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>(payment.paymentMethod);
  const [paymentDate, setPaymentDate] = useState(payment.paymentDate);
  const [bankReference, setBankReference] = useState(payment.bankReference || '');
  const [evidenceNote, setEvidenceNote] = useState(payment.evidenceNote || '');
  const [notes, setNotes] = useState(payment.notes || '');
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={onClose}>
      <form
        className="w-full max-w-md bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-3 text-xs"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onResubmit(payment, { paymentMethod, paymentDate, bankReference, evidenceNote, notes });
            onClose();
          } finally {
            setSaving(false);
          }
        }}
      >
        <h3 className="font-semibold text-sm text-[#0F172A] dark:text-white">
          Correct &amp; Resubmit · {payment.paymentRef} ({formatCurrency(payment.amount, currency)})
        </h3>
        {payment.reviewComment && (
          <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-[#92400E]">
            ED Note: {payment.reviewComment}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-medium mb-1">Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodType)}
              className="w-full px-2 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border rounded"
            >
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash">Cash</option>
              <option value="POS">POS</option>
              <option value="Mobile Payment">Mobile Payment</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Date</label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full px-2 py-1.5 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded"
            />
          </div>
        </div>
        <div>
          <label className="block font-medium mb-1">Bank / Teller Reference</label>
          <input
            type="text"
            value={bankReference}
            onChange={(e) => setBankReference(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border rounded"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Corrected Evidence Note</label>
          <input
            type="text"
            required
            value={evidenceNote}
            onChange={(e) => setEvidenceNote(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border rounded"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 border rounded">Cancel</button>
          <button type="submit" disabled={saving} className="px-4 py-1.5 font-semibold text-white bg-[#0A4DA2] rounded">
            {saving ? 'Resubmitting...' : 'Resubmit to ED'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── 2. Goods Release Workflow View ──────────────────────────────────────────

export function GoodsReleaseView({
  goodsReleases,
  salesOrders,
  customers,
  stockSummaries,
  currency,
  userRole,
  onSubmitRelease,
  onReviewRelease,
  onDispatchRelease,
}: {
  goodsReleases: GoodsReleaseRequest[];
  salesOrders: SalesOrder[];
  customers: Customer[];
  stockSummaries: ItemStockSummary[];
  currency: string;
  userRole: UserRole;
  onSubmitRelease: (
    sale: SalesOrder,
    customer: Customer,
    requestedReleaseDate: string,
    reason: string
  ) => Promise<void>;
  onReviewRelease: (release: GoodsReleaseRequest, decision: ReviewDecision, comment: string) => Promise<void>;
  onDispatchRelease: (release: GoodsReleaseRequest, dispatchNotes: string) => Promise<void>;
}) {
  const isSuperadmin = userRole === 'Superadmin';
  const canSubmit = ['Superadmin', 'Admin', 'SalesOfficer', 'FinanceOfficer'].includes(userRole);
  const canDispatch = ['Superadmin', 'WarehouseOfficer'].includes(userRole);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [newSaleId, setNewSaleId] = useState('');
  const [reqDate, setReqDate] = useState(todayIso());
  const [reqReason, setReqReason] = useState('');
  const [newModal, setNewModal] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<{
    release: GoodsReleaseRequest;
    decision: ReviewDecision;
  } | null>(null);

  const [dispatchTarget, setDispatchTarget] = useState<GoodsReleaseRequest | null>(null);
  const [dispatchNotes, setDispatchNotes] = useState('');
  const [dispatching, setDispatching] = useState(false);
  const [dispatchErr, setDispatchErr] = useState('');

  const stockMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of stockSummaries) m.set(s.item.id, s.onHand);
    return m;
  }, [stockSummaries]);

  const eligibleSales = useMemo(
    () =>
      salesOrders.filter(
        (s) =>
          (s.releaseStatus === 'Not Requested' || s.releaseStatus === 'Rejected') &&
          s.paymentStatus !== 'Refunded' &&
          s.paymentStatus !== 'Reversed'
      ),
    [salesOrders]
  );

  const filtered = useMemo(
    () =>
      [...goodsReleases]
        .sort((a, b) => b.requestedReleaseDate.localeCompare(a.requestedReleaseDate))
        .filter((r) => statusFilter === 'ALL' || r.status === statusFilter),
    [goodsReleases, statusFilter]
  );

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Release Requests ({goodsReleases.length})</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Approved">Approved (Ready for Warehouse Dispatch)</option>
            <option value="Completed">Completed / Dispatched</option>
            <option value="Returned for Correction">Returned for Correction</option>
            <option value="Rejected">Rejected</option>
          </select>
          <span className="text-xs text-[#475569]">
            Warehouse can ONLY dispatch ED-approved releases; stock is deducted once on dispatch.
          </span>
        </div>

        {canSubmit && (
          <button
            type="button"
            disabled={eligibleSales.length === 0}
            onClick={() => {
              setNewSaleId(eligibleSales[0]?.id || '');
              setReqDate(todayIso());
              setReqReason('');
              setNewModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] disabled:opacity-50 rounded-md"
          >
            <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
            Submit Goods Release
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569]">
                <th className="px-4 py-2.5 font-semibold">Release / Invoice</th>
                <th className="px-4 py-2.5 font-semibold">Customer &amp; Debt Exposure</th>
                <th className="px-4 py-2.5 font-semibold">Items &amp; Stock</th>
                <th className="px-4 py-2.5 font-semibold text-right">Order Value</th>
                <th className="px-4 py-2.5 font-semibold">Workflow Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-[#475569]">
                    No Goods Release requests match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((rel) => {
                  const canEdReview =
                    isSuperadmin &&
                    ['Pending Approval', 'Submitted', 'Returned for Correction'].includes(rel.status);
                  const readyForDispatch = canDispatch && rel.status === 'Approved' && !rel.stockDeducted;
                  return (
                    <tr key={rel.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-[#0A4DA2] dark:text-[#60A5FA]">
                          {rel.releaseNo}
                        </div>
                        <div className="font-mono text-[11px] text-[#475569]">
                          {rel.invoiceNo} · {rel.requestedReleaseDate}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <div className="font-semibold text-[#0F172A] dark:text-white">{rel.customerName}</div>
                        <div className="text-[#475569]">
                          Balance: {formatCurrency(rel.outstandingBalance, currency)} · By {rel.submittedByName}
                        </div>
                        {rel.creditExceptionRequested && (
                          <div className="inline-flex items-center gap-1 text-[10px] font-bold text-[#DC2626]">
                            <AlertTriangle className="w-3 h-3" /> Credit Limit Exception
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {rel.items.map((l) => (
                          <div key={l.itemId}>
                            {l.itemName}: <strong>{l.quantity}</strong> {l.unit} (On hand: {stockMap.get(l.itemId) ?? 0})
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                        {formatCurrency(rel.totalOrderValue, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <StatusText value={rel.status} />
                        {rel.stockDeducted && (
                          <div className="text-[10px] text-[#0A4DA2] font-medium">
                            Stock deducted · {rel.dispatchedByName}
                          </div>
                        )}
                        {rel.reviewComment && (
                          <div className="text-[11px] text-[#475569] max-w-44 truncate">{rel.reviewComment}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                        {canEdReview && (
                          <>
                            <button
                              type="button"
                              onClick={() => setReviewTarget({ release: rel, decision: 'APPROVE' })}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0A4DA2] rounded"
                            >
                              Approve Release
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewTarget({ release: rel, decision: 'REJECT' })}
                              className="px-2 py-1 text-xs text-[#DC2626] border border-[#FCA5A5] rounded"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {readyForDispatch && (
                          <button
                            type="button"
                            onClick={() => {
                              setDispatchTarget(rel);
                              setDispatchNotes(`Waybill / Gate pass issued for ${rel.invoiceNo}`);
                              setDispatchErr('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#063A7A] hover:bg-[#0A4DA2] rounded"
                          >
                            <Truck className="w-3.5 h-3.5 text-[#F9E2AF]" />
                            Dispatch &amp; Deduct Stock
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

      {/* Submit Goods Release Modal */}
      {newModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setNewModal(false)}>
          <form
            className="w-full max-w-md bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const s = salesOrders.find((x) => x.id === newSaleId);
              const c = s ? customers.find((x) => x.id === s.customerId) : undefined;
              if (!s || !c) return;
              await onSubmitRelease(s, c, reqDate, reqReason);
              setNewModal(false);
            }}
          >
            <h3 className="font-semibold text-sm text-[#0F172A] dark:text-white">
              Submit Goods Release Authorization
            </h3>
            <div>
              <label className="block font-medium mb-1">Select Sales Order *</label>
              <select
                required
                value={newSaleId}
                onChange={(e) => setNewSaleId(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
              >
                {eligibleSales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.invoiceNo} · {s.customerName} ({formatCurrency(s.grandTotal, currency)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Requested Release Date</label>
              <input
                type="date"
                required
                value={reqDate}
                onChange={(e) => setReqDate(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Reason / Delivery Reference *</label>
              <textarea
                rows={3}
                required
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewModal(false)} className="px-3 py-1.5 border rounded-md">Cancel</button>
              <button type="submit" className="px-4 py-1.5 font-semibold text-white bg-[#0A4DA2] rounded-md">Submit Request</button>
            </div>
          </form>
        </div>
      )}

      {/* Dispatch Modal */}
      {dispatchTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setDispatchTarget(null)}>
          <form
            className="w-full max-w-md bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setDispatchErr('');
              setDispatching(true);
              try {
                await onDispatchRelease(dispatchTarget, dispatchNotes);
                setDispatchTarget(null);
              } catch (err) {
                setDispatchErr(err instanceof Error ? err.message : 'Failed to dispatch release.');
              } finally {
                setDispatching(false);
              }
            }}
          >
            <h3 className="font-semibold text-sm text-[#0F172A] dark:text-white">
              Confirm Warehouse Dispatch · {dispatchTarget.releaseNo}
            </h3>
            <p className="text-[#475569]">
              This will permanently record OUT movements in the Inventory Ledger for {dispatchTarget.invoiceNo} and lock this release against duplicate deduction.
            </p>
            <div>
              <label className="block font-medium mb-1">Waybill / Gate Pass / Dispatch Notes *</label>
              <textarea
                rows={2}
                required
                value={dispatchNotes}
                onChange={(e) => setDispatchNotes(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
              />
            </div>
            {dispatchErr && <div className="text-[#DC2626] font-medium">{dispatchErr}</div>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDispatchTarget(null)} className="px-3 py-1.5 border rounded-md">Cancel</button>
              <button type="submit" disabled={dispatching} className="px-4 py-1.5 font-semibold text-white bg-[#0A4DA2] rounded-md">
                {dispatching ? 'Dispatching...' : 'Dispatch & Deduct Inventory'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ReviewDecisionModal
        open={Boolean(reviewTarget)}
        title={`Review Goods Release · ${reviewTarget?.release.releaseNo || ''}`}
        subtitle={`${reviewTarget?.release.customerName || ''} (${reviewTarget?.release.invoiceNo || ''})`}
        details={
          reviewTarget
            ? [
                ['Order Value', formatCurrency(reviewTarget.release.totalOrderValue, currency)],
                ['Paid on Order', formatCurrency(reviewTarget.release.amountPaid, currency)],
                ['Customer Balance', formatCurrency(reviewTarget.release.outstandingBalance, currency)],
                ['Credit Exception', reviewTarget.release.creditExceptionRequested ? 'YES — Requires ED Override' : 'Within Limit'],
                ['Reason', reviewTarget.release.reason],
              ]
            : []
        }
        defaultDecision={reviewTarget?.decision || 'APPROVE'}
        onClose={() => setReviewTarget(null)}
        onConfirm={async (dec, comment) => {
          if (reviewTarget) await onReviewRelease(reviewTarget.release, dec, comment);
        }}
      />
    </div>
  );
}

// ─── 3. Outgoing Payment Approvals View ──────────────────────────────────────

export function OutgoingPaymentsView({
  outgoingPayments,
  currency,
  userRole,
  onSubmitOutgoing,
  onReviewOutgoing,
  onExecuteOutgoing,
}: {
  outgoingPayments: OutgoingPaymentRequest[];
  currency: string;
  userRole: UserRole;
  onSubmitOutgoing: (input: {
    beneficiaryName: string;
    beneficiaryAccount?: string;
    paymentCategory: OutgoingPaymentRequest['paymentCategory'];
    paymentPurpose: string;
    relatedRefType: OutgoingPaymentRequest['relatedRefType'];
    relatedRefNo?: string;
    amount: number;
    paymentMethod: OutgoingPaymentRequest['paymentMethod'];
    requestedDate: string;
    supportingRef?: string;
    department?: string;
    idempotencyKey: string;
  }) => Promise<void>;
  onReviewOutgoing: (req: OutgoingPaymentRequest, decision: ReviewDecision, comment: string) => Promise<void>;
  onExecuteOutgoing: (
    req: OutgoingPaymentRequest,
    input: {
      paymentMethod: OutgoingPaymentRequest['paymentMethod'];
      executedRef: string;
      executedDate: string;
      executionNotes?: string;
    }
  ) => Promise<void>;
}) {
  const isSuperadmin = userRole === 'Superadmin';
  const canCreate = ['Superadmin', 'Admin', 'FinanceOfficer'].includes(userRole);
  const canExecute = ['Superadmin', 'Admin', 'FinanceOfficer'].includes(userRole);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [beneficiaryAccount, setBeneficiaryAccount] = useState('');
  const [paymentCategory, setPaymentCategory] = useState<OutgoingPaymentRequest['paymentCategory']>('Supplier');
  const [paymentPurpose, setPaymentPurpose] = useState('');
  const [relatedRefType, setRelatedRefType] = useState<OutgoingPaymentRequest['relatedRefType']>('PURCHASE');
  const [relatedRefNo, setRelatedRefNo] = useState('');
  const [amount, setAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<OutgoingPaymentRequest['paymentMethod']>('Bank Transfer');
  const [requestedDate, setRequestedDate] = useState(todayIso());
  const [supportingRef, setSupportingRef] = useState('');
  const [department, setDepartment] = useState('Finance');
  const [idemKey, setIdemKey] = useState('');
  const [saving, setSaving] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<{
    req: OutgoingPaymentRequest;
    decision: ReviewDecision;
  } | null>(null);

  const [execTarget, setExecTarget] = useState<OutgoingPaymentRequest | null>(null);
  const [execRef, setExecRef] = useState('');
  const [execDate, setExecDate] = useState(todayIso());
  const [execNotes, setExecNotes] = useState('');
  const [execSaving, setExecSaving] = useState(false);

  const filtered = useMemo(
    () =>
      [...outgoingPayments]
        .sort((a, b) => b.requestedDate.localeCompare(a.requestedDate))
        .filter((o) => statusFilter === 'ALL' || o.status === statusFilter),
    [outgoingPayments, statusFilter]
  );

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Outgoing Payment Requests ({outgoingPayments.length})</option>
            <option value="Pending Approval">Pending ED Approval</option>
            <option value="Approved">Approved (Awaiting Finance Disbursement)</option>
            <option value="Completed">Completed / Reconciled</option>
            <option value="Rejected">Rejected</option>
          </select>
          <span className="text-xs text-[#475569]">
            Payment Execution &amp; Bank Reconciliation unlocks strictly after Executive Director approval.
          </span>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setBeneficiaryName('');
              setBeneficiaryAccount('');
              setPaymentPurpose('');
              setRelatedRefNo('');
              setAmount(0);
              setSupportingRef('');
              setIdemKey(`opay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] rounded-md"
          >
            <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
            New Payment Request
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569]">
                <th className="px-4 py-2.5 font-semibold">Request No</th>
                <th className="px-4 py-2.5 font-semibold">Beneficiary &amp; Category</th>
                <th className="px-4 py-2.5 font-semibold">Purpose &amp; Supporting Ref</th>
                <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                <th className="px-4 py-2.5 font-semibold">Approval / Reconciliation</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-[#475569]">
                    No outgoing payment requests recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((o) => {
                  const canEd =
                    isSuperadmin &&
                    ['Pending Approval', 'Submitted', 'Returned for Correction'].includes(o.status);
                  const canPay = canExecute && (o.status === 'Approved' || o.status === 'Processing');
                  return (
                    <tr key={o.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-[#0A4DA2] dark:text-[#60A5FA]">
                          {o.requestNo}
                        </div>
                        <div className="font-mono text-[11px] text-[#475569]">{o.requestedDate}</div>
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <div className="font-semibold text-[#0F172A] dark:text-white">{o.beneficiaryName}</div>
                        <div className="text-[#475569]">
                          {o.paymentCategory} · {o.paymentMethod} {o.beneficiaryAccount ? `· ${o.beneficiaryAccount}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs max-w-xs">
                        <div>{o.paymentPurpose}</div>
                        <div className="text-[11px] text-[#475569]">
                          Submitted by {o.submittedByName}
                          {o.supportingRef ? ` · Ref: ${o.supportingRef}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                        {formatCurrency(o.amount, currency)}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <StatusText value={o.status} />
                        {o.executedRef && (
                          <div className="font-mono text-[10px] text-[#0A4DA2]">
                            Paid Ref: {o.executedRef} ({o.executedDate})
                          </div>
                        )}
                        {o.reviewComment && (
                          <div className="text-[11px] text-[#475569] max-w-44 truncate">{o.reviewComment}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                        {canEd && (
                          <>
                            <button
                              type="button"
                              onClick={() => setReviewTarget({ req: o, decision: 'APPROVE' })}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0A4DA2] rounded"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewTarget({ req: o, decision: 'REJECT' })}
                              className="px-2 py-1 text-xs text-[#DC2626] border border-[#FCA5A5] rounded"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {canPay && (
                          <button
                            type="button"
                            onClick={() => {
                              setExecTarget(o);
                              setExecRef('');
                              setExecDate(todayIso());
                              setExecNotes('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#063A7A] rounded"
                          >
                            <Banknote className="w-3.5 h-3.5 text-[#F9E2AF]" />
                            Execute &amp; Reconcile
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

      {/* Create Outgoing Payment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
          <form
            className="w-full max-w-lg bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onSubmitOutgoing({
                  beneficiaryName,
                  beneficiaryAccount,
                  paymentCategory,
                  paymentPurpose,
                  relatedRefType,
                  relatedRefNo,
                  amount,
                  paymentMethod,
                  requestedDate,
                  supportingRef,
                  department,
                  idempotencyKey: idemKey,
                });
                setModalOpen(false);
              } finally {
                setSaving(false);
              }
            }}
          >
            <h3 className="font-semibold text-sm text-[#0F172A] dark:text-white">
              Submit Outgoing Payment for ED Approval
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block font-medium mb-1">Beneficiary / Payee Name *</label>
                <input
                  type="text"
                  required
                  value={beneficiaryName}
                  onChange={(e) => setBeneficiaryName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Category</label>
                <select
                  value={paymentCategory}
                  onChange={(e) => setPaymentCategory(e.target.value as OutgoingPaymentRequest['paymentCategory'])}
                  className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                >
                  <option value="Supplier">Supplier</option>
                  <option value="Contractor">Contractor</option>
                  <option value="Staff">Staff</option>
                  <option value="Operational">Operational</option>
                  <option value="Refund">Refund</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Amount ({currency}) *</label>
                <input
                  type="number"
                  required
                  min={0.01}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Preferred Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as OutgoingPaymentRequest['paymentMethod'])}
                  className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                  <option value="POS">POS</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Bank Account / Details</label>
                <input
                  type="text"
                  value={beneficiaryAccount}
                  onChange={(e) => setBeneficiaryAccount(e.target.value)}
                  placeholder="Bank + Account No"
                  className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Related Source</label>
                <select
                  value={relatedRefType}
                  onChange={(e) => setRelatedRefType(e.target.value as OutgoingPaymentRequest['relatedRefType'])}
                  className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                >
                  <option value="PURCHASE">Purchase Order</option>
                  <option value="EXPENSE">Approved Expense</option>
                  <option value="REFUND">Customer Refund</option>
                  <option value="GENERAL">General Operational</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Source Ref No</label>
                <input
                  type="text"
                  value={relatedRefNo}
                  onChange={(e) => setRelatedRefNo(e.target.value)}
                  placeholder="PO- / EXP- ref"
                  className="w-full px-2.5 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Requested Date</label>
                <input
                  type="date"
                  required
                  value={requestedDate}
                  onChange={(e) => setRequestedDate(e.target.value)}
                  className="w-full px-2.5 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Department</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-medium mb-1">Payment Justification / Purpose *</label>
                <textarea
                  rows={2}
                  required
                  value={paymentPurpose}
                  onChange={(e) => setPaymentPurpose(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-medium mb-1">Supporting Invoice / Document Ref</label>
                <input
                  type="text"
                  value={supportingRef}
                  onChange={(e) => setSupportingRef(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 border rounded-md">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 font-semibold text-white bg-[#0A4DA2] rounded-md">
                {saving ? 'Submitting...' : 'Submit for ED Approval'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Finance Execution & Reference Reconciliation Modal */}
      {execTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setExecTarget(null)}>
          <form
            className="w-full max-w-md bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setExecSaving(true);
              try {
                await onExecuteOutgoing(execTarget, {
                  paymentMethod: execTarget.paymentMethod,
                  executedRef: execRef,
                  executedDate: execDate,
                  executionNotes: execNotes,
                });
                setExecTarget(null);
              } finally {
                setExecSaving(false);
              }
            }}
          >
            <h3 className="font-semibold text-sm text-[#0F172A] dark:text-white">
              Reconcile Approved Payment · {execTarget.requestNo}
            </h3>
            <p className="text-[#475569]">
              Beneficiary: <strong>{execTarget.beneficiaryName}</strong> · Approved Amount:{' '}
              <strong>{formatCurrency(execTarget.amount, currency)}</strong>
            </p>
            <div>
              <label className="block font-medium mb-1">Actual Bank Transfer / Voucher Ref *</label>
              <input
                type="text"
                required
                value={execRef}
                onChange={(e) => setExecRef(e.target.value)}
                placeholder="e.g. FBN-TXN-894210"
                className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Execution Date</label>
              <input
                type="date"
                required
                value={execDate}
                onChange={(e) => setExecDate(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Reconciliation Notes</label>
              <input
                type="text"
                value={execNotes}
                onChange={(e) => setExecNotes(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setExecTarget(null)} className="px-3 py-1.5 border rounded-md">Cancel</button>
              <button type="submit" disabled={execSaving} className="px-4 py-1.5 font-semibold text-white bg-[#0A4DA2] rounded-md">
                {execSaving ? 'Reconciling...' : 'Confirm Executed & Reconciled'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ReviewDecisionModal
        open={Boolean(reviewTarget)}
        title={`Review Outgoing Payment · ${reviewTarget?.req.requestNo || ''}`}
        subtitle={reviewTarget?.req.beneficiaryName || ''}
        details={
          reviewTarget
            ? [
                ['Amount', formatCurrency(reviewTarget.req.amount, currency)],
                ['Category', reviewTarget.req.paymentCategory],
                ['Purpose', reviewTarget.req.paymentPurpose],
                ['Submitted By', reviewTarget.req.submittedByName],
                ['Supporting Ref', reviewTarget.req.supportingRef || '—'],
              ]
            : []
        }
        defaultDecision={reviewTarget?.decision || 'APPROVE'}
        onClose={() => setReviewTarget(null)}
        onConfirm={async (dec, comment) => {
          if (reviewTarget) await onReviewOutgoing(reviewTarget.req, dec, comment);
        }}
      />
    </div>
  );
}

// ─── 4. Expense Approvals View ───────────────────────────────────────────────

export function ExpenseApprovalsView({
  expenses,
  currency,
  userRole,
  onSubmitExpenseReq,
  onReviewExpense,
  onPayExpense,
}: {
  expenses: Expense[];
  currency: string;
  userRole: UserRole;
  onSubmitExpenseReq: (input: {
    category: string;
    amount: number;
    date: string;
    description: string;
    paymentMethod: string;
    vendor: string;
    department: string;
    businessReason: string;
    supportingRef?: string;
  }) => Promise<void>;
  onReviewExpense: (exp: Expense, decision: ReviewDecision, comment: string) => Promise<void>;
  onPayExpense: (
    exp: Expense,
    executedRef: string,
    paymentMethod: string,
    executedDate: string
  ) => Promise<void>;
}) {
  const isSuperadmin = userRole === 'Superadmin';
  const canCreate = ['Superadmin', 'Admin', 'FinanceOfficer', 'Manager'].includes(userRole);
  const canPay = ['Superadmin', 'Admin', 'FinanceOfficer'].includes(userRole);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState('Operations');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayIso());
  const [vendor, setVendor] = useState('');
  const [department, setDepartment] = useState('Admin');
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');
  const [description, setDescription] = useState('');
  const [businessReason, setBusinessReason] = useState('');
  const [supportingRef, setSupportingRef] = useState('');
  const [saving, setSaving] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<{ exp: Expense; decision: ReviewDecision } | null>(null);
  const [payTarget, setPayTarget] = useState<Expense | null>(null);
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(todayIso());

  const stats = useMemo(() => {
    const confirmed = expenses.filter((e) => e.status === 'Approved' || e.status === 'Paid');
    const pending = expenses.filter((e) => e.status === 'Pending');
    return {
      confirmedSum: confirmed.reduce((s, e) => s + e.amount, 0),
      pendingSum: pending.reduce((s, e) => s + e.amount, 0),
      pendingCount: pending.length,
    };
  }, [expenses]);

  const filtered = useMemo(
    () =>
      [...expenses]
        .sort((a, b) => b.date.localeCompare(a.date))
        .filter((e) => statusFilter === 'ALL' || e.status === statusFilter),
    [expenses, statusFilter]
  );

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0] dark:divide-[#1E3A5F]">
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569]">Confirmed Expenses (Approved + Paid)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA]">
            {formatCurrency(stats.confirmedSum, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">Pending &amp; Rejected requests strictly excluded</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569]">Pending Executive Director Approval</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#B8860B] dark:text-[#F9E2AF]">
            {formatCurrency(stats.pendingSum, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">{stats.pendingCount} request(s) awaiting decision</div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
        >
          <option value="ALL">All Expense Requests ({expenses.length})</option>
          <option value="Pending">Pending ED Approval</option>
          <option value="Approved">Approved (Ready to Mark Paid)</option>
          <option value="Paid">Paid</option>
          <option value="Rejected">Rejected</option>
        </select>

        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setAmount(0);
              setVendor('');
              setDescription('');
              setBusinessReason('');
              setSupportingRef('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] rounded-md"
          >
            <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
            Submit Expense Approval Request
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569]">
                <th className="px-4 py-2.5 font-semibold">Date &amp; Category</th>
                <th className="px-4 py-2.5 font-semibold">Vendor &amp; Dept</th>
                <th className="px-4 py-2.5 font-semibold">Business Justification</th>
                <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                <th className="px-4 py-2.5 font-semibold">Approval Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filtered.map((exp) => (
                <tr key={exp.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <div className="font-semibold text-xs text-[#0F172A] dark:text-white">{exp.category}</div>
                    <div className="font-mono text-[11px] text-[#475569]">{exp.date}</div>
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <div>{exp.vendor || 'Internal'}</div>
                    <div className="text-[#475569]">{exp.department} · By {exp.submittedByName || 'Staff'}</div>
                  </td>
                  <td className="px-4 py-2.5 text-xs max-w-xs">
                    <div>{exp.businessReason || exp.description || '—'}</div>
                    {exp.supportingRef && (
                      <div className="font-mono text-[10px] text-[#475569]">Ref: {exp.supportingRef}</div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                    {formatCurrency(exp.amount, currency)}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <StatusText value={exp.workflowStatus === 'Returned for Correction' ? 'Returned for Correction' : exp.status} />
                    {exp.executedRef && (
                      <div className="font-mono text-[10px] text-[#0A4DA2]">Paid Ref: {exp.executedRef}</div>
                    )}
                    {exp.reviewComment && (
                      <div className="text-[11px] text-[#475569] max-w-44 truncate">{exp.reviewComment}</div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                    {isSuperadmin && exp.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setReviewTarget({ exp, decision: 'APPROVE' })}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0A4DA2] rounded"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewTarget({ exp, decision: 'REJECT' })}
                          className="px-2 py-1 text-xs text-[#DC2626] border border-[#FCA5A5] rounded"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {canPay && exp.status === 'Approved' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayTarget(exp);
                          setPayRef('');
                          setPayDate(todayIso());
                        }}
                        className="px-2.5 py-1 text-xs font-semibold text-white bg-[#063A7A] rounded"
                      >
                        Mark Paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
          <form
            className="w-full max-w-md bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await onSubmitExpenseReq({
                  category,
                  amount,
                  date,
                  description,
                  paymentMethod,
                  vendor,
                  department,
                  businessReason,
                  supportingRef,
                });
                setModalOpen(false);
              } finally {
                setSaving(false);
              }
            }}
          >
            <h3 className="font-semibold text-sm text-[#0F172A] dark:text-white">Submit Expense Approval Request</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Category *</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md">
                  <option value="Utilities">Utilities</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Transport">Transport</option>
                  <option value="Labour">Labour</option>
                  <option value="Materials">Materials</option>
                  <option value="Admin">Admin</option>
                  <option value="Operations">Operations</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Department</label>
                <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
              </div>
              <div>
                <label className="block font-medium mb-1">Amount ({currency}) *</label>
                <input type="number" required min={0.01} step="0.01" value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} className="w-full px-2.5 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
              </div>
              <div>
                <label className="block font-medium mb-1">Date</label>
                <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-2.5 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
              </div>
              <div>
                <label className="block font-medium mb-1">Vendor / Payee</label>
                <input type="text" value={vendor} onChange={(e) => setVendor(e.target.value)} className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
              </div>
              <div>
                <label className="block font-medium mb-1">Payment Method</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md">
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="POS">POS</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Business Justification *</label>
              <textarea rows={2} required value={businessReason} onChange={(e) => setBusinessReason(e.target.value)} className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
            </div>
            <div>
              <label className="block font-medium mb-1">Supporting Voucher / Quote Ref</label>
              <input type="text" value={supportingRef} onChange={(e) => setSupportingRef(e.target.value)} className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 border rounded-md">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 font-semibold text-white bg-[#0A4DA2] rounded-md">
                {saving ? 'Submitting...' : 'Submit for ED Approval'}
              </button>
            </div>
          </form>
        </div>
      )}

      {payTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setPayTarget(null)}>
          <form
            className="w-full max-w-sm bg-white dark:bg-[#0D1E3A] border rounded-xl p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              await onPayExpense(payTarget, payRef, payTarget.paymentMethod, payDate);
              setPayTarget(null);
            }}
          >
            <h3 className="font-semibold text-sm">Record Payment for Approved Expense</h3>
            <div>Amount: <strong>{formatCurrency(payTarget.amount, currency)}</strong></div>
            <div>
              <label className="block font-medium mb-1">Disbursement Ref *</label>
              <input type="text" required value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full px-3 py-2 font-mono border rounded-md bg-[#F8FAFC] dark:bg-[#07152B]" />
            </div>
            <div>
              <label className="block font-medium mb-1">Payment Date</label>
              <input type="date" required value={payDate} onChange={(e) => setPayDate(e.target.value)} className="w-full px-3 py-2 font-mono border rounded-md bg-[#F8FAFC] dark:bg-[#07152B]" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="px-3 py-1.5 border rounded-md">Cancel</button>
              <button type="submit" className="px-4 py-1.5 font-semibold text-white bg-[#0A4DA2] rounded-md">Mark Paid</button>
            </div>
          </form>
        </div>
      )}

      <ReviewDecisionModal
        open={Boolean(reviewTarget)}
        title={`Review Expense Request`}
        subtitle={reviewTarget?.exp.category || ''}
        details={
          reviewTarget
            ? [
                ['Amount', formatCurrency(reviewTarget.exp.amount, currency)],
                ['Department', reviewTarget.exp.department || '—'],
                ['Vendor', reviewTarget.exp.vendor || '—'],
                ['Justification', reviewTarget.exp.businessReason || reviewTarget.exp.description],
                ['Supporting Ref', reviewTarget.exp.supportingRef || '—'],
              ]
            : []
        }
        defaultDecision={reviewTarget?.decision || 'APPROVE'}
        onClose={() => setReviewTarget(null)}
        onConfirm={async (dec, comment) => {
          if (reviewTarget) await onReviewExpense(reviewTarget.exp, dec, comment);
        }}
      />
    </div>
  );
}

// ─── 5. Purchase Approvals View ──────────────────────────────────────────────

export function PurchaseApprovalsView({
  purchaseRequests,
  items,
  suppliers,
  stockSummaries,
  currency,
  userRole,
  onSubmitPR,
  onReviewPR,
  onConvertToPo,
}: {
  purchaseRequests: PurchaseRequestRecord[];
  items: ItemMaster[];
  suppliers: Supplier[];
  stockSummaries: ItemStockSummary[];
  currency: string;
  userRole: UserRole;
  onSubmitPR: (input: {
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
  }) => Promise<void>;
  onReviewPR: (pr: PurchaseRequestRecord, decision: ReviewDecision, comment: string) => Promise<void>;
  onConvertToPo: (pr: PurchaseRequestRecord) => Promise<void>;
}) {
  const isSuperadmin = userRole === 'Superadmin';
  const canCreate = ['Superadmin', 'Admin', 'FinanceOfficer', 'WarehouseOfficer', 'Manager'].includes(userRole);
  const canConvert = ['Superadmin', 'Admin', 'FinanceOfficer', 'Manager'].includes(userRole);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [itemId, setItemId] = useState(items[0]?.id || '');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [quantity, setQuantity] = useState(100);
  const [unitCost, setUnitCost] = useState(items[0]?.standardCost || 0);
  const [expectedDate, setExpectedDate] = useState(todayIso());
  const [deliveryTerms, setDeliveryTerms] = useState('Net 30');
  const [reason, setReason] = useState('');
  const [quoteRef, setQuoteRef] = useState('');
  const [department, setDepartment] = useState('Procurement');
  const [saving, setSaving] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<{ pr: PurchaseRequestRecord; decision: ReviewDecision } | null>(null);

  const stockMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of stockSummaries) m.set(s.item.id, s.onHand);
    return m;
  }, [stockSummaries]);

  const filtered = useMemo(
    () =>
      [...purchaseRequests]
        .filter((r) => statusFilter === 'ALL' || r.status === statusFilter),
    [purchaseRequests, statusFilter]
  );

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Purchase Requests ({purchaseRequests.length})</option>
            <option value="Pending Approval">Pending ED Approval</option>
            <option value="Approved">Approved (Ready for PO Conversion)</option>
            <option value="Completed">Converted to PO</option>
            <option value="Rejected">Rejected</option>
          </select>
          <span className="text-xs text-[#475569]">
            Procurement requisitions cannot convert into Purchase Orders until Approved by the Executive Director.
          </span>
        </div>

        {canCreate && (
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => {
              const first = items[0];
              setItemId(first?.id || '');
              setUnitCost(first?.standardCost || 0);
              setSupplierId(suppliers[0]?.id || '');
              setReason('');
              setQuoteRef('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] disabled:opacity-50 rounded-md"
          >
            <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
            Submit Purchase Request
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569]">
                <th className="px-4 py-2.5 font-semibold">PR No</th>
                <th className="px-4 py-2.5 font-semibold">Item &amp; Stock Level</th>
                <th className="px-4 py-2.5 font-semibold">Supplier &amp; Justification</th>
                <th className="px-4 py-2.5 font-semibold text-right">Qty × Cost</th>
                <th className="px-4 py-2.5 font-semibold text-right">Total Est.</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-[#475569]">
                    No purchase requests recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((pr) => (
                  <tr key={pr.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                    <td className="px-4 py-2.5 font-mono text-xs font-bold text-[#0A4DA2] dark:text-[#60A5FA] whitespace-nowrap">
                      {pr.requestNo}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <div className="font-semibold text-[#0F172A] dark:text-white">{pr.itemName}</div>
                      <div className="text-[#475569]">
                        {pr.sku} · On hand at req: {pr.currentStockLevel}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs max-w-xs">
                      <div className="font-medium">{pr.supplierName}</div>
                      <div className="text-[#475569]">{pr.reasonForPurchase}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs whitespace-nowrap">
                      {pr.quantity} × {formatCurrency(pr.unitCost, currency)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                      {formatCurrency(pr.totalCost, currency)}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <StatusText value={pr.status} />
                      {pr.convertedPoNumber && (
                        <div className="font-mono text-[10px] text-[#0A4DA2]">PO: {pr.convertedPoNumber}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                      {isSuperadmin && ['Pending Approval', 'Submitted', 'Returned for Correction'].includes(pr.status) && (
                        <>
                          <button
                            type="button"
                            onClick={() => setReviewTarget({ pr, decision: 'APPROVE' })}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0A4DA2] rounded"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewTarget({ pr, decision: 'REJECT' })}
                            className="px-2 py-1 text-xs text-[#DC2626] border border-[#FCA5A5] rounded"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {canConvert && pr.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => onConvertToPo(pr)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#063A7A] rounded"
                        >
                          <ShoppingBag className="w-3 h-3 text-[#F9E2AF]" />
                          Convert to PO
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
          <form
            className="w-full max-w-lg bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const it = items.find((i) => i.id === itemId);
              const sup = suppliers.find((s) => s.id === supplierId);
              if (!it) return;
              setSaving(true);
              try {
                await onSubmitPR({
                  supplierId: sup?.id || '',
                  supplierName: sup?.supplierName || 'Approved Vendor',
                  itemId: it.id,
                  sku: it.sku,
                  itemName: it.itemName,
                  quantity,
                  currentStockLevel: stockMap.get(it.id) ?? 0,
                  unitCost,
                  deliveryTerms,
                  expectedDeliveryDate: expectedDate,
                  reasonForPurchase: reason,
                  supportingQuoteRef: quoteRef,
                  department,
                });
                setModalOpen(false);
              } finally {
                setSaving(false);
              }
            }}
          >
            <h3 className="font-semibold text-sm text-[#0F172A] dark:text-white">Submit Purchase Request</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block font-medium mb-1">Item / Material *</label>
                <select
                  value={itemId}
                  onChange={(e) => {
                    const it = items.find((i) => i.id === e.target.value);
                    setItemId(e.target.value);
                    if (it) setUnitCost(it.standardCost);
                  }}
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.itemName} ({it.sku}) · Current Stock: {stockMap.get(it.id) ?? 0} {it.unit}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Supplier *</label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md"
                >
                  {suppliers.length === 0 && <option value="">Open Market Vendor</option>}
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.supplierName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Department</label>
                <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
              </div>
              <div>
                <label className="block font-medium mb-1">Quantity *</label>
                <input type="number" required min={0.01} step="any" value={quantity} onChange={(e) => setQuantity(Number(e.target.value) || 0)} className="w-full px-2.5 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
              </div>
              <div>
                <label className="block font-medium mb-1">Estimated Unit Cost ({currency})</label>
                <input type="number" required min={0} step="0.01" value={unitCost} onChange={(e) => setUnitCost(Number(e.target.value) || 0)} className="w-full px-2.5 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
              </div>
              <div>
                <label className="block font-medium mb-1">Expected Delivery</label>
                <input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} className="w-full px-2.5 py-2 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
              </div>
              <div>
                <label className="block font-medium mb-1">Quote Ref / Delivery Terms</label>
                <input type="text" value={quoteRef} onChange={(e) => setQuoteRef(e.target.value)} placeholder={deliveryTerms} className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Reason / Justification *</label>
              <textarea rows={2} required value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border rounded-md" />
            </div>
            <div className="p-2.5 rounded bg-[#F0F7FF] dark:bg-[#07152B] flex justify-between font-semibold">
              <span>Estimated Total Cost:</span>
              <span className="font-mono">{formatCurrency(quantity * unitCost, currency)}</span>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 border rounded-md">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 font-semibold text-white bg-[#0A4DA2] rounded-md">
                {saving ? 'Submitting...' : 'Submit Purchase Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ReviewDecisionModal
        open={Boolean(reviewTarget)}
        title={`Review Purchase Request · ${reviewTarget?.pr.requestNo || ''}`}
        subtitle={reviewTarget?.pr.itemName || ''}
        details={
          reviewTarget
            ? [
                ['Supplier', reviewTarget.pr.supplierName],
                ['Qty × Unit Cost', `${reviewTarget.pr.quantity} × ${formatCurrency(reviewTarget.pr.unitCost, currency)}`],
                ['Total Cost', formatCurrency(reviewTarget.pr.totalCost, currency)],
                ['Stock On Hand', String(reviewTarget.pr.currentStockLevel)],
                ['Reason', reviewTarget.pr.reasonForPurchase],
              ]
            : []
        }
        defaultDecision={reviewTarget?.decision || 'APPROVE'}
        onClose={() => setReviewTarget(null)}
        onConfirm={async (dec, comment) => {
          if (reviewTarget) await onReviewPR(reviewTarget.pr, dec, comment);
        }}
      />
    </div>
  );
}

// ─── 6. Executive Director Consolidated Approval Dashboard ───────────────────

interface UnifiedApprovalItem {
  id: string;
  requestRef: string;
  requestType: ApprovalRequestType;
  typeLabel: string;
  subject: string;
  department: string;
  amount: number;
  status: string;
  submittedBy: string;
  date: string;
  summary: string;
  creditException?: boolean;
  details: Array<[string, string]>;
}

export function ExecutiveApprovalsDashboardView({
  goodsReleases,
  customerPayments,
  outgoingPayments,
  expenses,
  purchaseRequests,
  refundRequests,
  currency,
  onReviewGoodsRelease,
  onReviewCustomerPayment,
  onReviewOutgoingPayment,
  onReviewExpense,
  onReviewPurchaseRequest,
  onReviewRefundRequest,
}: {
  goodsReleases: GoodsReleaseRequest[];
  customerPayments: CustomerPayment[];
  outgoingPayments: OutgoingPaymentRequest[];
  expenses: Expense[];
  purchaseRequests: PurchaseRequestRecord[];
  refundRequests: RefundRequest[];
  currency: string;
  onReviewGoodsRelease: (rel: GoodsReleaseRequest, dec: ReviewDecision, comment: string) => Promise<void>;
  onReviewCustomerPayment: (pay: CustomerPayment, dec: ReviewDecision, comment: string) => Promise<void>;
  onReviewOutgoingPayment: (opay: OutgoingPaymentRequest, dec: ReviewDecision, comment: string) => Promise<void>;
  onReviewExpense: (exp: Expense, dec: ReviewDecision, comment: string) => Promise<void>;
  onReviewPurchaseRequest: (pr: PurchaseRequestRecord, dec: ReviewDecision, comment: string) => Promise<void>;
  onReviewRefundRequest: (ref: RefundRequest, dec: ReviewDecision, comment: string) => Promise<void>;
}) {
  const [typeFilter, setTypeFilter] = useState<'ALL' | ApprovalRequestType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'PENDING_ONLY' | 'ALL'>('PENDING_ONLY');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [inspectTarget, setInspectTarget] = useState<{
    item: UnifiedApprovalItem;
    defaultDecision: ReviewDecision;
  } | null>(null);

  const unified = useMemo((): UnifiedApprovalItem[] => {
    const rows: UnifiedApprovalItem[] = [];

    for (const rel of goodsReleases) {
      rows.push({
        id: rel.id,
        requestRef: rel.releaseNo,
        requestType: 'GOODS_RELEASE',
        typeLabel: rel.creditExceptionRequested ? 'Goods Release (Credit Exception)' : 'Goods Release',
        subject: `${rel.customerName} (${rel.invoiceNo})`,
        department: 'Sales / Warehouse',
        amount: rel.totalOrderValue,
        status: rel.status,
        submittedBy: rel.submittedByName,
        date: rel.requestedReleaseDate,
        summary: rel.reason,
        creditException: rel.creditExceptionRequested,
        details: [
          ['Customer', `${rel.customerName} (${rel.customerCode})`],
          ['Invoice No', rel.invoiceNo],
          ['Order Value', formatCurrency(rel.totalOrderValue, currency)],
          ['Paid on Order', formatCurrency(rel.amountPaid, currency)],
          ['Account Debt', formatCurrency(rel.outstandingBalance, currency)],
          ['Items', rel.items.map((l) => `${l.itemName} × ${l.quantity}`).join(', ')],
          ['Credit Exception', rel.creditExceptionRequested ? 'YES' : 'No'],
          ['Reason', rel.reason],
        ],
      });
    }

    for (const pay of customerPayments) {
      rows.push({
        id: pay.id,
        requestRef: pay.paymentRef,
        requestType: 'INCOMING_PAYMENT',
        typeLabel: 'Customer Payment Confirmation',
        subject: `${pay.customerName} ${pay.invoiceNo ? `(${pay.invoiceNo})` : ''}`.trim(),
        department: 'Finance / Sales',
        amount: pay.amount,
        status: pay.status,
        submittedBy: pay.submittedByName,
        date: pay.paymentDate,
        summary: `${pay.paymentMethod}${pay.bankReference ? ` · Ref ${pay.bankReference}` : ''}`,
        details: [
          ['Customer', `${pay.customerName} (${pay.customerCode})`],
          ['Amount', formatCurrency(pay.amount, currency)],
          ['Method', pay.paymentMethod],
          ['Bank / Teller Ref', pay.bankReference || 'None'],
          ['Invoice', pay.invoiceNo || 'Account Credit'],
          ['Evidence Note', pay.evidenceNote || '—'],
        ],
      });
    }

    for (const op of outgoingPayments) {
      rows.push({
        id: op.id,
        requestRef: op.requestNo,
        requestType: 'OUTGOING_PAYMENT',
        typeLabel: 'Outgoing Payment',
        subject: `${op.beneficiaryName} (${op.paymentCategory})`,
        department: op.department || 'Finance',
        amount: op.amount,
        status: op.status,
        submittedBy: op.submittedByName,
        date: op.requestedDate,
        summary: op.paymentPurpose,
        details: [
          ['Beneficiary', op.beneficiaryName],
          ['Account', op.beneficiaryAccount || '—'],
          ['Amount', formatCurrency(op.amount, currency)],
          ['Method', op.paymentMethod],
          ['Source Ref', `${op.relatedRefType} ${op.relatedRefNo || ''}`.trim()],
          ['Purpose', op.paymentPurpose],
        ],
      });
    }

    for (const exp of expenses) {
      const wfStatus =
        exp.status === 'Pending'
          ? exp.workflowStatus === 'Returned for Correction'
            ? 'Returned for Correction'
            : 'Pending Approval'
          : exp.status;
      rows.push({
        id: exp.id,
        requestRef: `EXP-${exp.id.slice(-6).toUpperCase()}`,
        requestType: 'EXPENSE',
        typeLabel: 'Expense Approval',
        subject: `${exp.category} · ${exp.vendor || 'Internal'}`,
        department: exp.department || 'Operations',
        amount: exp.amount,
        status: wfStatus,
        submittedBy: exp.submittedByName || 'Staff',
        date: exp.date,
        summary: exp.businessReason || exp.description,
        details: [
          ['Category', exp.category],
          ['Department', exp.department || '—'],
          ['Vendor', exp.vendor || '—'],
          ['Amount', formatCurrency(exp.amount, currency)],
          ['Justification', exp.businessReason || exp.description || '—'],
          ['Supporting Ref', exp.supportingRef || '—'],
        ],
      });
    }

    for (const pr of purchaseRequests) {
      rows.push({
        id: pr.id,
        requestRef: pr.requestNo,
        requestType: 'PURCHASE_REQUEST',
        typeLabel: 'Purchase Request',
        subject: `${pr.itemName} (${pr.supplierName})`,
        department: pr.department || 'Procurement',
        amount: pr.totalCost,
        status: pr.status,
        submittedBy: pr.submittedByName,
        date: pr.expectedDeliveryDate || todayIso(),
        summary: `${pr.quantity} units · ${pr.reasonForPurchase}`,
        details: [
          ['Item', `${pr.itemName} (${pr.sku})`],
          ['Current Stock Level', String(pr.currentStockLevel)],
          ['Supplier', pr.supplierName],
          ['Qty × Cost', `${pr.quantity} × ${formatCurrency(pr.unitCost, currency)}`],
          ['Total Cost', formatCurrency(pr.totalCost, currency)],
          ['Reason', pr.reasonForPurchase],
        ],
      });
    }

    for (const ref of refundRequests) {
      rows.push({
        id: ref.id,
        requestRef: ref.refundNo,
        requestType: 'REFUND',
        typeLabel: `Sales ${ref.refundType}`,
        subject: `${ref.customerName} (${ref.invoiceNo})`,
        department: 'Sales / Finance',
        amount: ref.amount,
        status: ref.status,
        submittedBy: ref.submittedByName,
        date: todayIso(),
        summary: `${ref.reason}${ref.restoreStock ? ' · Restore stock requested' : ''}`,
        details: [
          ['Type', ref.refundType],
          ['Invoice', ref.invoiceNo],
          ['Customer', ref.customerName],
          ['Amount', formatCurrency(ref.amount, currency)],
          ['Restore Stock', ref.restoreStock ? 'Yes (if dispatched)' : 'No'],
          ['Reason', ref.reason],
        ],
      });
    }

    return rows;
  }, [goodsReleases, customerPayments, outgoingPayments, expenses, purchaseRequests, refundRequests, currency]);

  const isPending = (s: string) =>
    ['Pending Approval', 'Submitted', 'Returned for Correction', 'Pending'].includes(s);

  const summaryCounts = useMemo(
    () => ({
      releases: unified.filter((r) => r.requestType === 'GOODS_RELEASE' && isPending(r.status)).length,
      incoming: unified.filter((r) => r.requestType === 'INCOMING_PAYMENT' && isPending(r.status)).length,
      outgoing: unified.filter((r) => r.requestType === 'OUTGOING_PAYMENT' && isPending(r.status)).length,
      expenses: unified.filter((r) => r.requestType === 'EXPENSE' && isPending(r.status)).length,
      purchases: unified.filter((r) => r.requestType === 'PURCHASE_REQUEST' && isPending(r.status)).length,
      refundsOrCredit: unified.filter(
        (r) => (r.requestType === 'REFUND' || r.creditException) && isPending(r.status)
      ).length,
    }),
    [unified]
  );

  const departments = useMemo(
    () => Array.from(new Set(unified.map((u) => u.department).filter(Boolean))).sort(),
    [unified]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unified.filter((r) => {
      if (statusFilter === 'PENDING_ONLY' && !isPending(r.status)) return false;
      if (typeFilter !== 'ALL' && r.requestType !== typeFilter) return false;
      if (deptFilter !== 'ALL' && r.department !== deptFilter) return false;
      if (dateFrom && r.date < dateFrom) return false;
      if (dateTo && r.date > dateTo) return false;
      if (q) {
        const hay = `${r.requestRef} ${r.subject} ${r.submittedBy} ${r.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unified, statusFilter, typeFilter, deptFilter, dateFrom, dateTo, search]);

  const handleDispatchReview = async (
    item: UnifiedApprovalItem,
    decision: ReviewDecision,
    comment: string
  ) => {
    if (item.requestType === 'GOODS_RELEASE') {
      const target = goodsReleases.find((x) => x.id === item.id);
      if (target) await onReviewGoodsRelease(target, decision, comment);
    } else if (item.requestType === 'INCOMING_PAYMENT') {
      const target = customerPayments.find((x) => x.id === item.id);
      if (target) await onReviewCustomerPayment(target, decision, comment);
    } else if (item.requestType === 'OUTGOING_PAYMENT') {
      const target = outgoingPayments.find((x) => x.id === item.id);
      if (target) await onReviewOutgoingPayment(target, decision, comment);
    } else if (item.requestType === 'EXPENSE') {
      const target = expenses.find((x) => x.id === item.id);
      if (target) await onReviewExpense(target, decision, comment);
    } else if (item.requestType === 'PURCHASE_REQUEST') {
      const target = purchaseRequests.find((x) => x.id === item.id);
      if (target) await onReviewPurchaseRequest(target, decision, comment);
    } else if (item.requestType === 'REFUND') {
      const target = refundRequests.find((x) => x.id === item.id);
      if (target) await onReviewRefundRequest(target, decision, comment);
    }
  };

  return (
    <div className="space-y-5">
      {/* Executive Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Goods Releases', val: summaryCounts.releases, type: 'GOODS_RELEASE' as const },
          { label: 'Customer Payments', val: summaryCounts.incoming, type: 'INCOMING_PAYMENT' as const },
          { label: 'Outgoing Payments', val: summaryCounts.outgoing, type: 'OUTGOING_PAYMENT' as const },
          { label: 'Expense Requests', val: summaryCounts.expenses, type: 'EXPENSE' as const },
          { label: 'Purchase Requests', val: summaryCounts.purchases, type: 'PURCHASE_REQUEST' as const },
          { label: 'Credit / Refunds', val: summaryCounts.refundsOrCredit, type: 'REFUND' as const },
        ].map((card) => (
          <button
            key={card.type}
            type="button"
            onClick={() => setTypeFilter((prev) => (prev === card.type ? 'ALL' : card.type))}
            className={`text-left p-4 rounded-xl border transition-colors ${
              typeFilter === card.type
                ? 'bg-[#F0F7FF] dark:bg-[#13294B] border-[#0A4DA2]'
                : 'bg-white dark:bg-[#0D1E3A] border-[#E2E8F0] dark:border-[#1E3A5F]'
            }`}
          >
            <div className="text-[11px] font-medium text-[#475569] dark:text-slate-400">
              {card.label}
            </div>
            <div
              className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
                card.val > 0 ? 'text-[#B8860B] dark:text-[#F9E2AF]' : 'text-[#0A4DA2] dark:text-[#60A5FA]'
              }`}
            >
              {card.val}
            </div>
            <div className="text-[10px] text-[#475569]">Pending review</div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center gap-2.5 text-xs">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="w-3.5 h-3.5 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, requester, party..."
            className="w-full pl-8 pr-3 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'PENDING_ONLY' | 'ALL')}
          className="px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
        >
          <option value="PENDING_ONLY">Pending Approval Queue Only</option>
          <option value="ALL">All Historical &amp; Pending Requests</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ApprovalRequestType)}
          className="px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
        >
          <option value="ALL">All Request Types</option>
          <option value="GOODS_RELEASE">Goods Releases</option>
          <option value="INCOMING_PAYMENT">Customer Payments</option>
          <option value="OUTGOING_PAYMENT">Outgoing Payments</option>
          <option value="EXPENSE">Expenses</option>
          <option value="PURCHASE_REQUEST">Purchase Requests</option>
          <option value="REFUND">Refunds / Reversals</option>
        </select>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
        >
          <option value="ALL">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-2 py-1.5 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-2 py-1.5 font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
        />
      </div>

      {/* Unified Queue Table */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569]">
                <th className="px-4 py-2.5 font-semibold">Ref &amp; Type</th>
                <th className="px-4 py-2.5 font-semibold">Subject / Counterparty</th>
                <th className="px-4 py-2.5 font-semibold">Requester &amp; Summary</th>
                <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Executive Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-[#475569]">
                    No requests require Executive Director action in this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={`${item.requestType}_${item.id}`} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-mono text-xs font-bold text-[#0A4DA2] dark:text-[#60A5FA]">
                        {item.requestRef}
                      </div>
                      <div className="text-[11px] font-medium text-[#475569]">
                        {item.typeLabel}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <div className="font-semibold text-[#0F172A] dark:text-white">{item.subject}</div>
                      <div className="text-[#475569]">{item.department} · {item.date}</div>
                    </td>
                    <td className="px-4 py-2.5 text-xs max-w-xs">
                      <div className="font-medium">By {item.submittedBy}</div>
                      <div className="text-[#475569] truncate">{item.summary}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                      {formatCurrency(item.amount, currency)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusText value={item.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setInspectTarget({ item, defaultDecision: 'APPROVE' })}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs border rounded hover:bg-[#F0F7FF]"
                        title="Inspect full details"
                      >
                        <Eye className="w-3 h-3 text-[#0A4DA2]" />
                        Inspect
                      </button>
                      {isPending(item.status) && (
                        <>
                          <button
                            type="button"
                            onClick={() => setInspectTarget({ item, defaultDecision: 'APPROVE' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] rounded"
                          >
                            <CheckCircle2 className="w-3 h-3 text-[#F9E2AF]" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectTarget({ item, defaultDecision: 'REJECT' })}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#DC2626] border border-[#FCA5A5] rounded hover:bg-[#FEF2F2]"
                          >
                            <XCircle className="w-3 h-3" />
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReviewDecisionModal
        open={Boolean(inspectTarget)}
        title={`${inspectTarget?.item.typeLabel || ''} · ${inspectTarget?.item.requestRef || ''}`}
        subtitle={`${inspectTarget?.item.subject || ''} · Submitted by ${inspectTarget?.item.submittedBy || ''}`}
        details={inspectTarget?.item.details || []}
        defaultDecision={inspectTarget?.defaultDecision || 'APPROVE'}
        onClose={() => setInspectTarget(null)}
        onConfirm={async (dec, comment) => {
          if (inspectTarget) await handleDispatchReview(inspectTarget.item, dec, comment);
        }}
      />
    </div>
  );
}

// ─── 7. Approval History & Audit Logs View ───────────────────────────────────

export function ApprovalLogsView({
  logs,
  currency,
}: {
  logs: ApprovalAuditLog[];
  currency: string;
}) {
  const [typeFilter, setTypeFilter] = useState<'ALL' | ApprovalRequestType>('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...logs]
      .sort((a, b) => {
        const ta = a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      })
      .filter((l) => {
        if (typeFilter !== 'ALL' && l.requestType !== typeFilter) return false;
        if (q) {
          const hay = `${l.requestRef} ${l.actorName} ${l.actorRole} ${l.action} ${l.comment || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [logs, typeFilter, search]);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-52 max-w-sm">
            <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference, actor, action, comment..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ApprovalRequestType)}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Workflow Categories</option>
            <option value="GOODS_RELEASE">Goods Release</option>
            <option value="INCOMING_PAYMENT">Customer Payments</option>
            <option value="OUTGOING_PAYMENT">Outgoing Payments</option>
            <option value="EXPENSE">Expenses</option>
            <option value="PURCHASE_REQUEST">Purchase Requests</option>
            <option value="REFUND">Refunds / Reversals</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() =>
            exportRowsToExcel(
              'Approval Audit History',
              'Approval_Audit_History',
              filtered.map((l) => ({
                Timestamp: l.createdAt ? l.createdAt.toDate().toLocaleString() : 'Just now',
                Reference: l.requestRef,
                Type: l.requestType,
                Action: l.action,
                Actor: l.actorName,
                Role: l.actorRole,
                Amount: l.amount,
                Comment: l.comment || '',
              }))
            )
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] rounded-md"
        >
          <Download className="w-3.5 h-3.5 text-[#F9E2AF]" />
          Export Audit Trail
        </button>
      </div>

      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569]">
                <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                <th className="px-4 py-2.5 font-semibold">Reference &amp; Type</th>
                <th className="px-4 py-2.5 font-semibold">Actor &amp; Role</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
                <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                <th className="px-4 py-2.5 font-semibold">Comment / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#475569]">
                    No approval workflow audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="h-10">
                    <td className="px-4 py-2 font-mono text-xs text-[#475569] whitespace-nowrap">
                      {l.createdAt ? l.createdAt.toDate().toLocaleString() : 'Just now'}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <span className="font-mono text-xs font-bold text-[#0A4DA2] dark:text-[#60A5FA]">
                        {l.requestRef}
                      </span>{' '}
                      <span className="text-[11px] text-[#475569]">({l.requestType})</span>
                    </td>
                    <td className="px-4 py-2 text-xs whitespace-nowrap">
                      <strong>{l.actorName}</strong> · <span className="text-[#475569]">{l.actorRole}</span>
                    </td>
                    <td className="px-4 py-2 font-mono text-xs font-semibold whitespace-nowrap">
                      <StatusText value={l.action === 'APPROVE' || l.action === 'DISPATCH' || l.action === 'EXECUTE' ? 'Approved' : l.action === 'REJECT' ? 'Rejected' : l.action} />
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                      {l.amount > 0 ? formatCurrency(l.amount, currency) : '—'}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#0F172A] dark:text-slate-300">
                      {l.comment || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
