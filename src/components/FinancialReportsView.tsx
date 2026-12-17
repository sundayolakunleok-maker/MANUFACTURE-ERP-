import { useMemo, useState } from 'react';
import { Download, Printer, RotateCcw } from 'lucide-react';
import { formatCurrency } from '../lib/constraints';
import { computeCustomerFinancialReports } from '../lib/salesCalculations';
import { computeDashboardAnalytics } from '../services/analyticsService';
import { exportRowsToExcel } from '../services/excelService';
import type { ErpDataset } from '../types/erp';
import { HorizontalBarChart, MonthlyExpenseChart } from './Charts';

type CustomerReportTab =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'annual'
  | 'by-customer'
  | 'by-product'
  | 'debtors'
  | 'payments'
  | 'partial-invoices'
  | 'paid-invoices'
  | 'overdue'
  | 'top-customers';

const CUSTOMER_REPORT_TABS: Array<{ id: CustomerReportTab; label: string }> = [
  { id: 'daily', label: 'Daily Sales' },
  { id: 'weekly', label: 'Weekly Sales' },
  { id: 'monthly', label: 'Monthly Sales' },
  { id: 'annual', label: 'Annual Sales' },
  { id: 'by-customer', label: 'Sales by Customer' },
  { id: 'by-product', label: 'Sales by Product' },
  { id: 'debtors', label: 'Debtors & Balances' },
  { id: 'payments', label: 'Payments Received' },
  { id: 'partial-invoices', label: 'Partially Paid Invoices' },
  { id: 'paid-invoices', label: 'Fully Paid Invoices' },
  { id: 'overdue', label: 'Overdue Accounts' },
  { id: 'top-customers', label: 'Top Customers' },
];

