import { useMemo, useState } from 'react';
import { Calculator, Plus, Trash2 } from 'lucide-react';
import type { DashboardAnalytics } from '../services/analyticsService';
import type { BomRecipe, ItemMaster } from '../types/erp';
import { StatusText } from './StatusText';

interface BomViewProps {
  recipes: BomRecipe[];
  items: ItemMaster[];
  analytics: DashboardAnalytics;
  isAdmin: boolean;
  canMutate: boolean;
  onAddRecipe: (data: Omit<BomRecipe, 'id' | 'workspaceId' | 'ownerId'>) => Promise<void>;
  onDeleteRecipe: (recipe: BomRecipe) => Promise<void>;
}

export function BomView({
  recipes,
  items,
  analytics,
  isAdmin,
  canMutate,
  onAddRecipe,
  onDeleteRecipe,
}: BomViewProps) {
  const finishedItems = useMemo(
    () => items.filter((i) => i.itemType === 'FINISHED' || i.itemType === 'WIP'),
    [items]
  );
  const rawItems = useMemo(
    () => items.filter((i) => i.itemType === 'RAW' || i.itemType === 'CONSUMABLE'),
    [items]
  );

  const [productItemId, setProductItemId] = useState('');
  const [componentItemId, setComponentItemId] = useState('');
  const [qtyPerUnit, setQtyPerUnit] = useState('1');
  const [remark, setRemark] = useState('');
  const [saving, setSaving] = useState(false);

  const [simProductId, setSimProductId] = useState('');
  const [simQty, setSimQty] = useState('100');

  const stockMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of analytics.stockSummaries) {
      m.set(s.item.id, s.onHand);
    }
    return m;
  }, [analytics.stockSummaries]);

  const simResults = useMemo(() => {
    const targetId = simProductId || finishedItems[0]?.id || '';
    const batchQty = Math.max(1, Number(simQty) || 0);
    return recipes
      .filter((r) => r.productItemId === targetId)
      .map((r) => {
        const required = Math.round(r.qtyPerUnit * batchQty * 1000) / 1000;
        const available = stockMap.get(r.componentItemId) || 0;
        const shortage = Math.max(0, required - available);
        return {
          recipe: r,
          required,
          available,
          shortage,
          sufficient: available >= required,
        };
      });
  }, [simProductId, simQty, finishedItems, recipes, stockMap]);

  return (
    <div className="space-y-6">
      {/* Add BOM Line + MRP Batch Simulator */}
      <div className={`grid grid-cols-1 ${canMutate ? 'lg:grid-cols-2' : ''} gap-6`}>
        {canMutate && (
        <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Define Bill of Materials Component
            </h3>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              Link finished assemblies to raw materials for automated stock deduction on order completion
            </p>
          </div>

          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const prod = items.find((i) => i.id === productItemId);
              const comp = items.find((i) => i.id === componentItemId);
              if (!prod || !comp) return;
              setSaving(true);
              try {
                await onAddRecipe({
                  productItemId: prod.id,
                  productName: prod.itemName,
                  componentItemId: comp.id,
                  componentName: comp.itemName,
                  qtyPerUnit: Math.max(0.0001, Number(qtyPerUnit) || 1),
                  unit: comp.unit,
                  remark,
                });
                setQtyPerUnit('1');
                setRemark('');
              } finally {
                setSaving(false);
              }
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                  Finished / WIP Product
                </label>
                <select
                  required
                  value={productItemId}
                  onChange={(e) => setProductItemId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25"
                >
                  <option value="">Select product...</option>
                  {(finishedItems.length ? finishedItems : items).map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.itemName} ({it.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                  Raw / Component Material
                </label>
                <select
                  required
                  value={componentItemId}
                  onChange={(e) => setComponentItemId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25"
                >
                  <option value="">Select component...</option>
                  {(rawItems.length ? rawItems : items).map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.itemName} ({it.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                  Qty Per Finished Unit
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.0001"
                  required
                  value={qtyPerUnit}
                  onChange={(e) => setQtyPerUnit(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                  Process Note
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="Optional tolerance or spec"
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white placeholder:text-[#475569] focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving || !productItemId || !componentItemId}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#F9E2AF]" />
              {saving ? 'Saving...' : 'Add BOM Component'}
            </button>
          </form>
        </section>
        )}

        {/* MRP Feasibility Simulator */}
        <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#D4AF37] dark:text-[#F9E2AF]" />
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
                Material Requirement Simulator
              </h3>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                Check real-time stock readiness before releasing a production batch
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={simProductId || finishedItems[0]?.id || ''}
              onChange={(e) => setSimProductId(e.target.value)}
              className="px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25"
            >
              <option value="">Select product...</option>
              {(finishedItems.length ? finishedItems : items).map((it) => (
                <option key={it.id} value={it.id}>
                  {it.itemName}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              value={simQty}
              onChange={(e) => setSimQty(e.target.value)}
              placeholder="Planned batch qty"
              className="px-3 py-2 text-sm font-mono bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25"
            />
          </div>

          {simResults.length === 0 ? (
            <p className="text-xs text-[#475569] dark:text-[#94A3B8] py-6 text-center">
              No BOM components defined for the selected product yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
              {simResults.map((row) => (
                <div key={row.recipe.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#0F172A] dark:text-white">
                      {row.recipe.componentName}
                    </div>
                    <div className="font-mono text-[#475569] dark:text-[#94A3B8]">
                      Need {row.required} {row.recipe.unit} · On hand {row.available.toFixed(1)}{' '}
                      {row.recipe.unit}
                    </div>
                  </div>
                  {row.sufficient ? (
                    <StatusText value="Healthy" />
                  ) : (
                    <span className="font-mono font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
                      Short {row.shortage.toFixed(1)} {row.recipe.unit}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Existing BOM Table */}
      <section className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Active BOM Recipes ({recipes.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] text-xs text-[#475569] dark:text-[#94A3B8]">
                <th className="px-4 py-2.5 font-semibold">Finished Product</th>
                <th className="px-4 py-2.5 font-semibold">Component Material</th>
                <th className="px-4 py-2.5 font-semibold text-right">Qty / Unit</th>
                <th className="px-4 py-2.5 font-semibold">Unit</th>
                <th className="px-4 py-2.5 font-semibold">Notes</th>
                {isAdmin && <th className="px-4 py-2.5 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
              {recipes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#475569] dark:text-[#94A3B8]">
                    No BOM recipes configured yet.
                  </td>
                </tr>
              ) : (
                recipes.map((r) => (
                  <tr key={r.id} className="h-10 hover:bg-[#F0F7FF]/60 dark:hover:bg-[#13294B]/60">
                    <td className="px-4 py-2 font-medium text-[#0F172A] dark:text-white">
                      {r.productName}
                    </td>
                    <td className="px-4 py-2 text-[#475569] dark:text-[#CBD5E1]">
                      {r.componentName}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-[#0F172A] dark:text-white">
                      {r.qtyPerUnit}
                    </td>
                    <td className="px-4 py-2 text-xs text-[#475569] dark:text-[#94A3B8]">{r.unit}</td>
                    <td className="px-4 py-2 text-xs text-[#475569] dark:text-[#94A3B8] truncate max-w-56">
                      {r.remark || '—'}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteRecipe(r)}
                          className="p-1.5 text-[#475569] hover:text-[#DC2626] dark:hover:text-[#FCA5A5] rounded-md hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/20"
                          title="Delete BOM line"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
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
