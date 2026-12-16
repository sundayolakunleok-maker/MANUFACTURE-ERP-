import { useMemo, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { computeDashboardAnalytics } from '../services/analyticsService';
import type { ErpDataset, ModuleKey } from '../types/erp';
import { HorizontalBarChart, ProductionOutputChart } from './Charts';
import type { CrudModuleKey } from './RecordModal';
import { StatusText } from './StatusText';

export function ProductionOverview({
  dataset,
  onNavigate,
  onQuickCreate,
}: {
  dataset: ErpDataset;
  onNavigate: (mod: ModuleKey) => void;
  onQuickCreate: (mod: CrudModuleKey) => void;
}) {
  const [machineFilter, setMachineFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filteredDataset = useMemo<ErpDataset>(() => {
    const orders = dataset.productionOrders.filter((po) => {
      if (machineFilter !== 'ALL' && po.machineName !== machineFilter) return false;
      if (statusFilter !== 'ALL' && po.status !== statusFilter) return false;
      return true;
    });
    return { ...dataset, productionOrders: orders };
  }, [dataset, machineFilter, statusFilter]);

  const analytics = useMemo(
    () => computeDashboardAnalytics(filteredDataset),
    [filteredDataset]
  );

  const machineOptions = useMemo(
    () =>
      Array.from(new Set(dataset.machines.map((m) => m.machineName).filter(Boolean))).sort(),
    [dataset.machines]
  );

  const statusToneMap: Record<string, 'blue' | 'teal' | 'emerald' | 'amber' | 'rose'> = {
    Completed: 'blue',
    'In Progress': 'teal',
    Pending: 'amber',
    'On Hold': 'amber',
    Cancelled: 'rose',
  };

  return (
    <div className="space-y-6">
      {/* Header & Shop Floor Filters */}
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
          >
            <option value="ALL">All Machines</option>
            {machineOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100"
          >
            <option value="ALL">All Execution Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="On Hold">On Hold</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('bom')}
            className="px-3 py-1.5 text-xs font-medium text-[#0F2442] dark:text-slate-200 border border-[#DCE5F2] dark:border-[#1E3356] hover:bg-[#FEF9E7] dark:hover:bg-[#162947] rounded-md"
          >
            Manage BOMs
          </button>
          <button
            type="button"
            onClick={() => onQuickCreate('production-orders')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
          >
            <Plus className="w-3.5 h-3.5 text-[#F3C64F]" />
            Schedule Batch
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#DCE5F2] dark:divide-[#1E3356]">
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84] dark:text-slate-400">
            Filtered Batches
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0F2442] dark:text-white">
            {analytics.totalProductionOrders.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#5B6B84]">
            {analytics.inProgressOrders} running · {analytics.pendingOrders} queued
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84] dark:text-slate-400">
            Produced vs Planned
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0F2442] dark:text-white">
            {analytics.totalProducedUnits.toLocaleString()} / {analytics.totalPlannedUnits.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#5B6B84]">Total unit volume</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84] dark:text-slate-400">
            Schedule Attainment
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-[#60A5FA]">
            {analytics.planAttainmentPct}%
          </div>
          <div className="text-[11px] text-[#5B6B84]">{analytics.completedOrders} completed batches</div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84] dark:text-slate-400">
            Awaiting QC Sign-off
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#B47B09] dark:text-[#F3C64F]">
            {analytics.pendingQcOrders.length}
          </div>
          <div className="text-[11px] text-[#5B6B84]">Active/completed without QC log</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
            Monthly Planned vs Actual Output
          </h3>
          <ProductionOutputChart data={analytics.productionTrendMonthly} />
        </section>

        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
            Work Order Pipeline Breakdown
          </h3>
          <HorizontalBarChart
            items={analytics.productionByStatus.map((row) => ({
              label: row.status,
              value: row.count,
              tone: statusToneMap[row.status] || 'blue',
            }))}
            emptyLabel="No work orders match your filters"
          />
        </section>
      </div>

      {/* Operator Productivity & Machine Throughput */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE5F2] dark:border-[#1E3356] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
              Operator Output &amp; Attainment
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('employees')}
              className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
            >
              Operators <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F6F8FC] dark:bg-[#0A1526] border-b border-[#DCE5F2] dark:border-[#1E3356] text-[#5B6B84]">
                  <th className="px-4 py-2.5 font-semibold">Operator</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Orders</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actual Units</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Attainment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {analytics.operatorWorkload.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[#5B6B84]">
                      No operator production assignments yet.
                    </td>
                  </tr>
                ) : (
                  analytics.operatorWorkload.map((op) => (
                    <tr key={op.operatorName} className="h-10">
                      <td className="px-4 py-2 font-medium text-[#0F2442] dark:text-slate-100">
                        {op.operatorName}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {op.completedCount}/{op.ordersCount}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold">
                        {op.actualUnits.toLocaleString()}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-[#1D4ED8] dark:text-[#60A5FA] font-semibold">
                        {op.attainmentPct}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE5F2] dark:border-[#1E3356] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
              Active &amp; Recent Production Schedule
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('production-orders')}
              className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
            >
              Order ledger <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F6F8FC] dark:bg-[#0A1526] border-b border-[#DCE5F2] dark:border-[#1E3356] text-[#5B6B84]">
                  <th className="px-4 py-2.5 font-semibold">PO #</th>
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Output</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {analytics.recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[#5B6B84]">
                      No batches match your filter.
                    </td>
                  </tr>
                ) : (
                  analytics.recentOrders.map((po) => (
                    <tr key={po.id} className="h-10">
                      <td className="px-4 py-2 font-mono font-semibold text-[#0F2442] dark:text-slate-100">
                        {po.poId}
                      </td>
                      <td className="px-4 py-2">
                        <div className="font-medium text-[#0F2442] dark:text-slate-100">
                          {po.productName}
                        </div>
                        <div className="text-[#5B6B84]">{po.machineName || 'Unassigned'}</div>
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {po.actualQty.toLocaleString()} / {po.plannedQty.toLocaleString()}
                      </td>
                      <td className="px-4 py-2">
                        <StatusText value={po.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
