import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { ReactNode } from 'react';

export interface ColumnDef<T> {
  key: string;
  label: string;
  align?: 'left' | 'right';
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
}

export interface TableSummaryMetric {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'emerald' | 'amber' | 'rose';
}

interface DataTableProps<T extends { id: string }> {
  rows: T[];
  columns: ColumnDef<T>[];
  loading?: boolean;
  summaryMetrics?: TableSummaryMetric[];
  searchPlaceholder?: string;
  searchFilter: (row: T, term: string) => boolean;
  dateExtractor?: (row: T) => string;
  statusExtractor?: (row: T) => string;
  statusOptions?: string[];
  emptyTitle: string;
  emptyDescription: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onRowClick?: (row: T) => void;
  rowActions?: (row: T) => ReactNode;
  onBulkExport?: (selectedRows: T[]) => void;
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  loading = false,
  summaryMetrics,
  searchPlaceholder = 'Search records...',
  searchFilter,
  dateExtractor,
  statusExtractor,
  statusOptions,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  onRowClick,
  rowActions,
  onBulkExport,
}: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (term && !searchFilter(row, term)) return false;
      if (statusExtractor && statusFilter !== 'ALL' && statusExtractor(row) !== statusFilter) {
        return false;
      }
      if (dateExtractor && (dateFrom || dateTo)) {
        const d = dateExtractor(row) || '';
        if (dateFrom && d < dateFrom) return false;
        if (dateTo && d > dateTo) return false;
      }
      return true;
    });
  }, [rows, search, searchFilter, statusExtractor, statusFilter, dateExtractor, dateFrom, dateTo]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    const getter = col.sortValue;
    return [...filtered].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      let cmp = 0;
      if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortDir, columns]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows =
    pageSize === 0 ? sorted : sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleSelected =
    visibleRows.length > 0 && visibleRows.every((r) => selectedIds.has(r.id));

  const toggleAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const r of visibleRows) next.delete(r.id);
      } else {
        for (const r of visibleRows) next.add(r.id);
      }
      return next;
    });
  };

  const selectedRows = useMemo(
    () => rows.filter((r) => selectedIds.has(r.id)),
    [rows, selectedIds]
  );

  const hasFilters = Boolean(search || dateFrom || dateTo || statusFilter !== 'ALL');

  const toneClasses: Record<string, string> = {
    default: 'text-[#0F2442] dark:text-white',
    emerald: 'text-[#1D4ED8] dark:text-[#60A5FA]',
    amber: 'text-[#B47B09] dark:text-[#F3C64F]',
    rose: 'text-[#D94848] dark:text-[#FCA5A5]',
  };

  return (
    <div className="space-y-4">
      {summaryMetrics && summaryMetrics.length > 0 && (
        <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl shadow-[0_1px_2px_rgba(15,45,92,0.03)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#DCE5F2] dark:divide-[#1E3356]">
          {summaryMetrics.map((m) => (
            <div key={m.label} className="px-5 py-3.5 space-y-0.5">
              <div className="text-xs font-medium text-[#5B6B84] dark:text-slate-400 truncate">
                {m.label}
              </div>
              <div
                className={`text-lg font-bold font-mono tabular-nums truncate ${
                  toneClasses[m.tone || 'default']
                }`}
              >
                {m.value}
              </div>
              {m.hint && (
                <div className="text-[11px] text-[#5B6B84] dark:text-slate-400 truncate">
                  {m.hint}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl p-3 flex flex-wrap items-center gap-3 shadow-[0_1px_2px_rgba(15,45,92,0.03)]">
        <div className="relative flex-1 min-w-56">
          <Search className="w-4 h-4 text-[#5B6B84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-100 placeholder:text-[#5B6B84] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
          />
        </div>

        {statusOptions && statusOptions.length > 0 && statusExtractor && (
          <div className="flex items-center gap-1 p-1 bg-[#F6F8FC] dark:bg-[#0A1526] rounded-md overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === 'ALL'
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-[#5B6B84] dark:text-slate-400 hover:text-[#0F2442] dark:hover:text-white'
              }`}
            >
              All
            </button>
            {statusOptions.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'text-[#5B6B84] dark:text-slate-400 hover:text-[#0F2442] dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}

        {dateExtractor && (
          <div className="flex items-center gap-2 text-xs">
            <input
              type="date"
              aria-label="Filter from date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-200 font-mono"
            />
            <span className="text-[#5B6B84]">to</span>
            <input
              type="date"
              aria-label="Filter to date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded-md text-[#0F2442] dark:text-slate-200 font-mono"
            />
          </div>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setDateFrom('');
              setDateTo('');
              setStatusFilter('ALL');
              setPage(1);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#5B6B84] dark:text-slate-300 border border-[#DCE5F2] dark:border-[#1E3356] rounded-md hover:bg-[#F6F8FC] dark:hover:bg-[#162947] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Main Grid Container */}
      <div className="bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,45,92,0.03)]">
        <div className="px-4 py-2.5 border-b border-[#DCE5F2] dark:border-[#1E3356] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B6B84] dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums">
              Showing {visibleRows.length} of {sorted.length} matching ({rows.length} total)
            </span>
            {onBulkExport && selectedRows.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onBulkExport(selectedRows)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded"
                >
                  <Download className="w-3 h-3 text-[#F3C64F]" />
                  Export {selectedRows.length} Selected
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="text-[11px] text-[#5B6B84] hover:underline"
                >
                  Clear selection
                </button>
              </div>
            )}
          </div>
          {onRowClick && sorted.length > 0 && (
            <span className="hidden sm:inline text-[11px] text-[#5B6B84] dark:text-slate-400">
              Click any row to inspect full record details
            </span>
          )}
        </div>

        {loading ? (
          <div className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-11 px-4 flex items-center gap-4">
                <div className="h-3.5 bg-[#F6F8FC] dark:bg-[#162947] rounded w-1/4" />
                <div className="h-3.5 bg-[#F6F8FC] dark:bg-[#162947] rounded w-1/3" />
                <div className="h-3.5 bg-[#F6F8FC] dark:bg-[#162947] rounded w-1/6 ml-auto" />
              </div>
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <h3 className="text-sm font-semibold text-[#0F2442] dark:text-white">
              {hasFilters ? 'No matching records' : emptyTitle}
            </h3>
            <p className="text-xs text-[#5B6B84] dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              {hasFilters
                ? 'Adjust your search term, date window, or status filter to view records.'
                : emptyDescription}
            </p>
            {!hasFilters && emptyActionLabel && onEmptyAction && (
              <button
                type="button"
                onClick={onEmptyAction}
                className="inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
              >
                {emptyActionLabel}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F6F8FC] dark:bg-[#0A1526] border-b border-[#DCE5F2] dark:border-[#1E3356]">
                    {onBulkExport && (
                      <th className="pl-4 pr-2 py-2.5 w-8">
                        <input
                          type="checkbox"
                          aria-label="Select all visible rows"
                          checked={allVisibleSelected}
                          onChange={toggleAllVisible}
                          className="rounded border-[#DCE5F2] text-[#1D4ED8]"
                        />
                      </th>
                    )}
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        className={`px-4 py-2.5 text-[11px] font-semibold tracking-wide text-[#5B6B84] dark:text-slate-400 whitespace-nowrap ${
                          col.align === 'right' ? 'text-right' : 'text-left'
                        }`}
                      >
                        {col.sortValue ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(col.key)}
                            className="inline-flex items-center gap-1 hover:text-[#0F2442] dark:hover:text-white"
                          >
                            <span>{col.label}</span>
                            {sortKey === col.key ? (
                              sortDir === 'asc' ? (
                                <ArrowUp className="w-3 h-3 text-[#1D4ED8] dark:text-[#60A5FA]" />
                              ) : (
                                <ArrowDown className="w-3 h-3 text-[#1D4ED8] dark:text-[#60A5FA]" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-35" />
                            )}
                          </button>
                        ) : (
                          col.label
                        )}
                      </th>
                    ))}
                    {rowActions && (
                      <th className="px-4 py-2.5 text-[11px] font-semibold tracking-wide text-[#5B6B84] dark:text-slate-400 text-right whitespace-nowrap">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE5F2] dark:divide-[#1E3356] text-sm">
                  {visibleRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => onRowClick?.(row)}
                      className={`h-11 transition-colors ${
                        onRowClick
                          ? 'cursor-pointer hover:bg-[#EFF6FF]/60 dark:hover:bg-[#162947]'
                          : 'hover:bg-[#F6F8FC]/70 dark:hover:bg-[#162947]/60'
                      }`}
                    >
                      {onBulkExport && (
                        <td
                          className="pl-4 pr-2 py-2 w-8"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label="Select row"
                            checked={selectedIds.has(row.id)}
                            onChange={() => toggleRow(row.id)}
                            className="rounded border-[#DCE5F2] text-[#1D4ED8]"
                          />
                        </td>
                      )}
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-2 text-[#0F2442] dark:text-slate-200 whitespace-nowrap max-w-64 truncate ${
                            col.align === 'right' ? 'text-right font-mono tabular-nums' : ''
                          }`}
                        >
                          {col.render(row)}
                        </td>
                      ))}
                      {rowActions && (
                        <td
                          className="px-4 py-2 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {rowActions(row)}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-2.5 border-t border-[#DCE5F2] dark:border-[#1E3356] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B6B84] dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span>Rows per page</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="px-2 py-1 bg-[#F6F8FC] dark:bg-[#0A1526] border border-[#DCE5F2] dark:border-[#1E3356] rounded text-xs font-mono text-[#0F2442] dark:text-slate-200"
                >
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={0}>All</option>
                </select>
              </div>

              {pageSize > 0 && totalPages > 1 && (
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  <span>
                    Page {safePage} of {totalPages}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="p-1 border border-[#DCE5F2] dark:border-[#1E3356] rounded hover:bg-[#F6F8FC] dark:hover:bg-[#162947] disabled:opacity-40"
                      title="Previous page"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="p-1 border border-[#DCE5F2] dark:border-[#1E3356] rounded hover:bg-[#F6F8FC] dark:hover:bg-[#162947] disabled:opacity-40"
                      title="Next page"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
