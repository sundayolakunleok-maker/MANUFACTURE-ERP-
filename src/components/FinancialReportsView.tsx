import { useMemo, useState } from 'react';
import { Download, Printer, RotateCcw } from 'lucide-react';
import { formatCurrency } from '../lib/constraints';
import { computeDashboardAnalytics } from '../services/analyticsService';
import { exportRowsToExcel } from '../services/excelService';
import type { ErpDataset } from '../types/erp';
import { HorizontalBarChart, MonthlyExpenseChart } from './Charts';

export function FinancialReportsView({
  dataset,
  currency,
}: {
  dataset: ErpDataset;
  currency: string;
}) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const analytics = useMemo(
    () =>
      computeDashboardAnalytics(dataset, {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
    [dataset, dateFrom, dateTo]
  );

  const combinedSpend =
    analytics.totalPurchasesSpend +
    analytics.totalOperatingExpenses +
    analytics.totalMaintenanceCost;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-[#5B6B84]">Reporting Period:</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-2.5 py-1.5 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md font-mono"
          />
          <span className="text-[#5B6B84]">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-2.5 py-1.5 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md font-mono"
          />
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#5B6B84] hover:bg-[#F6F8FC]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2442] dark:text-slate-200 border border-[#DCE5F2] dark:border-[#1E3356] hover:bg-[#F6F8FC] dark:hover:bg-[#162947] rounded-md"
          >
            <Printer className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Print Statement
          </button>
          <button
            type="button"
            onClick={() =>
              exportRowsToExcel(
                'Financial Summary',
                'Financial_Summary',
                analytics.expenseByCategory.map((c) => ({
                  Category: c.category,
                  Entries: c.count,
                  Total_Amount: Number(c.amount.toFixed(2)),
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
          >
            <Download className="w-3.5 h-3.5 text-[#F3C64F]" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Financial KPI Summary */}
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#DCE5F2] dark:divide-[#1E3356]">
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84]">Total Committed Outflow</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0F2442] dark:text-white">
            {formatCurrency(combinedSpend, currency)}
          </div>
          <div className="text-[11px] text-[#5B6B84]">Procurement + OpEx + Maintenance</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84]">Procurement Spend</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-[#60A5FA]">
            {formatCurrency(analytics.totalPurchasesSpend, currency)}
          </div>
          <div className="text-[11px] text-[#5B6B84]">
            {analytics.totalPurchasesCount} POs · {analytics.unreceivedPurchasesCount} awaiting receipt
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84]">Operating Expenses</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0F2442] dark:text-white">
            {formatCurrency(analytics.totalOperatingExpenses, currency)}
          </div>
          <div className="text-[11px] text-[#B47B09] dark:text-[#F3C64F]">
            {formatCurrency(analytics.pendingExpenses, currency)} pending approval
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84]">Maintenance Spend</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#B47B09] dark:text-[#F3C64F]">
            {formatCurrency(analytics.totalMaintenanceCost, currency)}
          </div>
          <div className="text-[11px] text-[#5B6B84]">Equipment service &amp; calibration</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
            Monthly Operating Expense Trend
          </h3>
          <MonthlyExpenseChart data={analytics.monthlyExpensesAsc} currency={currency} />
        </section>

        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
            Expense Breakdown by Category
          </h3>
          <HorizontalBarChart
            items={analytics.expenseByCategory.slice(0, 7).map((c) => ({
              label: c.category,
              value: Math.round(c.amount),
              tone: 'blue',
            }))}
            emptyLabel="No expenses recorded in this period"
          />
        </section>
      </div>

      {/* Vendor Spend Table */}
      <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DCE5F2] dark:border-[#1E3356] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
            Procurement Spend by Supplier
          </h3>
          <span className="text-xs font-mono text-[#5B6B84]">
            {analytics.supplierPerformance.length} active vendors
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F6F8FC] dark:bg-[#0A1526] border-b border-[#DCE5F2] dark:border-[#1E3356] text-[11px] text-[#5B6B84]">
                <th className="px-4 py-2.5 font-semibold">Supplier</th>
                <th className="px-4 py-2.5 font-semibold">Company</th>
                <th className="px-4 py-2.5 font-semibold text-right">Purchase Orders</th>
                <th className="px-4 py-2.5 font-semibold text-right">Received</th>
                <th className="px-4 py-2.5 font-semibold text-right">Total Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
              {analytics.supplierPerformance.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-[#5B6B84]">
                    No procurement orders in the selected period.
                  </td>
                </tr>
              ) : (
                analytics.supplierPerformance.map((sup) => (
                  <tr key={sup.supplierName} className="h-10">
                    <td className="px-4 py-2 font-medium text-[#0F2442] dark:text-slate-100">
                      {sup.supplierName}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#5B6B84]">{sup.company}</td>
                    <td className="px-4 py-2 text-right font-mono">{sup.ordersCount}</td>
                    <td className="px-4 py-2 text-right font-mono text-[#1D4ED8] dark:text-[#60A5FA] font-semibold">
                      {sup.receivedCount}/{sup.ordersCount}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-semibold">
                      {formatCurrency(sup.totalSpend, currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
