import { useMemo, useState } from 'react';
import { Eye, Printer, Receipt, RefreshCw, Search } from 'lucide-react';
import { formatCurrency } from '../lib/constraints';
import type { ReceiptRecord } from '../types/erp';
import { StatusText } from './StatusText';

interface SalesReceiptsViewProps {
  receipts: ReceiptRecord[];
  currency: string;
  onOpenReceipt: (receipt: ReceiptRecord) => void;
  onReprintReceipt: (receipt: ReceiptRecord) => Promise<void>;
}

export function SalesReceiptsView({
  receipts,
  currency,
  onOpenReceipt,
  onReprintReceipt,
}: SalesReceiptsViewProps) {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'ALL' | ReceiptRecord['documentKind']>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...receipts]
      .sort((a, b) => b.transactionDateTime.localeCompare(a.transactionDateTime))
      .filter((r) => {
        if (kindFilter !== 'ALL' && r.documentKind !== kindFilter) return false;
        if (q) {
          const hay = `${r.receiptNo} ${r.invoiceNo || ''} ${r.customerName} ${r.customerCode} ${r.processedByName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [receipts, search, kindFilter]);

  const counts = useMemo(
    () => ({
      invoices: receipts.filter((r) => r.documentKind === 'INVOICE').length,
      salesReceipts: receipts.filter((r) => r.documentKind === 'SALES_RECEIPT').length,
      paymentReceipts: receipts.filter((r) => r.documentKind === 'PAYMENT_RECEIPT').length,
    }),
    [receipts]
  );

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0] dark:divide-[#1E3A5F]">
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Issued Invoices</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#B8860B] dark:text-[#F9E2AF]">
            {counts.invoices}
          </div>
          <div className="text-[11px] text-[#475569]">Proforma / unpaid bills (not payment proof)</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Official Sales Receipts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA]">
            {counts.salesReceipts}
          </div>
          <div className="text-[11px] text-[#475569]">Verified invoice payment receipts</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569] dark:text-slate-400">Account Payment Receipts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
            {counts.paymentReceipts}
          </div>
          <div className="text-[11px] text-[#475569]">Debt recovery payments verified by ED</div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-52 max-w-sm">
            <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search receipt no, invoice no, customer..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            />
          </div>
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'ALL' | ReceiptRecord['documentKind'])}
            className="px-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
          >
            <option value="ALL">All Document Types</option>
            <option value="INVOICE">Sales Invoices</option>
            <option value="SALES_RECEIPT">Official Sales Receipts</option>
            <option value="PAYMENT_RECEIPT">Payment Receipts</option>
          </select>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-slate-400">
                <th className="px-4 py-2.5 font-semibold">Doc No &amp; Type</th>
                <th className="px-4 py-2.5 font-semibold">Date &amp; Time</th>
                <th className="px-4 py-2.5 font-semibold">Customer</th>
                <th className="px-4 py-2.5 font-semibold text-right">Grand Total</th>
                <th className="px-4 py-2.5 font-semibold text-right">Confirmed Paid</th>
                <th className="px-4 py-2.5 font-semibold text-right">Remaining Bal</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-[#475569]">
                    No invoices or receipts recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/40">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#0A4DA2] dark:text-[#60A5FA]">
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{r.receiptNo}</span>
                      </div>
                      <div className="text-[11px] text-[#475569]">
                        {r.documentKind === 'INVOICE'
                          ? 'INVOICE'
                          : r.documentKind === 'SALES_RECEIPT'
                            ? 'SALES RECEIPT'
                            : 'PAYMENT RECEIPT'}
                        {r.invoiceNo ? ` · Inv ${r.invoiceNo}` : ''}
                        {r.reprintCount > 0 ? ` · Reprinted ${r.reprintCount}×` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">{r.transactionDateTime}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-[#0F172A] dark:text-white">{r.customerName}</div>
                      <div className="font-mono text-[11px] text-[#475569]">{r.customerCode} · By {r.processedByName}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(r.grandTotal, currency)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[#0A4DA2] dark:text-[#60A5FA] whitespace-nowrap">
                      {formatCurrency(r.amountPaid, currency)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(r.remainingBalance, currency)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusText value={r.paymentStatus} />
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0A4DA2] dark:text-[#60A5FA] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded hover:bg-[#F0F7FF]"
                      >
                        <Eye className="w-3 h-3" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onReprintReceipt(r);
                          onOpenReceipt({ ...r, reprintCount: r.reprintCount + 1 });
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#B8860B] border border-[#D4AF37]/40 rounded hover:bg-[#FFFDF5]"
                        title="Increment reprint counter & open print modal"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Reprint
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenReceipt(r);
                          setTimeout(() => window.print(), 150);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#475569] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded hover:bg-[#F8FAFC]"
                        title="Print / Download PDF"
                      >
                        <Printer className="w-3 h-3" />
                      </button>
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
