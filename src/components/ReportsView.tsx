import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { formatCurrency } from '../lib/constraints';
import { exportRowsToExcel } from '../services/excelService';
import type { ErpDataset } from '../types/erp';

export type ReportTemplateType =
  | 'Production Summary'
  | 'Inventory Report'
  | 'Purchase Report'
  | 'QC Report'
  | 'Expense Report'
  | 'Maintenance Report'
  | 'Machine Utilization Report'
  | 'Customer Sales Report'
  | 'Customer Debtors Report';

export type ReportsMode =
  | 'operational-reports'
  | 'inventory-reports'
  | 'production-reports'
  | 'quality-reports'
  | 'export-centre';

interface SavedFilter {
  id: string;
  name: string;
  reportType: ReportTemplateType;
  dateFrom: string;
  dateTo: string;
}

const DEFAULT_TEMPLATE_BY_MODE: Record<ReportsMode, ReportTemplateType> = {
  'operational-reports': 'Maintenance Report',
  'inventory-reports': 'Inventory Report',
  'production-reports': 'Production Summary',
  'quality-reports': 'QC Report',
  'export-centre': 'Production Summary',
};

export function ReportsView({
  dataset,
  currency,
  mode = 'operational-reports',
  onBackupJson,
}: {
  dataset: ErpDataset;
  currency: string;
  mode?: ReportsMode;
  onBackupJson?: () => void;
}) {
  const [reportType, setReportType] = useState<ReportTemplateType>(
    DEFAULT_TEMPLATE_BY_MODE[mode]
  );
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [presetName, setPresetName] = useState('');

  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>(() => {
    try {
      const raw = localStorage.getItem('erp_saved_report_filters_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    setReportType(DEFAULT_TEMPLATE_BY_MODE[mode]);
  }, [mode]);

  const persistFilters = (next: SavedFilter[]) => {
    setSavedFilters(next);
    try {
      localStorage.setItem('erp_saved_report_filters_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const rows = useMemo(() => {
    const inRange = (d: string) => {
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    };

    switch (reportType) {
      case 'Production Summary':
        return dataset.productionOrders
          .filter((r) => inRange(r.startDate || ''))
          .map((r) => ({
            PO_ID: r.poId,
            Product: r.productName,
            Batch: r.batchNo || '—',
            Start_Date: r.startDate || '—',
            End_Date: r.endDate || '—',
            Machine: r.machineName || '—',
            Operator: r.operatorName || '—',
            Planned_Qty: r.plannedQty,
            Actual_Qty: r.actualQty,
            Status: r.status,
          }));
      case 'Inventory Report':
        return dataset.inventoryTransactions
          .filter((r) => inRange(r.transactionDate || ''))
          .map((r) => ({
            Date: r.transactionDate,
            Item: r.itemName,
            Type: r.transactionType,
            Quantity: r.quantity,
            Unit: r.unit,
            Reference: `${r.referenceType}${r.referenceId ? ` · ${r.referenceId}` : ''}`,
            Remark: r.remark || '—',
          }));
      case 'Purchase Report':
        return dataset.purchases
          .filter((r) => inRange(r.deliveryDate || ''))
          .map((r) => ({
            PO_Number: r.poNumber,
            Supplier: r.supplierName,
            Item: r.itemName,
            Quantity: r.quantity,
            Unit_Price: r.unitPrice,
            Total_Cost: r.totalCost,
            Delivery_Date: r.deliveryDate || '—',
            Received: r.receivedToInventory ? 'Yes' : 'No',
          }));
      case 'QC Report':
        return dataset.qualityControl
          .filter((r) => inRange(r.inspectionDate || ''))
          .map((r) => ({
            Order_ID: r.orderId,
            Batch: r.batchNo || '—',
            Inspection_Date: r.inspectionDate,
            Inspector: r.inspectorName || '—',
            Defect_Type: r.defectType || '—',
            Checked: r.qtyChecked,
            Defective: r.qtyDefective,
            Status: r.qcStatus,
          }));
      case 'Expense Report':
        return dataset.expenses
          .filter((r) => inRange(r.date || ''))
          .map((r) => ({
            Date: r.date,
            Category: r.category,
            Department: r.department || '—',
            Vendor: r.vendor || '—',
            Amount: r.amount,
            Method: r.paymentMethod || '—',
            Approved_By: r.approvedBy || '—',
            Status: r.status,
          }));
      case 'Maintenance Report':
        return dataset.maintenanceLogs
          .filter((r) => inRange(r.maintenanceDate || ''))
          .map((r) => ({
            Service_Date: r.maintenanceDate,
            Machine: r.machineName,
            Service_Type: r.maintenanceType,
            Technician: r.technicianName || '—',
            Cost: r.cost,
            Next_Scheduled: r.nextScheduledDate || '—',
            Notes: r.notes || '—',
          }));
      case 'Machine Utilization Report':
        return dataset.machines.map((m) => {
          const orders = dataset.productionOrders.filter(
            (po) => po.machineId === m.id || po.machineName === m.machineName
          );
          const actualUnits = orders.reduce((acc, o) => acc + (o.actualQty || 0), 0);
          return {
            Machine_Code: m.machineId,
            Machine_Name: m.machineName,
            Location: m.location,
            Capacity_Per_Day: m.capacityPerDay,
            Orders_Count: orders.length,
            Produced_Units: actualUnits,
            Status: m.status,
            Next_Service: m.nextMaintenance || 'Unscheduled',
          };
        });
      case 'Customer Sales Report':
        return dataset.salesOrders
          .filter((r) => inRange(r.saleDate || ''))
          .map((s) => ({
            Invoice_No: s.invoiceNo,
            Date: s.saleDate,
            Customer_ID: s.customerCode,
            Customer: s.customerName,
            Transaction_Type: s.transactionType,
            Grand_Total: s.grandTotal,
            Confirmed_Paid: s.amountPaid,
            Outstanding: s.outstandingAmount,
            Payment_Status: s.paymentStatus,
          }));
      case 'Customer Debtors Report':
        return dataset.customers
          .filter((c) => c.outstandingBalance > 0)
          .map((c) => ({
            Customer_ID: c.customerCode,
            Customer: c.name,
            Category: c.category,
            Credit_Limit: c.creditLimit,
            Total_Purchases: c.totalPurchases,
            Confirmed_Paid: c.totalPaid,
            Outstanding_Balance: c.outstandingBalance,
            Status: c.status,
          }));
    }
  }, [reportType, dateFrom, dateTo, dataset]);

  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];

  const summaryNote = useMemo(() => {
    if (!rows.length) return '0 matching rows';
    if (reportType === 'Expense Report') {
      const sum = (rows as Array<{ Amount: number }>).reduce((a, b) => a + (b.Amount || 0), 0);
      return `${rows.length} rows · Total ${formatCurrency(sum, currency)}`;
    }
    if (reportType === 'Purchase Report') {
      const sum = (rows as Array<{ Total_Cost: number }>).reduce(
        (a, b) => a + (b.Total_Cost || 0),
        0
      );
      return `${rows.length} rows · Total ${formatCurrency(sum, currency)}`;
    }
    if (reportType === 'Maintenance Report') {
      const sum = (rows as Array<{ Cost: number }>).reduce((a, b) => a + (b.Cost || 0), 0);
      return `${rows.length} rows · Total ${formatCurrency(sum, currency)}`;
    }
    return `${rows.length} matching rows`;
  }, [rows, reportType, currency]);

  const exportAllModules = [
    {
      label: 'Production Orders',
      count: dataset.productionOrders.length,
      onExport: () =>
        exportRowsToExcel(
          'Production Orders',
          'Production_Orders',
          dataset.productionOrders.map((r) => ({
            PO_ID: r.poId,
            Product: r.productName,
            Batch: r.batchNo,
            Start_Date: r.startDate,
            End_Date: r.endDate,
            Machine: r.machineName,
            Operator: r.operatorName,
            Planned_Qty: r.plannedQty,
            Actual_Qty: r.actualQty,
            Status: r.status,
          }))
        ),
    },
    {
      label: 'Inventory Ledger',
      count: dataset.inventoryTransactions.length,
      onExport: () =>
        exportRowsToExcel(
          'Inventory Ledger',
          'Inventory_Ledger',
          dataset.inventoryTransactions.map((r) => ({
            Date: r.transactionDate,
            Item: r.itemName,
            Type: r.transactionType,
            Quantity: r.quantity,
            Unit: r.unit,
            Reference: `${r.referenceType} ${r.referenceId}`.trim(),
          }))
        ),
    },
    {
      label: 'Items Catalog',
      count: dataset.items.length,
      onExport: () =>
        exportRowsToExcel(
          'Items Catalog',
          'Items_Catalog',
          dataset.items.map((r) => ({
            SKU: r.sku,
            Name: r.itemName,
            Type: r.itemType,
            Unit: r.unit,
            Reorder_Level: r.reorderLevel,
            Standard_Cost: r.standardCost,
          }))
        ),
    },
    {
      label: 'Quality Inspections',
      count: dataset.qualityControl.length,
      onExport: () =>
        exportRowsToExcel(
          'Quality Control',
          'Quality_Control',
          dataset.qualityControl.map((r) => ({
            Order_ID: r.orderId,
            Batch: r.batchNo,
            Date: r.inspectionDate,
            Inspector: r.inspectorName,
            Defect_Type: r.defectType,
            Checked: r.qtyChecked,
            Defective: r.qtyDefective,
            Status: r.qcStatus,
          }))
        ),
    },
    {
      label: 'Purchases',
      count: dataset.purchases.length,
      onExport: () =>
        exportRowsToExcel(
          'Purchases',
          'Purchases',
          dataset.purchases.map((r) => ({
            PO_Number: r.poNumber,
            Supplier: r.supplierName,
            Item: r.itemName,
            Quantity: r.quantity,
            Total_Cost: r.totalCost,
            Delivery_Date: r.deliveryDate,
            Received: r.receivedToInventory ? 'Yes' : 'No',
          }))
        ),
    },
    {
      label: 'Operating Expenses',
      count: dataset.expenses.length,
      onExport: () =>
        exportRowsToExcel(
          'Expenses',
          'Expenses',
          dataset.expenses.map((r) => ({
            Date: r.date,
            Category: r.category,
            Department: r.department,
            Vendor: r.vendor,
            Amount: r.amount,
            Status: r.status,
          }))
        ),
    },
    {
      label: 'Machine Maintenance',
      count: dataset.maintenanceLogs.length,
      onExport: () =>
        exportRowsToExcel(
          'Maintenance Logs',
          'Maintenance_Logs',
          dataset.maintenanceLogs.map((r) => ({
            Date: r.maintenanceDate,
            Machine: r.machineName,
            Type: r.maintenanceType,
            Technician: r.technicianName,
            Cost: r.cost,
            Next_Due: r.nextScheduledDate,
          }))
        ),
    },
    {
      label: 'Employees & Suppliers',
      count: dataset.employees.length + dataset.suppliers.length,
      onExport: () =>
        exportRowsToExcel(
          'Employees',
          'Employees_Directory',
          dataset.employees.map((r) => ({
            Name: r.name,
            Role: r.role,
            Shift: r.shiftTime,
            Department: r.department,
          }))
        ),
    },
    {
      label: 'Customers & Sales Ledger',
      count: dataset.customers.length + dataset.salesOrders.length,
      onExport: () =>
        exportRowsToExcel(
          'Sales Orders',
          'Customer_Sales_Orders',
          dataset.salesOrders.map((s) => ({
            Invoice_No: s.invoiceNo,
            Date: s.saleDate,
            Customer: s.customerName,
            Grand_Total: s.grandTotal,
            Amount_Paid: s.amountPaid,
            Outstanding: s.outstandingAmount,
            Payment_Status: s.paymentStatus,
            Release_Status: s.releaseStatus,
          }))
        ),
    },
    {
      label: 'Approval Workflow History',
      count: dataset.approvalAuditLogs.length,
      onExport: () =>
        exportRowsToExcel(
          'Approval History',
          'Approval_Workflow_Logs',
          dataset.approvalAuditLogs.map((a) => ({
            Reference: a.requestRef,
            Type: a.requestType,
            Action: a.action,
            Actor: a.actorName,
            Role: a.actorRole,
            Amount: a.amount,
            Comment: a.comment,
          }))
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {mode === 'export-centre' && (
        <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">
                Enterprise Export Centre
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Generate standalone Excel workbooks by module or download a complete JSON workspace archive.
              </p>
            </div>
            {onBackupJson && (
              <button
                type="button"
                onClick={onBackupJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#063A7A] hover:bg-[#0A4DA2] rounded-md"
              >
                <Download className="w-3.5 h-3.5 text-[#F9E2AF]" />
                Download Full JSON Snapshot
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {exportAllModules.map((mod) => (
              <button
                key={mod.label}
                type="button"
                disabled={mod.count === 0}
                onClick={mod.onExport}
                className="text-left p-3.5 bg-[#F8FAFC] dark:bg-[#07152B] hover:bg-[#FFFDF5] dark:hover:bg-[#13294B] disabled:opacity-50 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg flex items-center justify-between gap-2 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                    {mod.label}
                  </div>
                  <div className="text-[11px] font-mono text-[#475569]">
                    {mod.count.toLocaleString()} records
                  </div>
                </div>
                <Download className="w-4 h-4 text-[#0A4DA2] dark:text-[#60A5FA] shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Report Filter & Saved Presets */}
      <div className="no-print bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-400 mb-1.5">
              Report Template
            </label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportTemplateType)}
              className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
            >
              <option value="Production Summary">Production Summary</option>
              <option value="Inventory Report">Inventory Report</option>
              <option value="Purchase Report">Purchase Report</option>
              <option value="QC Report">QC Report</option>
              <option value="Expense Report">Expense Report</option>
              <option value="Maintenance Report">Maintenance Report</option>
              <option value="Machine Utilization Report">Machine Utilization Report</option>
              <option value="Customer Sales Report">Customer Sales Report</option>
              <option value="Customer Debtors Report">Customer Debtors Report</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-400 mb-1.5">
              Business Date From
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-400 mb-1.5">
              Business Date To
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md text-[#0F172A] dark:text-slate-100"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#13294B] rounded-md whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-[#0A4DA2]" />
              Print
            </button>
            <button
              type="button"
              disabled={!rows.length}
              onClick={() => exportRowsToExcel(reportType, reportType, rows)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] disabled:opacity-50 rounded-md whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#F9E2AF]" />
              Export Excel
            </button>
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#475569] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md hover:bg-[#F8FAFC]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Save Filter View */}
        <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E3A5F] flex flex-wrap items-center justify-between gap-3">
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!presetName.trim()) return;
              const next: SavedFilter = {
                id: String(Date.now()),
                name: presetName.trim(),
                reportType,
                dateFrom,
                dateTo,
              };
              persistFilters([next, ...savedFilters].slice(0, 8));
              setPresetName('');
            }}
          >
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Save current filter view..."
              className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            />
            <button
              type="submit"
              disabled={!presetName.trim()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B8860B] dark:text-[#F9E2AF] border border-[#D4AF37]/40 hover:bg-[#FFFDF5] dark:hover:bg-[#D4AF37]/15 disabled:opacity-50 rounded-md"
            >
              <Bookmark className="w-3 h-3" />
              Save View
            </button>
          </form>

          {savedFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {savedFilters.map((f) => (
                <div
                  key={f.id}
                  className="inline-flex items-center gap-1 bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md px-2 py-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setReportType(f.reportType);
                      setDateFrom(f.dateFrom);
                      setDateTo(f.dateTo);
                    }}
                    className="font-medium text-[#0F172A] dark:text-slate-200 hover:text-[#0A4DA2]"
                  >
                    {f.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => persistFilters(savedFilters.filter((x) => x.id !== f.id))}
                    className="text-[#475569] hover:text-[#DC2626]"
                    title="Delete saved filter"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Report Data Table */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,45,92,0.03)]">
        <div className="px-5 py-3 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-white">
            <FileSpreadsheet className="w-4 h-4 text-[#0A4DA2]" />
            <span>{reportType}</span>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#475569] dark:text-slate-400">
            {summaryNote}
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="py-14 text-center text-xs text-[#475569] dark:text-slate-400">
            No records fall within the selected date range for {reportType}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-slate-400">
                  {headers.map((h) => (
                    <th key={h} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                      {h.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
                {rows.map((row, idx) => (
                  <tr key={idx} className="h-10">
                    {headers.map((h) => {
                      const val = (row as Record<string, unknown>)[h];
                      const isNum = typeof val === 'number';
                      return (
                        <td
                          key={h}
                          className={`px-4 py-2 whitespace-nowrap ${
                            isNum ? 'font-mono tabular-nums' : ''
                          } text-[#0F172A] dark:text-slate-200`}
                        >
                          {String(val ?? '—')}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
