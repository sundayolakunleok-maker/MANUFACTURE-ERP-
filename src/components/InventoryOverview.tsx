import { useMemo, useState } from 'react';
import { ArrowRight, Download, Plus, Search } from 'lucide-react';
import { formatCurrency } from '../lib/constraints';
import type { DashboardAnalytics } from '../services/analyticsService';
import { exportRowsToExcel } from '../services/excelService';
import type { ItemType, ModuleKey } from '../types/erp';
import { InventoryMovementChart } from './Charts';
import type { CrudModuleKey } from './RecordModal';
import { StatusText } from './StatusText';

export function InventoryOverview({
  analytics,
  currency,
  onNavigate,
  onQuickCreate,
}: {
  analytics: DashboardAnalytics;
  currency: string;
  onNavigate: (mod: ModuleKey) => void;
  onQuickCreate: (mod: CrudModuleKey) => void;
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ItemType>('ALL');
  const [healthFilter, setHealthFilter] = useState<'ALL' | 'CRITICAL' | 'LOW' | 'HEALTHY'>('ALL');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analytics.stockSummaries.filter((s) => {
      if (typeFilter !== 'ALL' && s.item.itemType !== typeFilter) return false;
      if (healthFilter !== 'ALL' && s.health !== healthFilter) return false;
      if (q) {
        const hay = `${s.item.sku} ${s.item.itemName} ${s.item.itemType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [analytics.stockSummaries, search, typeFilter, healthFilter]);

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Perpetual Stock Position &amp; Valuation
          </h2>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            Computed live from immutable IN, OUT, and cycle-count ADJUST ledger transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#13294B] rounded-md"
          >
            Ledger History <ArrowRight className="w-3.5 h-3.5 text-[#0A4DA2]" />
          </button>
          <button
            type="button"
            onClick={() =>
              exportRowsToExcel(
                'Stock Position',
                'Inventory_Stock_Position',
                rows.map((s) => ({
                  SKU: s.item.sku,
                  Item: s.item.itemName,
                  Type: s.item.itemType,
                  Unit: s.item.unit,
                  Total_IN: s.totalIn,
                  Total_OUT: s.totalOut,
                  Total_Adjust: s.totalAdjust,
                  On_Hand: s.onHand,
                  Reorder_Level: s.item.reorderLevel,
                  Days_Of_Supply: s.daysOfSupply ?? 'N/A',
                  Stock_Value: Number(s.stockValue.toFixed(2)),
                  Health: s.health,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#FFFDF5] dark:hover:bg-[#13294B] rounded-md"
          >
            <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
            Export Stock
          </button>
          <button
            type="button"
            onClick={() => onQuickCreate('inventory')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] rounded-md"
          >
            <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
            Post Movement
          </button>
        </div>
      </div>

      {/* Classification Breakdown Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {analytics.stockByType.map((grp) => (
          <button
            key={grp.type}
            type="button"
            onClick={() => setTypeFilter((prev) => (prev === grp.type ? 'ALL' : grp.type))}
            className={`text-left bg-white dark:bg-[#0D1E3A] border rounded-xl p-4 transition-colors ${
              typeFilter === grp.type
                ? 'border-[#0A4DA2] ring-1 ring-[#0A4DA2]/30'
                : 'border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#0A4DA2]/50'
            }`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#B8860B] dark:text-[#F9E2AF]">
              {grp.type} ({grp.skuCount} SKUs)
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#0F172A] dark:text-white mt-1">
              {formatCurrency(grp.value, currency)}
            </div>
            <div className="text-[11px] font-mono text-[#475569] mt-0.5">
              {Math.round(grp.units).toLocaleString()} units on hand
            </div>
          </button>
        ))}
      </div>

      {/* Movement Trend */}
      <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Monthly Warehouse Movement Volume (IN vs OUT)
          </h3>
          <span className="text-xs font-mono text-[#475569]">
            Total Value: {formatCurrency(analytics.totalStockValuation, currency)}
          </span>
        </div>
        <InventoryMovementChart data={analytics.inventoryMovementsMonthly} />
      </section>

      {/* Filter & Stock Table */}
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-56">
            <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter SKU or material name..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8FAFC] dark:bg-[#07152B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-[#07152B] rounded-md text-xs">
            {(['ALL', 'CRITICAL', 'LOW', 'HEALTHY'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setHealthFilter(st)}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  healthFilter === st
                    ? 'bg-[#0A4DA2] text-white shadow-xs'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-[11px] text-[#475569]">
                <th className="px-4 py-2.5 font-semibold">SKU</th>
                <th className="px-4 py-2.5 font-semibold">Item Name</th>
                <th className="px-4 py-2.5 font-semibold">Class</th>
                <th className="px-4 py-2.5 font-semibold text-right">IN / OUT</th>
                <th className="px-4 py-2.5 font-semibold text-right">On Hand</th>
                <th className="px-4 py-2.5 font-semibold text-right">Reorder At</th>
                <th className="px-4 py-2.5 font-semibold text-right">Runway</th>
                <th className="px-4 py-2.5 font-semibold text-right">Valuation</th>
                <th className="px-4 py-2.5 font-semibold">Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-xs text-[#475569]">
                    No inventory items match the selected filters.
                  </td>
                </tr>
              ) : (
                rows.map((s) => (
                  <tr key={s.item.id} className="h-11 hover:bg-[#F8FAFC]/60 dark:hover:bg-[#13294B]/50">
                    <td className="px-4 py-2 font-mono text-xs font-medium text-[#0F172A] dark:text-slate-100">
                      {s.item.sku}
                    </td>
                    <td className="px-4 py-2 font-medium text-[#0F172A] dark:text-slate-100">
                      {s.item.itemName}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#475569]">{s.item.itemType}</td>
                    <td className="px-4 py-2 text-right font-mono text-xs text-[#475569]">
                      +{s.totalIn.toLocaleString()} / -{s.totalOut.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-[#0F172A] dark:text-slate-100">
                      {s.onHand.toFixed(1)} {s.item.unit}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs text-[#475569]">
                      {s.item.reorderLevel} {s.item.unit}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs">
                      {s.daysOfSupply !== null ? `${s.daysOfSupply}d` : '—'}
                    </td>
                    <td className="px-4 py-2 text-right font-mono">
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
      </div>
    </div>
  );
}
