import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  ClipboardCheck,
  Database,
  Download,
  RefreshCw,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import { formatCurrency } from '../lib/constraints';
import { computeDashboardAnalytics } from '../services/analyticsService';
import { exportRowsToExcel } from '../services/excelService';
import type { AuditLog, ErpDataset, ModuleKey } from '../types/erp';
import {
  HorizontalBarChart,
  InventoryMovementChart,
  MonthlyExpenseChart,
  ProductionOutputChart,
  QualityDonutChart,
} from './Charts';
import type { CrudModuleKey } from './RecordModal';
import { StatusText } from './StatusText';

type RangePreset = 'ALL' | '30D' | '90D' | 'YTD' | 'CUSTOM';

interface WidgetPrefs {
  showKpis: boolean;
  showCharts: boolean;
  showOperations: boolean;
}

const DEFAULT_WIDGET_PREFS: WidgetPrefs = {
  showKpis: true,
  showCharts: true,
  showOperations: true,
};

interface DashboardHomeProps {
  dataset: ErpDataset;
  auditLogs: AuditLog[];
  currency: string;
  companyName?: string;
  isEmptyPlant: boolean;
  seeding: boolean;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
  onSeedSampleData: () => Promise<void>;
  onNavigate: (mod: ModuleKey) => void;
  onQuickCreate: (mod: CrudModuleKey) => void;
}

