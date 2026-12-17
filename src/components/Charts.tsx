import { useState } from 'react';
import { formatCurrency } from '../lib/constraints';
import type { MonthlyMovementRow, MonthlyProductionRow } from '../services/analyticsService';
import type { DefectParetoRow } from '../types/erp';

export function HorizontalBarChart({
  items,
  emptyLabel = 'No records yet',
}: {
  items: Array<{ label: string; value: number; tone?: 'blue' | 'teal' | 'emerald' | 'amber' | 'rose' }>;
  emptyLabel?: string;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  if (!items.length) {
    return (
      <div className="py-10 text-center text-xs text-[#475569] dark:text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  const total = Math.max(items.reduce((acc, i) => acc + i.value, 0), 1);
  const max = Math.max(...items.map((i) => i.value), 1);

  const barColors: Record<string, string> = {
    blue: 'bg-[#0A4DA2] dark:bg-[#3B82F6]',
    teal: 'bg-[#00B4D8] dark:bg-[#00B4D8]',
    emerald: 'bg-[#0A4DA2] dark:bg-[#3B82F6]',
    amber: 'bg-[#D4AF37] dark:bg-[#F9E2AF]',
    rose: 'bg-[#F06262] dark:bg-[#F87171]',
  };

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const widthPct = Math.max(4, Math.round((item.value / max) * 100));
        const sharePct = Math.round((item.value / total) * 100);
        const dim = hovered !== null && hovered !== item.label;
        return (
          <div
            key={item.label}
            onMouseEnter={() => setHovered(item.label)}
            onMouseLeave={() => setHovered(null)}
            className={`space-y-1.5 transition-opacity duration-150 ${dim ? 'opacity-50' : 'opacity-100'}`}
          >
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-[#0F172A] dark:text-slate-300 truncate">
                {item.label}
              </span>
              <span className="font-mono tabular-nums text-[#0F172A] dark:text-slate-100 shrink-0">
                <span className="font-semibold">{item.value.toLocaleString()}</span>
                <span className="text-[#475569] dark:text-slate-400"> · {sharePct}%</span>
              </span>
            </div>
            <div className="h-2 bg-[#F8FAFC] dark:bg-[#13294B] rounded-xs overflow-hidden">
              <div
                className={`h-full rounded-xs transition-all duration-300 ${barColors[item.tone || 'blue']}`}
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ProductionOutputChart({ data }: { data: MonthlyProductionRow[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="py-12 text-center text-xs text-[#475569] dark:text-slate-400">
        No dated production orders in the selected period
      </div>
    );
  }

  const maxVal = Math.max(...data.flatMap((d) => [d.planned, d.actual]), 1);
  const active = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs pb-2 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
        <div className="flex items-center gap-4 text-[#475569] dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#D4AF37] dark:bg-[#F9E2AF] inline-block" />
            Planned Target
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0A4DA2] dark:bg-[#3B82F6] inline-block" />
            Actual Output
          </span>
        </div>
        {active && (
          <div className="font-mono tabular-nums text-[#0F172A] dark:text-slate-200 flex items-center gap-2">
            <span className="text-[#475569] dark:text-slate-400">{active.month}</span>
            <span className="font-semibold">
              {active.actual.toLocaleString()} / {active.planned.toLocaleString()}
            </span>
          </div>
        )}
      </div>

      <div className="relative h-44 pt-2">
        <div className="absolute inset-x-0 top-2 bottom-6 flex flex-col justify-between pointer-events-none">
          <div className="border-t border-dashed border-[#E2E8F0] dark:border-[#1E3A5F]" />
          <div className="border-t border-dashed border-[#E2E8F0] dark:border-[#1E3A5F]" />
          <div className="border-t border-[#E2E8F0] dark:border-[#1E3A5F]" />
        </div>

        <div className="relative z-10 grid grid-flow-col auto-cols-fr gap-2.5 items-end h-full">
          {data.map((row, idx) => {
            const pPct = Math.max(row.planned > 0 ? 4 : 0, Math.round((row.planned / maxVal) * 100));
            const aPct = Math.max(row.actual > 0 ? 4 : 0, Math.round((row.actual / maxVal) * 100));
            const isSelected = active?.month === row.month;
            return (
              <button
                key={row.month}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setHoveredIdx(idx)}
                className="flex flex-col items-center justify-end h-full focus:outline-none"
              >
                <div className="w-full max-w-12 h-32 flex items-end justify-center gap-1">
                  <div
                    className="w-1/2 bg-[#D4AF37] dark:bg-[#F9E2AF] rounded-t-xs transition-all"
                    style={{ height: `${pPct}%` }}
                  />
                  <div
                    className="w-1/2 bg-[#0A4DA2] dark:bg-[#3B82F6] rounded-t-xs transition-all"
                    style={{ height: `${aPct}%` }}
                  />
                </div>
                <span
                  className={`mt-1.5 text-[11px] font-mono tabular-nums truncate max-w-full ${
                    isSelected
                      ? 'font-semibold text-[#0F172A] dark:text-slate-100'
                      : 'text-[#475569] dark:text-slate-400'
                  }`}
                >
                  {row.month.slice(2)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function InventoryMovementChart({ data }: { data: MonthlyMovementRow[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="py-12 text-center text-xs text-[#475569] dark:text-slate-400">
        No inventory movements in the selected period
      </div>
    );
  }

  const maxVal = Math.max(...data.flatMap((d) => [d.inQty, d.outQty]), 1);
  const active = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs pb-2 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
        <div className="flex items-center gap-4 text-[#475569] dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0A4DA2] inline-block" />
            Stock IN
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#D4AF37] inline-block" />
            Stock OUT
          </span>
        </div>
        {active && (
          <div className="font-mono tabular-nums text-[#0F172A] dark:text-slate-200 flex items-center gap-2">
            <span className="text-[#475569] dark:text-slate-400">{active.month}</span>
            <span className="font-semibold text-[#0A4DA2] dark:text-[#60A5FA]">+{active.inQty.toLocaleString()}</span>
            <span className="font-semibold text-[#B8860B] dark:text-[#F9E2AF]">-{active.outQty.toLocaleString()}</span>
          </div>
        )}
      </div>

      <div className="relative h-44 pt-2">
        <div className="absolute inset-x-0 top-2 bottom-6 flex flex-col justify-between pointer-events-none">
          <div className="border-t border-dashed border-[#E2E8F0] dark:border-[#1E3A5F]" />
          <div className="border-t border-dashed border-[#E2E8F0] dark:border-[#1E3A5F]" />
          <div className="border-t border-[#E2E8F0] dark:border-[#1E3A5F]" />
        </div>

        <div className="relative z-10 grid grid-flow-col auto-cols-fr gap-2.5 items-end h-full">
          {data.map((row, idx) => {
            const inPct = Math.max(row.inQty > 0 ? 4 : 0, Math.round((row.inQty / maxVal) * 100));
            const outPct = Math.max(row.outQty > 0 ? 4 : 0, Math.round((row.outQty / maxVal) * 100));
            const isSelected = active?.month === row.month;
            return (
              <button
                key={row.month}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setHoveredIdx(idx)}
                className="flex flex-col items-center justify-end h-full focus:outline-none"
              >
                <div className="w-full max-w-12 h-32 flex items-end justify-center gap-1">
                  <div
                    className="w-1/2 bg-[#0A4DA2] dark:bg-[#3B82F6] rounded-t-xs transition-all"
                    style={{ height: `${inPct}%` }}
                  />
                  <div
                    className="w-1/2 bg-[#D4AF37] dark:bg-[#F9E2AF] rounded-t-xs transition-all"
                    style={{ height: `${outPct}%` }}
                  />
                </div>
                <span
                  className={`mt-1.5 text-[11px] font-mono tabular-nums truncate max-w-full ${
                    isSelected
                      ? 'font-semibold text-[#0F172A] dark:text-slate-100'
                      : 'text-[#475569] dark:text-slate-400'
                  }`}
                >
                  {row.month.slice(2)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function MonthlyExpenseChart({
  data,
  currency,
}: {
  data: Array<{ month: string; paidApproved: number; pending: number; total: number }>;
  currency: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="py-12 text-center text-xs text-[#475569] dark:text-slate-400">
        No expense records available in the selected period
      </div>
    );
  }

  const maxTotal = Math.max(...data.map((d) => d.total), 1);
  const active = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs pb-2 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
        <div className="flex items-center gap-4 text-[#475569] dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0A4DA2] inline-block" />
            Paid / Approved
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#D4AF37] inline-block" />
            Pending
          </span>
        </div>
        {active && (
          <div className="font-mono tabular-nums text-[#0F172A] dark:text-slate-300 flex items-center gap-2">
            <span className="text-[#475569]">{active.month}</span>
            <span className="font-semibold text-[#0F172A] dark:text-slate-100">
              {formatCurrency(active.total, currency)}
            </span>
          </div>
        )}
      </div>

      <div className="relative h-44 pt-2">
        <div className="absolute inset-x-0 top-2 bottom-6 flex flex-col justify-between pointer-events-none">
          <div className="border-t border-dashed border-[#E2E8F0] dark:border-[#1E3A5F]" />
          <div className="border-t border-dashed border-[#E2E8F0] dark:border-[#1E3A5F]" />
          <div className="border-t border-[#E2E8F0] dark:border-[#1E3A5F]" />
        </div>

        <div className="relative z-10 grid grid-flow-col auto-cols-fr gap-2.5 items-end h-full">
          {data.map((row, idx) => {
            const paidPct = Math.round((row.paidApproved / maxTotal) * 100);
            const pendingPct = Math.round((row.pending / maxTotal) * 100);
            const isSelected = active?.month === row.month;
            return (
              <button
                key={row.month}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setHoveredIdx(idx)}
                className="group flex flex-col items-center justify-end h-full focus:outline-none"
              >
                <div
                  className={`w-full max-w-11 flex flex-col justify-end h-32 rounded-t-xs overflow-hidden transition-colors ${
                    isSelected
                      ? 'bg-[#E3F2FD] dark:bg-[#0A4DA2]/60'
                      : 'bg-[#F8FAFC] dark:bg-[#13294B]/50'
                  }`}
                >
                  {pendingPct > 0 && (
                    <div
                      className="w-full bg-[#D4AF37] transition-opacity"
                      style={{ height: `${pendingPct}%` }}
                    />
                  )}
                  {paidPct > 0 && (
                    <div
                      className="w-full bg-[#0A4DA2] transition-opacity"
                      style={{ height: `${paidPct}%` }}
                    />
                  )}
                </div>
                <span
                  className={`mt-1.5 text-[11px] font-mono tabular-nums truncate max-w-full ${
                    isSelected
                      ? 'font-semibold text-[#0F172A] dark:text-slate-100'
                      : 'text-[#475569] dark:text-slate-400'
                  }`}
                >
                  {row.month.slice(2)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function QualityDonutChart({
  fpyPct,
  passCount,
  failCount,
}: {
  fpyPct: number;
  passCount: number;
  failCount: number;
}) {
  const total = passCount + failCount;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const passFraction = total > 0 ? passCount / total : 1;
  const passDash = passFraction * circumference;
  const defectRate = total > 0 ? Math.round((100 - fpyPct) * 10) / 10 : 0;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-6 py-1">
      <div className="relative w-32 h-32 shrink-0 mx-auto sm:mx-0">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r="64"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="2 4"
            className="text-[#E2E8F0] dark:text-[#1E3A5F]"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="14"
            className="text-[#F06262]/25 dark:text-[#F87171]/30"
          />
          {total > 0 && (
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="14"
              strokeDasharray={`${passDash} ${circumference}`}
              strokeLinecap="butt"
              className="text-[#0A4DA2] dark:text-[#3B82F6] transition-all duration-300"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
            {total > 0 ? `${fpyPct}%` : '—'}
          </span>
          <span className="text-[10px] text-[#475569] dark:text-slate-400">
            First Pass Yield
          </span>
        </div>
      </div>

      <div className="flex-1 divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
        <div className="flex items-center justify-between py-2">
          <span className="text-[#475569] dark:text-slate-400">Passed Batches</span>
          <span className="font-mono tabular-nums font-semibold text-[#0A4DA2] dark:text-[#60A5FA]">
            {passCount}
          </span>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-[#475569] dark:text-slate-400">Failed Batches</span>
          <span className="font-mono tabular-nums font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
            {failCount}
          </span>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-[#475569] dark:text-slate-400">Unit Defect Rate</span>
          <span className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-slate-100">
            {total > 0 ? `${defectRate}%` : '—'}
          </span>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-[#475569] dark:text-slate-400">Total Inspections</span>
          <span className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-slate-100">
            {total}
          </span>
        </div>
      </div>
    </div>
  );
}

export function DefectParetoChart({ rows }: { rows: DefectParetoRow[] }) {
  if (!rows.length) {
    return (
      <div className="py-10 text-center text-xs text-[#475569] dark:text-slate-400">
        No defect records logged yet
      </div>
    );
  }

  const maxQty = Math.max(...rows.map((r) => r.defectiveQty), 1);

  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const widthPct = Math.max(6, Math.round((row.defectiveQty / maxQty) * 100));
        const isVitalFew = row.cumulativePct <= 80;
        return (
          <div key={row.defectType} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-3">
              <span className="font-medium text-[#0F172A] dark:text-slate-200 truncate">
                {row.defectType}
              </span>
              <span className="font-mono tabular-nums text-[#475569] dark:text-slate-400 shrink-0">
                <strong className="text-[#0F172A] dark:text-slate-100">{row.defectiveQty}</strong> units · {row.sharePct}% · cum {row.cumulativePct}%
              </span>
            </div>
            <div className="relative h-2 bg-[#F8FAFC] dark:bg-[#13294B] rounded-xs overflow-hidden">
              <div
                className={`h-full rounded-xs ${
                  isVitalFew ? 'bg-[#F06262]' : 'bg-[#D4AF37]'
                }`}
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
