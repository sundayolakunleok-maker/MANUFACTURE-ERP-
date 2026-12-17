import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus, Search, X } from 'lucide-react';
import { canAccessModule, canMutateModule } from '../lib/permissions';
import type { ErpDataset, ModuleKey, UserRole } from '../types/erp';
import type { CrudModuleKey } from './RecordModal';

interface CommandPaletteProps {
  open: boolean;
  userRole: UserRole;
  dataset: ErpDataset;
  modules: Array<{ key: ModuleKey; label: string; group: string; adminOnly?: boolean }>;
  onClose: () => void;
  onNavigate: (mod: ModuleKey) => void;
  onQuickCreate: (mod: CrudModuleKey) => void;
}

export function CommandPalette({
  open,
  userRole,
  dataset,
  modules,
  onClose,
  onNavigate,
  onQuickCreate,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const term = query.trim().toLowerCase();

  const matchingModules = useMemo(() => {
    const allowed = modules.filter((m) => canAccessModule(userRole, m.key));
    if (!term) return allowed.slice(0, 8);
    return allowed.filter(
      (m) => m.label.toLowerCase().includes(term) || m.group.toLowerCase().includes(term)
    );
  }, [modules, userRole, term]);

  const quickCreateActions = useMemo(
    () =>
      (
        [
          { mod: 'production-orders', label: 'New Production Order' },
          { mod: 'inventory', label: 'Post Stock Movement' },
          { mod: 'purchases', label: 'New Purchase Order' },
          { mod: 'quality-control', label: 'Log QC Inspection' },
          { mod: 'expenses', label: 'Record Operating Expense' },
        ] as Array<{ mod: CrudModuleKey; label: string }>
      ).filter((act) => canMutateModule(userRole, act.mod)),
    [userRole]
  );

  const matchingRecords = useMemo(() => {
    if (!term || term.length < 2) return [];
    const results: Array<{ id: string; title: string; sub: string; mod: ModuleKey }> = [];

    if (canAccessModule(userRole, 'production-orders')) {
      for (const po of dataset.productionOrders) {
        if (`${po.poId} ${po.productName} ${po.batchNo}`.toLowerCase().includes(term)) {
          results.push({
            id: `po-${po.id}`,
            title: `${po.poId} — ${po.productName}`,
            sub: `Production Order · ${po.status}`,
            mod: 'production-orders',
          });
        }
      }
    }
    if (canAccessModule(userRole, 'items')) {
      for (const it of dataset.items) {
        if (`${it.sku} ${it.itemName}`.toLowerCase().includes(term)) {
          results.push({
            id: `it-${it.id}`,
            title: `${it.sku} — ${it.itemName}`,
            sub: `Catalog Item · ${it.itemType}`,
            mod: 'items',
          });
        }
      }
    }
    if (canAccessModule(userRole, 'machines')) {
      for (const m of dataset.machines) {
        if (`${m.machineId} ${m.machineName} ${m.location}`.toLowerCase().includes(term)) {
          results.push({
            id: `m-${m.id}`,
            title: `${m.machineId} — ${m.machineName}`,
            sub: `Machine · ${m.location}`,
            mod: 'machines',
          });
        }
      }
    }
    if (canAccessModule(userRole, 'suppliers')) {
      for (const s of dataset.suppliers) {
        if (`${s.supplierName} ${s.company}`.toLowerCase().includes(term)) {
          results.push({
            id: `s-${s.id}`,
            title: s.supplierName,
            sub: `Supplier · ${s.company || s.paymentTerms}`,
            mod: 'suppliers',
          });
        }
      }
    }
    return results.slice(0, 6);
  }, [term, dataset, userRole]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2D5C]/50 backdrop-blur-xs flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#101F36] border border-[#DCE5F2] dark:border-[#1E3356] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#DCE5F2] dark:border-[#1E3356] bg-[#F6F8FC] dark:bg-[#0A1526] flex items-center gap-3">
          <Search className="w-4 h-4 text-[#1D4ED8] dark:text-[#F3C64F] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, search PO, SKU, machine, or supplier..."
            className="flex-1 text-sm bg-transparent text-[#0F2442] dark:text-white placeholder:text-[#5B6B84] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#5B6B84] hover:text-[#0F2442] dark:hover:text-white rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
          {matchingRecords.length > 0 && (
            <div className="p-2">
              <div className="px-2.5 py-1 text-[11px] font-semibold text-[#B47B09] dark:text-[#F3C64F]">
                Matching Plant Records
              </div>
              {matchingRecords.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => {
                    onNavigate(rec.mod);
                    onClose();
                  }}
                  className="w-full px-3 py-2 rounded-lg flex items-center justify-between text-left hover:bg-[#EFF6FF] dark:hover:bg-[#162947] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#0F2442] dark:text-white truncate">
                      {rec.title}
                    </div>
                    <div className="text-[11px] text-[#5B6B84] dark:text-[#94A3B8] truncate">
                      {rec.sub}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#F3C64F] shrink-0" />
                </button>
              ))}
            </div>
          )}

          <div className="p-2">
            <div className="px-2.5 py-1 text-[11px] font-semibold text-[#5B6B84] dark:text-[#94A3B8]">
              Modules
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {matchingModules.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    onNavigate(m.key);
                    onClose();
                  }}
                  className="px-3 py-2 rounded-lg flex items-center justify-between text-left hover:bg-[#EFF6FF] dark:hover:bg-[#162947] transition-colors"
                >
                  <span className="text-xs font-medium text-[#0F2442] dark:text-white truncate">
                    {m.label}
                  </span>
                  <span className="text-[11px] text-[#B47B09] dark:text-[#F3C64F] shrink-0">{m.group}</span>
                </button>
              ))}
            </div>
          </div>

          {!term && quickCreateActions.length > 0 && (
            <div className="p-2">
              <div className="px-2.5 py-1 text-[11px] font-semibold text-[#5B6B84] dark:text-[#94A3B8]">
                Quick Create
              </div>
              <div className="flex flex-wrap gap-1.5 p-1.5">
                {quickCreateActions.map((act) => (
                  <button
                    key={act.mod}
                    type="button"
                    onClick={() => {
                      onQuickCreate(act.mod);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0F2442] dark:text-white bg-[#F6F8FC] dark:bg-[#162947] border border-[#DCE5F2] dark:border-[#1E3356] hover:bg-[#EFF6FF] dark:hover:bg-[#193F7A] hover:text-[#1D4ED8] dark:hover:text-[#F3C64F] rounded-lg transition-colors"
                  >
                    <Plus className="w-3 h-3 text-[#D49A1A] dark:text-[#F3C64F]" />
                    {act.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