export function DashboardHome({
  dataset,
  auditLogs,
  currency,
  companyName,
  isEmptyPlant,
  seeding,
  refreshing,
  onRefresh,
  onSeedSampleData,
  onNavigate,
  onQuickCreate,
}: DashboardHomeProps) {
  const [preset, setPreset] = useState<RangePreset>('ALL');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [prefs, setPrefs] = useState<WidgetPrefs>(() => {
    try {
      const raw = localStorage.getItem('erp_dashboard_widgets_v2');
      return raw ? { ...DEFAULT_WIDGET_PREFS, ...JSON.parse(raw) } : DEFAULT_WIDGET_PREFS;
    } catch {
      return DEFAULT_WIDGET_PREFS;
    }
  });

  const updatePref = (key: keyof WidgetPrefs) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('erp_dashboard_widgets_v2', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const dateFilter = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (preset === 'ALL') return undefined;
    if (preset === '30D') {
      return { dateFrom: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10), dateTo: today };
    }
    if (preset === '90D') {
      return { dateFrom: new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10), dateTo: today };
    }
    if (preset === 'YTD') {
      return { dateFrom: `${new Date().getFullYear()}-01-01`, dateTo: today };
    }
    return {
      dateFrom: customFrom || undefined,
      dateTo: customTo || undefined,
    };
  }, [preset, customFrom, customTo]);

  const analytics = useMemo(
    () => computeDashboardAnalytics(dataset, dateFilter),
    [dataset, dateFilter]
  );

  const formattedToday = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    []
  );

  const kpis: Array<{
    label: string;
    value: string;
    sub: string;
    mod: ModuleKey;
    progress?: number;
    progressTone?: 'blue' | 'teal' | 'emerald' | 'amber' | 'rose';
  }> = [
    {
      label: 'Total Production',
      value: analytics.totalProducedUnits.toLocaleString(),
      sub: `${analytics.totalPlannedUnits.toLocaleString()} units scheduled`,
      mod: 'production-overview',
    },
    {
      label: 'Target Achievement',
      value: `${analytics.planAttainmentPct}%`,
      sub: `${analytics.completedOrders} completed orders`,
      mod: 'production-orders',
      progress: Math.min(100, analytics.planAttainmentPct),
      progressTone: analytics.planAttainmentPct >= 85 ? 'emerald' : 'blue',
    },
    {
      label: 'Inventory Value',
      value: formatCurrency(analytics.totalStockValuation, currency),
      sub: `${Math.round(analytics.totalOnHandUnits).toLocaleString()} units on hand`,
      mod: 'inventory-management',
    },
    {
      label: 'Active Production Orders',
      value: analytics.inProgressOrders.toLocaleString(),
      sub: `${analytics.pendingOrders} pending · ${analytics.onHoldOrders} on hold`,
      mod: 'production-orders',
    },
    {
      label: 'First Pass Yield',
      value: analytics.totalInspections > 0 ? `${analytics.fpyPct}%` : '—',
      sub: `${analytics.qcPassCount} pass · ${analytics.qcFailCount} fail batches`,
      mod: 'quality-control',
      progress: analytics.totalInspections > 0 ? analytics.fpyPct : undefined,
      progressTone: analytics.fpyPct >= 95 ? 'emerald' : analytics.fpyPct >= 85 ? 'amber' : 'rose',
    },
    {
      label: 'Machine Availability',
      value: `${analytics.machineAvailabilityPct}%`,
      sub: `${analytics.activeMachines} of ${analytics.totalMachines} active · ${analytics.maintenanceAlertCount} alerts`,
      mod: 'machines',
      progress: analytics.totalMachines > 0 ? analytics.machineAvailabilityPct : undefined,
      progressTone: analytics.maintenanceAlertCount > 0 ? 'amber' : 'teal',
    },
    {
      label: 'Total Expenses',
      value: formatCurrency(analytics.totalOperatingExpenses, currency),
      sub: `${formatCurrency(analytics.pendingExpenses, currency)} awaiting approval`,
      mod: 'expenses',
    },
    {
      label: 'Low Stock Alerts',
      value: (analytics.lowStockCount + analytics.criticalStockCount).toLocaleString(),
      sub: `${analytics.criticalStockCount} critical · ${analytics.lowStockCount} reorder`,
      mod: 'inventory-management',
    },
  ];

  const statusToneMap: Record<string, 'blue' | 'teal' | 'emerald' | 'amber' | 'rose'> = {
    Completed: 'blue',
    'In Progress': 'teal',
    Pending: 'amber',
    'On Hold': 'amber',
    Cancelled: 'rose',
  };

  const barBg: Record<string, string> = {
    blue: 'bg-[#1D4ED8]',
    teal: 'bg-[#0F2D5C]',
    emerald: 'bg-[#1D4ED8]',
    amber: 'bg-[#D49A1A]',
    rose: 'bg-[#F06262]',
  };

  const watchItems = analytics.stockSummaries.filter((s) => s.health !== 'HEALTHY').slice(0, 5);
  const watchMachines = analytics.machineUtilization
    .filter((m) => m.maintenanceAlert === 'OVERDUE' || m.maintenanceAlert === 'DUE_SOON')
    .slice(0, 5);

  const recentFeed = useMemo(() => {
    if (auditLogs.length > 0) {
      return auditLogs.slice(0, 5).map((l) => ({
        id: l.id,
        title: `${l.action} · ${l.entityType}`,
        detail: l.summary,
        meta: `${l.actorName} · ${l.createdAt ? l.createdAt.toDate().toLocaleDateString() : 'Today'}`,
      }));
    }
    return dataset.inventoryTransactions.slice(0, 5).map((tx) => ({
      id: tx.id,
      title: `${tx.transactionType} ${tx.quantity} ${tx.unit} · ${tx.itemName}`,
      detail: `${tx.referenceType}${tx.referenceId ? ` · ${tx.referenceId}` : ''}`,
      meta: tx.transactionDate,
    }));
  }, [auditLogs, dataset.inventoryTransactions]);

  const handleExportSummary = () => {
    exportRowsToExcel(
      'Executive Summary',
      'Executive_KPI_Summary',
      kpis.map((k) => ({
        Metric: k.label,
        Value: k.value,
        Context: k.sub,
      }))
    );
  };

  return (
    <div className="space-y-6">
      {/* Executive Workspace Header */}
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.04)] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#5B6B84] dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Calendar className="w-3.5 h-3.5 text-[#D49A1A]" />
              {formattedToday}
            </span>
            <span>·</span>
            <span>{analytics.inProgressOrders} active work orders</span>
            <span>·</span>
            <span className={analytics.anomalies.length > 0 ? 'text-[#D94848] dark:text-[#FCA5A5] font-medium' : ''}>
              {analytics.anomalies.length} operational alerts
            </span>
          </div>
          <h2 className="font-display text-xl font-bold text-[#0F2442] dark:text-white tracking-tight">
            {companyName || 'Plant Operations'} — Executive Overview
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Range Filter Selector */}
          <div className="inline-flex items-center bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md p-0.5 text-xs">
            {(['ALL', '30D', '90D', 'YTD', 'CUSTOM'] as RangePreset[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreset(key)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  preset === key
                    ? 'bg-[#1D4ED8] text-white shadow-xs font-semibold'
                    : 'text-[#5B6B84] dark:text-slate-400 hover:text-[#0F2442] dark:hover:text-white'
                }`}
              >
                {key === 'ALL' ? 'All Time' : key}
              </button>
            ))}
          </div>

          {preset === 'CUSTOM' && (
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="px-2 py-1 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md font-mono text-xs"
              />
              <span className="text-[#5B6B84]">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="px-2 py-1 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md font-mono text-xs"
              />
            </div>
          )}

          <button
            type="button"
            disabled={refreshing}
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2442] dark:text-slate-200 border border-[#DCE5F2] dark:border-[#1E3356] hover:bg-[#F6F8FC] dark:hover:bg-[#162947] rounded-md whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA] ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExportSummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2442] dark:text-slate-200 border border-[#DCE5F2] dark:border-[#1E3356] hover:bg-[#FEF9E7] dark:hover:bg-[#162947] rounded-md whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#D49A1A]" />
            Export Summary
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2442] dark:text-slate-200 border border-[#DCE5F2] dark:border-[#1E3356] hover:bg-[#F6F8FC] dark:hover:bg-[#162947] rounded-md whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
              Widgets
            </button>

            {customizeOpen && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-lg shadow-xl p-3 space-y-2 z-40">
                <div className="text-[11px] font-semibold text-[#5B6B84] dark:text-slate-400">
                  Dashboard Sections
                </div>
                {(
                  [
                    { key: 'showKpis', label: '8 Executive KPIs' },
                    { key: 'showCharts', label: 'Analytics Charts (6)' },
                    { key: 'showOperations', label: 'Operational Lists (6)' },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between text-xs text-[#0F2442] dark:text-slate-200 py-1 cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={prefs[item.key]}
                      onChange={() => updatePref(item.key)}
                      className="rounded border-[#DCE5F2] text-[#1D4ED8]"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Onboarding Empty State */}
      {isEmptyPlant && (
        <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,45,92,0.04)]">
          <div className="space-y-1 max-w-2xl">
            <h3 className="text-base font-semibold text-[#0F2442] dark:text-white">
              Initialize Your Manufacturing Workspace
            </h3>
            <p className="text-sm text-[#5B6B84] dark:text-slate-400">
              Add machines, catalog SKUs, and production orders manually, or load a sample manufacturing plant dataset to inspect real BOM deductions, perpetual inventory math, QC Pareto, and forecasting.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={onSeedSampleData}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4 text-[#F3C64F]" />
            {seeding ? 'Loading Sample Plant...' : 'Load Sample Plant Data'}
          </button>
        </div>
      )}

      {/* 8 Executive KPI Cards */}
      {prefs.showKpis && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {kpis.map((k) => (
            <button
              key={k.label}
              type="button"
              onClick={() => onNavigate(k.mod)}
              className="group text-left bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] rounded-xl p-4 transition-colors shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#5B6B84] dark:text-slate-400 truncate">
                  {k.label}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#DCE5F2] dark:text-[#1E3356] group-hover:text-[#1D4ED8] shrink-0" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-[#0F2442] dark:text-white truncate">
                {k.value}
              </div>
              {k.progress !== undefined && (
                <div className="h-1.5 w-full bg-[#F6F8FC] dark:bg-[#162947] rounded-xs overflow-hidden">
                  <div
                    className={`h-full rounded-xs ${barBg[k.progressTone || 'blue']}`}
                    style={{ width: `${Math.max(3, Math.min(100, k.progress))}%` }}
                  />
                </div>
              )}
              <div className="text-[11px] text-[#5B6B84] dark:text-slate-400 truncate">
                {k.sub}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* 6 Real-Data Charts (3 rows x 2 cols) */}
      {prefs.showCharts && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Chart 1: Production Output Planned vs Actual */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                  Production Output: Target vs Actual
                </h3>
                <p className="text-xs text-[#5B6B84] dark:text-slate-400">
                  Monthly produced units compared to scheduled plan
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('production-overview')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                Overview <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <ProductionOutputChart data={analytics.productionTrendMonthly} />
          </section>

          {/* Chart 2: Orders by Execution Status */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                  Production Orders by Status
                </h3>
                <p className="text-xs text-[#5B6B84] dark:text-slate-400">
                  {analytics.totalProductionOrders} orders in selected period
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('production-orders')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                All orders <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <HorizontalBarChart
              items={analytics.productionByStatus.map((row) => ({
                label: row.status,
                value: row.count,
                tone: statusToneMap[row.status] || 'blue',
              }))}
              emptyLabel="No production orders recorded"
            />
          </section>

          {/* Chart 3: Inventory Movement Trend */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                  Inventory Movement Trend
                </h3>
                <p className="text-xs text-[#5B6B84] dark:text-slate-400">
                  Monthly IN receipts vs OUT material issues
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory-management')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                Stock overview <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <InventoryMovementChart data={analytics.inventoryMovementsMonthly} />
          </section>

          {/* Chart 4: Quality & Defect Yield */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                  Quality &amp; Defect Yield
                </h3>
                <p className="text-xs text-[#5B6B84] dark:text-slate-400">
                  {analytics.defectRatePct}% unit defect rate across {analytics.totalInspections} inspections
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                Pareto <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <QualityDonutChart
              fpyPct={analytics.fpyPct}
              passCount={analytics.qcPassCount}
              failCount={analytics.qcFailCount}
            />
          </section>

          {/* Chart 5: Machine Utilization */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                  Machine Capacity Utilization
                </h3>
                <p className="text-xs text-[#5B6B84] dark:text-slate-400">
                  Produced output against rated daily equipment capacity
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('machines')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                Machines <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {analytics.machineUtilization.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#5B6B84] dark:text-slate-400">
                No shop-floor equipment registered yet.
              </div>
            ) : (
              <div className="space-y-3">
                {analytics.machineUtilization.slice(0, 5).map((m) => (
                  <div key={m.machine.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-3">
                      <span className="font-medium text-[#0F2442] dark:text-slate-200 truncate">
                        {m.machine.machineName}
                      </span>
                      <span className="font-mono tabular-nums text-[#5B6B84] dark:text-slate-400 shrink-0">
                        <strong className="text-[#0F2442] dark:text-slate-100">{m.utilizationPct}%</strong> · {m.totalProduced.toLocaleString()} units
                      </span>
                    </div>
                    <div className="h-2 bg-[#F6F8FC] dark:bg-[#162947] rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-[#1D4ED8] dark:bg-[#3B82F6] rounded-xs"
                        style={{ width: `${Math.max(4, Math.min(100, m.utilizationPct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Chart 6: Expense Trends */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                  Operating Expense Trend
                </h3>
                <p className="text-xs text-[#5B6B84] dark:text-slate-400">
                  Chronological approved/paid vs pending expenses
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('financial-reports')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                Financials <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <MonthlyExpenseChart data={analytics.monthlyExpensesAsc} currency={currency} />
          </section>
        </div>
      )}

      {/* 6 Bottom Operational Panels */}
      {prefs.showOperations && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {/* 1. Recent Production Orders */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                Recent Production Orders
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('production-orders')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
              >
                View all
              </button>
            </div>
            {analytics.recentOrders.length === 0 ? (
              <p className="text-xs text-[#5B6B84] py-8 text-center">No production orders yet.</p>
            ) : (
              <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {analytics.recentOrders.slice(0, 5).map((po) => (
                  <div key={po.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-[#0F2442] dark:text-slate-100 truncate">
                        {po.poId} — {po.productName}
                      </div>
                      <div className="text-[#5B6B84] dark:text-slate-400 font-mono">
                        {po.actualQty}/{po.plannedQty} · {po.startDate || '—'}
                      </div>
                    </div>
                    <StatusText value={po.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. Low Stock Items */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                Low Stock &amp; Reorder Items
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('inventory-management')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
              >
                Manage stock
              </button>
            </div>
            {watchItems.length === 0 ? (
              <p className="text-xs text-[#5B6B84] py-8 text-center">
                All catalog items are above reorder thresholds.
              </p>
            ) : (
              <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {watchItems.map((s) => (
                  <div key={s.item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-[#0F2442] dark:text-slate-100 truncate">
                        {s.item.itemName}
                      </div>
                      <div className="text-[#5B6B84] dark:text-slate-400">
                        Reorder at {s.item.reorderLevel} {s.item.unit}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono tabular-nums font-semibold text-[#0F2442] dark:text-slate-100">
                        {s.onHand.toFixed(1)} {s.item.unit}
                      </div>
                      <StatusText value={s.health} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Machines Requiring Maintenance */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                Machines Requiring Service
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('maintenance-history')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
              >
                Service log
              </button>
            </div>
            {watchMachines.length === 0 ? (
              <p className="text-xs text-[#5B6B84] py-8 text-center">
                No overdue or upcoming service within 7 days.
              </p>
            ) : (
              <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {watchMachines.map((m) => (
                  <div key={m.machine.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex items-center gap-2">
                      <Wrench className="w-3.5 h-3.5 text-[#D49A1A] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F2442] dark:text-slate-100 truncate">
                          {m.machine.machineName}
                        </div>
                        <div className="text-[#5B6B84] dark:text-slate-400">
                          Due {m.machine.nextMaintenance} · {m.machine.location}
                        </div>
                      </div>
                    </div>
                    <StatusText value={m.maintenanceAlert === 'OVERDUE' ? 'Overdue' : 'Due Soon'} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Pending Quality Inspections */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                Pending Quality Inspections
              </h3>
              <button
                type="button"
                onClick={() => onQuickCreate('quality-control')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
              >
                Log QC
              </button>
            </div>
            {analytics.pendingQcOrders.length === 0 ? (
              <p className="text-xs text-[#5B6B84] py-8 text-center">
                All active/completed production batches have QC logs.
              </p>
            ) : (
              <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {analytics.pendingQcOrders.slice(0, 5).map((po) => (
                  <div key={po.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex items-center gap-2">
                      <ClipboardCheck className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F2442] dark:text-slate-100 truncate">
                          {po.poId} — {po.productName}
                        </div>
                        <div className="text-[#5B6B84] dark:text-slate-400">
                          Batch {po.batchNo || 'N/A'} · {po.actualQty || po.plannedQty} units
                        </div>
                      </div>
                    </div>
                    <StatusText value={po.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Recent Activity Feed */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                Recent Plant Activity
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
              >
                Ledger
              </button>
            </div>
            {recentFeed.length === 0 ? (
              <p className="text-xs text-[#5B6B84] py-8 text-center">No recent activity logged yet.</p>
            ) : (
              <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {recentFeed.map((ev) => (
                  <div key={ev.id} className="py-2.5 space-y-0.5 text-xs">
                    <div className="font-medium text-[#0F2442] dark:text-slate-100 truncate">
                      {ev.title}
                    </div>
                    <div className="text-[#5B6B84] dark:text-slate-400 truncate">{ev.detail}</div>
                    <div className="text-[11px] font-mono text-[#5B6B84]">{ev.meta}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 6. Operational Alerts & Anomalies */}
          <section className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,45,92,0.03)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
                Operational Alerts
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
              >
                Intelligence
              </button>
            </div>
            {analytics.anomalies.length === 0 ? (
              <p className="text-xs text-[#5B6B84] py-8 text-center">
                No statistical spikes or threshold anomalies detected.
              </p>
            ) : (
              <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
                {analytics.anomalies.slice(0, 5).map((a) => (
                  <div key={a.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0 flex items-start gap-2">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                          a.severity === 'critical' ? 'text-[#F06262]' : 'text-[#D49A1A]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F2442] dark:text-slate-100 truncate">
                          {a.title}
                        </div>
                        <div className="text-[#5B6B84] dark:text-slate-400 line-clamp-2">
                          {a.detail}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-[#0F2442] dark:text-slate-200 shrink-0">
                      {a.metric}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