export function FinancialReportsView({
  dataset,
  currency,
}: {
  dataset: ErpDataset;
  currency: string;
}) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [activeTab, setActiveTab] = useState<CustomerReportTab>('daily');

  const analytics = useMemo(
    () =>
      computeDashboardAnalytics(dataset, {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
    [dataset, dateFrom, dateTo]
  );

  const customerReports = useMemo(
    () => computeCustomerFinancialReports(dataset, dateFrom || '', dateTo || ''),
    [dataset, dateFrom, dateTo]
  );

  const combinedSpend =
    analytics.totalPurchasesSpend +
    analytics.totalOperatingExpenses +
    analytics.totalMaintenanceCost;

  const activeCustomerRows = useMemo((): Array<Record<string, string | number>> => {
    switch (activeTab) {
      case 'daily':
        return customerReports.dailySales.map((r) => ({
          Date: r.date,
          Orders: r.orders,
          Gross_Sales: r.grandTotal,
          Confirmed_Paid: r.paid,
          Outstanding: r.outstanding,
        }));
      case 'weekly':
        return customerReports.weeklySales.map((r) => ({
          Week: r.weekStart,
          Orders: r.orders,
          Gross_Sales: r.grandTotal,
          Confirmed_Paid: r.paid,
          Outstanding: r.outstanding,
        }));
      case 'monthly':
        return customerReports.monthlySales.map((r) => ({
          Month: r.month,
          Orders: r.orders,
          Gross_Sales: r.grandTotal,
          Confirmed_Paid: r.paid,
          Outstanding: r.outstanding,
        }));
      case 'annual':
        return customerReports.annualSales.map((r) => ({
          Year: r.year,
          Orders: r.orders,
          Gross_Sales: r.grandTotal,
          Confirmed_Paid: r.paid,
          Outstanding: r.outstanding,
        }));
      case 'by-customer':
        return customerReports.salesByCustomer.map((c) => ({
          Customer_ID: c.customerCode,
          Customer: c.customerName,
          Orders: c.orders,
          Total_Sales: c.grandTotal,
          Confirmed_Paid: c.paid,
          Outstanding_Balance: c.outstanding,
        }));
      case 'by-product':
        return customerReports.salesByProduct.map((p) => ({
          SKU: p.sku,
          Product: p.itemName,
          Qty_Sold: p.quantitySold,
          Unit: p.unit,
          Revenue: p.revenue,
        }));
      case 'debtors':
        return customerReports.customerDebtors.map((d) => ({
          Customer_ID: d.customer.customerCode,
          Customer: d.customer.name,
          Status: d.customer.status,
          Credit_Limit: d.customer.creditLimit,
          Outstanding_Debt: d.outstandingDebt,
        }));
      case 'payments':
        return customerReports.paymentsReceived.map((p) => ({
          Reference: p.paymentRef,
          Date: p.paymentDate,
          Customer: p.customerName,
          Method: p.paymentMethod,
          Invoice: p.invoiceNo || 'Account Credit',
          Amount: p.amount,
          Verified_By: p.reviewedByName || 'Executive Director',
        }));
      case 'partial-invoices':
        return customerReports.partiallyPaidInvoices.map((s) => ({
          Invoice_No: s.invoiceNo,
          Date: s.saleDate,
          Customer: s.customerName,
          Grand_Total: s.grandTotal,
          Confirmed_Paid: s.amountPaid,
          Balance_Due: s.outstandingAmount,
        }));
      case 'paid-invoices':
        return customerReports.fullyPaidInvoices.map((s) => ({
          Invoice_No: s.invoiceNo,
          Date: s.saleDate,
          Customer: s.customerName,
          Grand_Total: s.grandTotal,
          Confirmed_Paid: s.amountPaid,
          Receipt_No: s.receiptNo || '—',
        }));
      case 'overdue':
        return customerReports.overdueAccounts.map((o) => ({
          Customer_ID: o.customer.customerCode,
          Customer: o.customer.name,
          Overdue_Invoices: o.overdueInvoicesCount,
          Account_Debt: o.outstandingDebt,
          Oldest_Due_Date: o.oldestDueDate,
        }));
      case 'top-customers':
        return customerReports.topCustomers.map((t) => ({
          Customer_ID: t.customer.customerCode,
          Customer: t.customer.name,
          Orders: t.transactionCount,
          Purchase_Value: t.totalPurchases,
          Confirmed_Paid: t.totalApprovedPaid,
          Balance: t.outstandingDebt,
        }));
    }
  }, [activeTab, customerReports]);

  const activeHeaders = activeCustomerRows.length > 0 ? Object.keys(activeCustomerRows[0]) : [];
  const activeTabLabel = CUSTOMER_REPORT_TABS.find((t) => t.id === activeTab)?.label || 'Customer Report';

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-[#475569]">Reporting Period:</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md font-mono"
          />
          <span className="text-[#475569]">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md font-mono"
          />
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#475569] hover:bg-[#F8FAFC]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#13294B] rounded-md"
          >
            <Printer className="w-3.5 h-3.5 text-[#0A4DA2]" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={() =>
              exportRowsToExcel(
                activeTabLabel,
                `Customer_${activeTabLabel}`,
                activeCustomerRows.length > 0
                  ? activeCustomerRows
                  : analytics.expenseByCategory.map((c) => ({
                      Category: c.category,
                      Entries: c.count,
                      Total_Amount: Number(c.amount.toFixed(2)),
                    }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] rounded-md"
          >
            <Download className="w-3.5 h-3.5 text-[#F9E2AF]" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Customer Sales & Receivables KPI Strip */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#E2E8F0] dark:divide-[#1E3A5F]">
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569]">Total Sales Invoiced</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
            {formatCurrency(customerReports.totalSalesValue, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">
            {customerReports.fullyPaidInvoices.length} paid · {customerReports.partiallyPaidInvoices.length} partial
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569]">Confirmed Payments Received</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0A4DA2] dark:text-[#60A5FA]">
            {formatCurrency(customerReports.totalVerifiedPaymentsReceived, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">
            {customerReports.paymentsReceived.length} ED-verified receipt(s)
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569]">Total Customer Debtors</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#DC2626] dark:text-[#FCA5A5]">
            {formatCurrency(customerReports.totalDebtorsAmount, currency)}
          </div>
          <div className="text-[11px] text-[#475569]">
            {customerReports.customerDebtors.length} owing · {customerReports.overdueAccounts.length} overdue
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#475569]">Confirmed Outflow (Plant)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
            {formatCurrency(combinedSpend, currency)}
          </div>
          <div className="text-[11px] text-[#B8860B] dark:text-[#F9E2AF]">
            {formatCurrency(analytics.pendingExpenses, currency)} expenses awaiting ED approval
          </div>
        </div>
      </div>

      {/* Interactive Customer Sales, Debtors & Collections Report Explorer */}
      <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Customer Sales &amp; Receivables Reports — {activeTabLabel}
            </h3>
            <p className="text-[11px] text-[#475569]">
              Credit sales remain receivables until payments are approved and confirmed by the Executive Director.
            </p>
          </div>
          <button
            type="button"
            disabled={activeCustomerRows.length === 0}
            onClick={() => exportRowsToExcel(activeTabLabel, `Report_${activeTabLabel}`, activeCustomerRows)}
            className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0A4DA2] border border-[#0A4DA2]/40 rounded-md hover:bg-[#F0F7FF] disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export {activeTabLabel}
          </button>
        </div>

        <div className="no-print px-4 py-2.5 bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex flex-wrap gap-1.5">
          {CUSTOMER_REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#0A4DA2] text-white font-semibold'
                  : 'text-[#475569] dark:text-slate-300 hover:bg-white dark:hover:bg-[#13294B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          {activeCustomerRows.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#475569]">
              No matching records for {activeTabLabel} in this period.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-[11px] text-[#475569]">
                  {activeHeaders.map((h) => (
                    <th key={h} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                      {h.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
                {activeCustomerRows.map((row, idx) => (
                  <tr key={idx} className="h-10">
                    {activeHeaders.map((h) => {
                      const val = row[h];
                      const isMoney =
                        typeof val === 'number' &&
                        !['Orders', 'Qty_Sold', 'Overdue_Invoices'].includes(h);
                      return (
                        <td
                          key={h}
                          className={`px-4 py-2 whitespace-nowrap ${
                            typeof val === 'number' ? 'font-mono tabular-nums' : 'text-xs'
                          }`}
                        >
                          {isMoney ? formatCurrency(Number(val), currency) : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Plant Expense & Procurement Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Monthly Operating Expense Trend (Confirmed vs Pending)
          </h3>
          <MonthlyExpenseChart data={analytics.monthlyExpensesAsc} currency={currency} />
        </section>

        <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Confirmed Operating Expenses by Category
          </h3>
          <HorizontalBarChart
            items={analytics.expenseByCategory.slice(0, 7).map((c) => ({
              label: c.category,
              value: Math.round(c.amount),
              tone: 'blue',
            }))}
            emptyLabel="No approved/paid expenses recorded in this period"
          />
        </section>
      </div>

      {/* Vendor Spend Table */}
      <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Procurement Spend by Supplier
          </h3>
          <span className="text-xs font-mono text-[#475569]">
            {analytics.supplierPerformance.length} active vendors
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-[11px] text-[#475569]">
                <th className="px-4 py-2.5 font-semibold">Supplier</th>
                <th className="px-4 py-2.5 font-semibold">Company</th>
                <th className="px-4 py-2.5 font-semibold text-right">Purchase Orders</th>
                <th className="px-4 py-2.5 font-semibold text-right">Received</th>
                <th className="px-4 py-2.5 font-semibold text-right">Total Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {analytics.supplierPerformance.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-[#475569]">
                    No procurement orders in the selected period.
                  </td>
                </tr>
              ) : (
                analytics.supplierPerformance.map((sup) => (
                  <tr key={sup.supplierName} className="h-10">
                    <td className="px-4 py-2 font-medium text-[#0F172A] dark:text-slate-100">
                      {sup.supplierName}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#475569]">{sup.company}</td>
                    <td className="px-4 py-2 text-right font-mono">{sup.ordersCount}</td>
                    <td className="px-4 py-2 text-right font-mono text-[#0A4DA2] dark:text-[#60A5FA] font-semibold">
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
