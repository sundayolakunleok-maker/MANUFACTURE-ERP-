import { useMemo, useState } from 'react';
import { AlertTriangle, Download, RotateCcw, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../lib/constraints';
import { computeDashboardAnalytics } from '../services/analyticsService';
import { exportRowsToExcel } from '../services/excelService';
import type { ErpDataset, ItemType } from '../types/erp';
import { DefectParetoChart } from './Charts';
import { StatusText } from './StatusText';

export function AnalyticsView({
  dataset,
  currency,
}: {
  dataset: ErpDataset;
  currency: string;
}) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [itemTypeFilter, setItemTypeFilter] = useState<'ALL' | ItemType>('ALL');

  const analytics = useMemo(
    () =>
      computeDashboardAnalytics(dataset, {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
    [dataset, dateFrom, dateTo]
  );

  const visibleStockSummaries = useMemo(
    () =>
      itemTypeFilter === 'ALL'
        ? analytics.stockSummaries
        : analytics.stockSummaries.filter((s) => s.item.itemType === itemTypeFilter),
    [analytics.stockSummaries, itemTypeFilter]
  );

  return (
    <div className="space-y-6">
      {/* Dimension Filter Toolbar */}
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#5B6B84] dark:text-slate-400 font-medium">Window:</span>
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
          </div>

          <select
            value={itemTypeFilter}
            onChange={(e) => setItemTypeFilter(e.target.value as 'ALL' | ItemType)}
            className="px-3 py-1.5 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md"
          >
            <option value="ALL">All Item Classifications</option>
            <option value="RAW">Raw Materials</option>
            <option value="WIP">Work In Progress</option>
            <option value="FINISHED">Finished Goods</option>
            <option value="CONSUMABLE">Consumables</option>
          </select>
        </div>

        {(dateFrom || dateTo || itemTypeFilter !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
              setItemTypeFilter('ALL');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#5B6B84] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md hover:bg-[#F6F8FC] dark:hover:bg-[#162947]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        )}
      </div>

      {/* Top Analytical KPI Summary Strip */}
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl shadow-[0_1px_2px_rgba(15,45,92,0.03)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#DCE5F2] dark:divide-[#1E3356]">
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84] dark:text-slate-400">
            Plan Attainment
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0F2442] dark:text-white">
            {analytics.planAttainmentPct}%
          </div>
          <div className="text-[11px] text-[#5B6B84]">
            {analytics.completedOrders} completed · {analytics.inProgressOrders} active
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84] dark:text-slate-400">
            First Pass Yield
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-[#60A5FA]">
            {analytics.totalInspections > 0 ? `${analytics.fpyPct}%` : '—'}
          </div>
          <div className="text-[11px] text-[#5B6B84]">
            {analytics.defectRatePct}% unit defect rate
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84] dark:text-slate-400">
            Inventory Valuation
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#0F2442] dark:text-white">
            {formatCurrency(analytics.totalStockValuation, currency)}
          </div>
          <div className="text-[11px] text-[#5B6B84]">
            {analytics.criticalStockCount} stockout · {analytics.lowStockCount} low
          </div>
        </div>
        <div className="px-5 py-4 space-y-0.5">
          <div className="text-xs font-medium text-[#5B6B84] dark:text-slate-400">
            Price Variance Flags
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#B47B09] dark:text-[#F3C64F]">
            {analytics.priceVarianceAlerts.length}
          </div>
          <div className="text-[11px] text-[#5B6B84]">
            POs &ge;10% above rolling item mean
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                Quality Control Defect Pareto (80/20)
              </h3>
              <p className="text-xs text-[#5B6B84] dark:text-slate-400">
                Defective units ranked by root category with cumulative share
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
              FPY {analytics.fpyPct}%
            </span>
          </div>
          <DefectParetoChart rows={analytics.defectPareto} />
        </section>

        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                Supplier Unit Price Variance Alerts
              </h3>
              <p className="text-xs text-[#5B6B84] dark:text-slate-400">
                Purchases exceeding rolling item average unit price by 10% or more
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#D49A1A] shrink-0" />
          </div>

          {analytics.priceVarianceAlerts.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#5B6B84] dark:text-slate-400">
              No significant supplier unit-price spikes detected.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5F2] dark:border-[#1E3356] text-[#5B6B84] dark:text-slate-400">
                    <th className="py-2 pr-3 font-semibold">PO #</th>
                    <th className="py-2 pr-3 font-semibold">Item / Supplier</th>
                    <th className="py-2 pr-3 font-semibold text-right">Avg Rate</th>
                    <th className="py-2 pr-3 font-semibold text-right">Order Rate</th>
                    <th className="py-2 font-semibold text-right">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                  {analytics.priceVarianceAlerts.map((a) => (
                    <tr key={a.purchaseId} className="h-10">
                      <td className="py-2 pr-3 font-mono text-[#0F2442] dark:text-slate-200">
                        {a.poNumber}
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-medium text-[#0F2442] dark:text-slate-100">
                          {a.itemName}
                        </div>
                        <div className="text-[#5B6B84] dark:text-slate-400">{a.supplierName}</div>
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#5B6B84] dark:text-slate-400">
                        {formatCurrency(a.baselineAvgPrice, currency)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#0F2442] dark:text-slate-100">
                        {formatCurrency(a.unitPrice, currency)}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums font-semibold text-[#D94848] dark:text-[#FCA5A5]">
                        +{a.variancePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Inventory Demand & Days of Supply Forecast */}
      <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,45,92,0.03)]">
        <div className="px-5 py-4 border-b border-[#DCE5F2] dark:border-[#1E3356] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
              Perpetual Stock &amp; 30-Day Burn Forecast
            </h3>
            <p className="text-xs text-[#5B6B84] dark:text-slate-400">
              Computed from atomic IN / OUT / ADJUST movements and 30-day consumption velocity
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              exportRowsToExcel(
                'Inventory Forecast',
                'Inventory_Forecast',
                visibleStockSummaries.map((s) => ({
                  SKU: s.item.sku,
                  Item: s.item.itemName,
                  Type: s.item.itemType,
                  Unit: s.item.unit,
                  Total_IN: s.totalIn,
                  Total_OUT: s.totalOut,
                  On_Hand: s.onHand,
                  Reorder_Level: s.item.reorderLevel,
                  Avg_Daily_Usage_30d: Number(s.avgDailyUsage30d.toFixed(2)),
                  Days_Of_Supply: s.daysOfSupply ?? 'N/A',
                  Valuation: Number(s.stockValue.toFixed(2)),
                  Health: s.health,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2442] dark:text-slate-200 border border-[#DCE5F2] dark:border-[#1E3356] hover:bg-[#FEF9E7] dark:hover:bg-[#162947] rounded-md whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#D49A1A]" />
            Export Forecast
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F6F8FC] dark:bg-[#0A1526] border-b border-[#DCE5F2] dark:border-[#1E3356] text-[11px] text-[#5B6B84] dark:text-slate-400">
                <th className="px-4 py-2.5 font-semibold">SKU / Item</th>
                <th className="px-4 py-2.5 font-semibold">Type</th>
                <th className="px-4 py-2.5 font-semibold text-right">On Hand</th>
                <th className="px-4 py-2.5 font-semibold text-right">Reorder At</th>
                <th className="px-4 py-2.5 font-semibold text-right">30d Avg/Day</th>
                <th className="px-4 py-2.5 font-semibold text-right">Runway</th>
                <th className="px-4 py-2.5 font-semibold text-right">Valuation</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
              {visibleStockSummaries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-[#5B6B84]">
                    No catalog items match your filter.
                  </td>
                </tr>
              ) : (
                visibleStockSummaries.map((s) => (
                  <tr key={s.item.id} className="h-11 hover:bg-[#F6F8FC]/60 dark:hover:bg-[#162947]/50">
                    <td className="px-4 py-2">
                      <div className="font-medium text-[#0F2442] dark:text-slate-100">
                        {s.item.itemName}
                      </div>
                      <div className="text-xs font-mono text-[#5B6B84]">{s.item.sku}</div>
                    </td>
                    <td className="px-4 py-2 text-xs text-[#5B6B84] dark:text-slate-400">
                      {s.item.itemType}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold text-[#0F2442] dark:text-slate-100">
                      {s.onHand.toFixed(1)} {s.item.unit}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-[#5B6B84] dark:text-slate-400">
                      {s.item.reorderLevel} {s.item.unit}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-[#5B6B84] dark:text-slate-400">
                      {s.avgDailyUsage30d.toFixed(2)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-[#0F2442] dark:text-slate-100">
                      {s.daysOfSupply !== null ? `${s.daysOfSupply}d` : '—'}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-[#0F2442] dark:text-slate-100">
                      {formatCurrency(s.stockValue, currency)}
                    </td>
                    <td className="px-4 py-2">
                      <StatusText value={s.health} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Machine Utilization & Supplier Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,45,92,0.03)]">
          <div className="px-5 py-4 border-b border-[#DCE5F2] dark:border-[#1E3356]">
            <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
              Machine Capacity &amp; Service Schedule
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F6F8FC] dark:bg-[#0A1526] border-b border-[#DCE5F2] dark:border-[#1E3356] text-[#5B6B84]">
                  <th className="px-4 py-2.5 font-semibold">Machine</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Produced</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Utilization</th>
                  <th className="px-4 py-2.5 font-semibold">Service Alert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {analytics.machineUtilization.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-xs text-[#5B6B84]">
                      No machines registered yet.
                    </td>
                  </tr>
                ) : (
                  analytics.machineUtilization.map((m) => (
                    <tr key={m.machine.id} className="h-10">
                      <td className="px-4 py-2">
                        <div className="font-medium text-[#0F2442] dark:text-slate-100">
                          {m.machine.machineName}
                        </div>
                        <div className="font-mono text-[#5B6B84]">{m.machine.location}</div>
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {m.totalProduced.toLocaleString()}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold">
                        {m.utilizationPct}%
                      </td>
                      <td className="px-4 py-2">
                        <StatusText value={m.maintenanceAlert.replace('_', ' ')} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,45,92,0.03)]">
          <div className="px-5 py-4 border-b border-[#DCE5F2] dark:border-[#1E3356]">
            <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
              Supplier Spend &amp; Receipt Fulfillment
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F6F8FC] dark:bg-[#0A1526] border-b border-[#DCE5F2] dark:border-[#1E3356] text-[#5B6B84]">
                  <th className="px-4 py-2.5 font-semibold">Supplier</th>
                  <th className="px-4 py-2.5 font-semibold text-right">POs</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Received</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {analytics.supplierPerformance.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-xs text-[#5B6B84]">
                      No purchase orders recorded in selected period.
                    </td>
                  </tr>
                ) : (
                  analytics.supplierPerformance.map((sup) => (
                    <tr key={sup.supplierName} className="h-10">
                      <td className="px-4 py-2">
                        <div className="font-medium text-[#0F2442] dark:text-slate-100">
                          {sup.supplierName}
                        </div>
                        <div className="text-[#5B6B84]">{sup.company}</div>
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {sup.ordersCount}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-[#1D4ED8] dark:text-[#60A5FA] font-semibold">
                        {sup.receivedCount}/{sup.ordersCount}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums font-semibold">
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

      {/* Statistical Anomalies */}
      {analytics.anomalies.length > 0 && (
        <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D49A1A]" />
            <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
              All Detected Statistical &amp; Threshold Anomalies
            </h3>
          </div>
          <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
            {analytics.anomalies.map((a) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-semibold text-[#0F2442] dark:text-slate-100">
                    {a.domain}: {a.title}
                  </span>
                  <span className="text-[#5B6B84] dark:text-slate-400"> — {a.detail}</span>
                </div>
                <span className="font-mono tabular-nums font-semibold text-[#0F2442] dark:text-slate-100 shrink-0">
                  {a.metric}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
