import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { NIGER_SANITARY_DEFAULT_PROFILE } from '../lib/companyDefaults';
import { formatCurrency } from '../lib/constraints';
import {
  computeCustomerAccountStatement,
  DATE_PERIOD_PRESETS,
  resolveDatePresetRange,
  type PeriodPreset,
} from '../lib/salesCalculations';
import { exportRowsToExcel } from '../services/excelService';
import type {
  CompanyProfile,
  Customer,
  CustomerLedgerEntry,
} from '../types/erp';

interface CustomerStatementViewProps {
  customers: Customer[];
  ledgerEntries: CustomerLedgerEntry[];
  company: CompanyProfile | null;
  currency: string;
  preselectedCustomerId?: string | null;
  onClearPreselectedCustomer?: () => void;
}

export function CustomerStatementView({
  customers,
  ledgerEntries,
  company,
  currency,
  preselectedCustomerId,
  onClearPreselectedCustomer,
}: CustomerStatementViewProps) {
  const [customerId, setCustomerId] = useState(customers[0]?.id || '');
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset['key']>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  useEffect(() => {
    if (preselectedCustomerId) {
      setCustomerId(preselectedCustomerId);
      onClearPreselectedCustomer?.();
    } else if (!customerId && customers.length > 0) {
      setCustomerId(customers[0].id);
    }
  }, [preselectedCustomerId, customers, customerId]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) || null,
    [customers, customerId]
  );

  const range = useMemo(
    () => resolveDatePresetRange(periodPreset, customFrom, customTo),
    [periodPreset, customFrom, customTo]
  );

  const statement = useMemo(() => {
    if (!selectedCustomer) return null;
    return computeCustomerAccountStatement(
      selectedCustomer,
      ledgerEntries,
      range.dateFrom,
      range.dateTo
    );
  }, [selectedCustomer, ledgerEntries, range]);

  const handleExportExcel = () => {
    if (!selectedCustomer || !statement) return;
    exportRowsToExcel(
      `Statement_${selectedCustomer.customerCode}`,
      `Statement_${selectedCustomer.customerCode}`,
      statement.rows.map((r) => ({
        Date: r.date,
        Description: r.description,
        Reference: r.reference,
        Debit: r.debit,
        Credit: r.credit,
        Balance: r.balance,
      }))
    );
  };

  return (
    <div className="space-y-5">
      {/* Screen Filter Bar */}
      <div className="no-print bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3 flex-1">
          <div className="min-w-60 flex-1 max-w-sm">
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-400 mb-1">
              Customer Account
            </label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            >
              {customers.length === 0 && <option value="">No customers available</option>}
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.customerCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-400 mb-1">
              Statement Period
            </label>
            <select
              value={periodPreset}
              onChange={(e) => setPeriodPreset(e.target.value as PeriodPreset['key'])}
              className="px-3 py-2 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            >
              {DATE_PERIOD_PRESETS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {periodPreset === 'custom' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">From</label>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-2.5 py-2 text-xs font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">To</label>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-2.5 py-2 text-xs font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!statement}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#13294B] rounded-md"
          >
            <Printer className="w-3.5 h-3.5 text-[#0A4DA2]" />
            Print / Download PDF
          </button>
          <button
            type="button"
            disabled={!statement || statement.rows.length === 0}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] disabled:opacity-50 rounded-md"
          >
            <Download className="w-3.5 h-3.5 text-[#F9E2AF]" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Printable Statement Card */}
      {selectedCustomer && statement ? (
        <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden print:border-0 print:shadow-none">
          {/* Formal Statement Header */}
          <div className="px-6 py-5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0A4DA2] dark:text-[#60A5FA]">
                <FileSpreadsheet className="w-4 h-4" />
                <span>Statement of Customer Account</span>
              </div>
              <h2 className="text-lg font-bold text-[#0F172A] dark:text-white mt-1">
                {selectedCustomer.name} ({selectedCustomer.customerCode})
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                {company?.name || NIGER_SANITARY_DEFAULT_PROFILE.name} ·{' '}
                {range.dateFrom || range.dateTo
                  ? `Period: ${range.dateFrom || 'Start'} to ${range.dateTo || 'Present'}`
                  : 'Period: All-Time Account History'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-right text-xs">
              <div>
                <div className="text-[#475569]">Opening Balance</div>
                <div className="font-mono font-bold text-sm text-[#0F172A] dark:text-white">
                  {formatCurrency(statement.openingBalance, currency)}
                </div>
              </div>
              <div>
                <div className="text-[#475569]">Total Debits (Sales)</div>
                <div className="font-mono font-bold text-sm text-[#0F172A] dark:text-white">
                  {formatCurrency(statement.totalDebits, currency)}
                </div>
              </div>
              <div>
                <div className="text-[#475569]">Total Credits (Paid/Adj)</div>
                <div className="font-mono font-bold text-sm text-[#0A4DA2] dark:text-[#60A5FA]">
                  {formatCurrency(statement.totalCredits, currency)}
                </div>
              </div>
              <div>
                <div className="text-[#475569]">Closing Balance</div>
                <div
                  className={`font-mono font-bold text-sm ${
                    statement.closingBalance > 0
                      ? 'text-[#DC2626] dark:text-[#FCA5A5]'
                      : 'text-[#0A4DA2] dark:text-[#60A5FA]'
                  }`}
                >
                  {formatCurrency(statement.closingBalance, currency)}
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-slate-400">
                  <th className="px-5 py-2.5 font-semibold">Date</th>
                  <th className="px-5 py-2.5 font-semibold">Description</th>
                  <th className="px-5 py-2.5 font-semibold">Reference</th>
                  <th className="px-5 py-2.5 font-semibold text-right">Debit</th>
                  <th className="px-5 py-2.5 font-semibold text-right">Credit</th>
                  <th className="px-5 py-2.5 font-semibold text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
                <tr className="bg-[#F0F7FF]/60 dark:bg-[#07152B]/60 text-xs font-medium">
                  <td className="px-5 py-2.5 font-mono">{range.dateFrom || selectedCustomer.dateRegistered}</td>
                  <td className="px-5 py-2.5">Opening Balance Brought Forward</td>
                  <td className="px-5 py-2.5 font-mono">—</td>
                  <td className="px-5 py-2.5 text-right font-mono">—</td>
                  <td className="px-5 py-2.5 text-right font-mono">—</td>
                  <td className="px-5 py-2.5 text-right font-mono font-bold">
                    {formatCurrency(statement.openingBalance, currency)}
                  </td>
                </tr>

                {statement.rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-[#475569]">
                      No debit or credit movements during the selected statement period.
                    </td>
                  </tr>
                ) : (
                  statement.rows.map((r) => (
                    <tr key={r.id} className="h-10">
                      <td className="px-5 py-2 font-mono text-xs whitespace-nowrap">{r.date}</td>
                      <td className="px-5 py-2 text-xs text-[#0F172A] dark:text-slate-200">{r.description}</td>
                      <td className="px-5 py-2 font-mono text-xs text-[#475569] whitespace-nowrap">{r.reference}</td>
                      <td className="px-5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {r.debit > 0 ? formatCurrency(r.debit, currency) : '—'}
                      </td>
                      <td className="px-5 py-2 text-right font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA] whitespace-nowrap">
                        {r.credit > 0 ? formatCurrency(r.credit, currency) : '—'}
                      </td>
                      <td className="px-5 py-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                        {formatCurrency(r.balance, currency)}
                      </td>
                    </tr>
                  ))
                )}

                <tr className="bg-[#F8FAFC] dark:bg-[#07152B] font-bold text-xs border-t-2 border-[#063A7A]">
                  <td className="px-5 py-3" colSpan={3}>
                    Closing Account Balance
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(statement.totalDebits, currency)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA]">
                    {formatCurrency(statement.totalCredits, currency)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-[#DC2626] dark:text-[#FCA5A5]">
                    {formatCurrency(statement.closingBalance, currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-12 text-center text-xs text-[#475569]">
          Select or register a customer to generate their Statement of Account.
        </div>
      )}
    </div>
  );
}
