import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { todayIso } from '../lib/constraints';
import {
  loadEmployeePrivateContact,
  loadSupplierPrivateContact,
} from '../services/erpService';
import type { ErpDataset, MaintenanceType, ModuleKey } from '../types/erp';

export type CrudModuleKey = Extract<
  ModuleKey,
  | 'production-orders'
  | 'machines'
  | 'items'
  | 'inventory'
  | 'employees'
  | 'suppliers'
  | 'purchases'
  | 'expenses'
  | 'quality-control'
>;

interface RecordModalProps {
  open: boolean;
  moduleKey: CrudModuleKey;
  editingRecord: Record<string, unknown> | null;
  dataset: ErpDataset;
  onClose: () => void;
  onSave: (moduleKey: CrudModuleKey, payload: Record<string, unknown>, editId?: string) => Promise<void>;
}

const MODULE_TITLES: Record<CrudModuleKey, string> = {
  'production-orders': 'Production Order',
  machines: 'Machine',
  items: 'Catalog Item',
  inventory: 'Inventory Movement',
  employees: 'Employee',
  suppliers: 'Supplier',
  purchases: 'Purchase Order',
  expenses: 'Operating Expense',
  'quality-control': 'Quality Control Inspection',
};

export function RecordModal({
  open,
  moduleKey,
  editingRecord,
  dataset,
  onClose,
  onSave,
}: RecordModalProps) {
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const listOptions = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const row of dataset.manageLists) {
      const arr = map.get(row.listName) || [];
      arr.push(row.listItem);
      map.set(row.listName, arr);
    }
    return (name: string) => (map.get(name) || []).sort();
  }, [dataset.manageLists]);

  const stockByItemId = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of dataset.inventoryTransactions) {
      const prev = map.get(tx.itemId) || 0;
      if (tx.transactionType === 'IN') map.set(tx.itemId, prev + tx.quantity);
      else if (tx.transactionType === 'OUT') map.set(tx.itemId, prev - tx.quantity);
      else map.set(tx.itemId, prev + tx.quantity);
    }
    return map;
  }, [dataset.inventoryTransactions]);

  const bomCheckRows = useMemo(() => {
    if (moduleKey !== 'production-orders') return [];
    const productItemId = String(form.productItemId || '');
    const plannedQty = Math.max(0, Number(form.plannedQty) || 0);
    if (!productItemId || plannedQty <= 0) return [];
    return dataset.bomRecipes
      .filter((b) => b.productItemId === productItemId)
      .map((line) => {
        const required = Math.round(line.qtyPerUnit * plannedQty * 100) / 100;
        const onHand = Math.round((stockByItemId.get(line.componentItemId) || 0) * 100) / 100;
        return {
          id: line.id,
          componentName: line.componentName,
          unit: line.unit,
          required,
          onHand,
          shortage: Math.max(0, Math.round((required - onHand) * 100) / 100),
        };
      });
  }, [moduleKey, form.productItemId, form.plannedQty, dataset.bomRecipes, stockByItemId]);

  useEffect(() => {
    if (!open) return;
    setError('');

    if (editingRecord) {
      setForm({ ...editingRecord });
      const recId = String(editingRecord.id || '');
      if (moduleKey === 'employees' && recId) {
        loadEmployeePrivateContact(recId).then((priv) => {
          setForm((prev) => ({ ...prev, email: priv.email, phone: priv.phone }));
        });
      } else if (moduleKey === 'suppliers' && recId) {
        loadSupplierPrivateContact(recId).then((priv) => {
          setForm((prev) => ({
            ...prev,
            email: priv.email,
            phone: priv.phone,
            address: priv.address,
          }));
        });
      }
      return;
    }

    const today = todayIso();
    switch (moduleKey) {
      case 'production-orders':
        setForm({
          poId: `PO-${new Date().getFullYear()}-${String(dataset.productionOrders.length + 1).padStart(2, '0')}`,
          productName: '',
          productItemId: '',
          batchNo: `BCH-${Date.now().toString().slice(-4)}`,
          startDate: today,
          endDate: '',
          materialsUsed: '',
          machineId: dataset.machines[0]?.id || '',
          machineName: dataset.machines[0]?.machineName || '',
          operatorId: dataset.employees[0]?.id || '',
          operatorName: dataset.employees[0]?.name || '',
          plannedQty: 100,
          actualQty: 0,
          status: 'Pending',
          materialsIssued: false,
          remark: '',
        });
        break;
      case 'machines':
        setForm({
          machineId: `MCH-${String(dataset.machines.length + 1).padStart(2, '0')}`,
          machineName: '',
          type: listOptions('Machine Type')[0] || 'CNC',
          location: listOptions('Location')[0] || 'Floor A',
          capacityPerDay: 200,
          status: 'Active',
          lastMaintenance: today,
          nextMaintenance: '',
          remark: '',
        });
        break;
      case 'items':
        setForm({
          sku: `SKU-${String(dataset.items.length + 1).padStart(3, '0')}`,
          itemName: '',
          itemType: 'RAW',
          unit: listOptions('Unit')[0] || 'Kg',
          reorderLevel: 50,
          standardCost: 0,
          remark: '',
        });
        break;
      case 'inventory':
        setForm({
          itemId: dataset.items[0]?.id || '',
          itemName: dataset.items[0]?.itemName || '',
          unit: dataset.items[0]?.unit || 'Kg',
          transactionType: 'IN',
          quantity: 10,
          transactionDate: today,
          referenceType: 'MANUAL',
          referenceId: '',
          remark: '',
        });
        break;
      case 'employees':
        setForm({
          name: '',
          role: listOptions('Employee Role')[0] || 'Operator',
          shiftTime: listOptions('Shift Time')[0] || 'Morning (6AM-2PM)',
          department: listOptions('Department')[0] || 'Production',
          email: '',
          phone: '',
          remark: '',
        });
        break;
      case 'suppliers':
        setForm({
          supplierName: '',
          company: '',
          productsSupplied: '',
          paymentTerms: listOptions('Payment Terms')[0] || 'Net 30',
          email: '',
          phone: '',
          address: '',
        });
        break;
      case 'purchases':
        setForm({
          poNumber: `PUR-${Date.now().toString().slice(-4)}`,
          supplierId: dataset.suppliers[0]?.id || '',
          supplierName: dataset.suppliers[0]?.supplierName || '',
          itemId: dataset.items[0]?.id || '',
          itemName: dataset.items[0]?.itemName || '',
          quantity: 100,
          unitPrice: dataset.items[0]?.standardCost || 0,
          totalCost: (dataset.items[0]?.standardCost || 0) * 100,
          deliveryDate: today,
          receivedToInventory: false,
          remark: '',
        });
        break;
      case 'expenses':
        setForm({
          category: listOptions('Expense Category')[0] || 'Materials',
          amount: 1000,
          date: today,
          description: '',
          paymentMethod: listOptions('Payment Method')[0] || 'Transfer',
          vendor: dataset.suppliers[0]?.supplierName || '',
          approvedBy: dataset.employees[0]?.name || '',
          status: 'Pending',
          department: listOptions('Department')[0] || 'Production',
        });
        break;
      case 'quality-control':
        setForm({
          productionOrderId: dataset.productionOrders[0]?.id || '',
          orderId: dataset.productionOrders[0]?.poId || '',
          batchNo: dataset.productionOrders[0]?.batchNo || '',
          inspectionDate: today,
          inspectedItems: dataset.productionOrders[0]?.productName || '',
          inspectorName: dataset.employees[0]?.name || '',
          defectType: listOptions('Defect Type')[0] || 'Dimensional',
          qtyChecked: 50,
          qtyDefective: 0,
          qcStatus: 'Pass',
          remark: '',
        });
        break;
    }
  }, [open, moduleKey, editingRecord, dataset, listOptions]);

  if (!open) return null;

  const strVal = (k: string) => String(form[k] ?? '');
  const numVal = (k: string) => Number(form[k] ?? 0);
  const setField = (k: string, v: unknown) => setForm((prev) => ({ ...prev, [k]: v }));

  const inputCls =
    'w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A4DA2]/25';
  const labelCls = 'block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1';

  return (
    <div className="fixed inset-0 z-50 bg-[#063A7A]/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F8FAFC] dark:bg-[#07152B] rounded-t-xl flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">
            {editingRecord ? `Edit ${MODULE_TITLES[moduleKey]}` : `New ${MODULE_TITLES[moduleKey]}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#475569] hover:text-[#0F172A] dark:hover:text-white rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          className="flex-1 overflow-y-auto p-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setError('');

            if (moduleKey === 'quality-control' && numVal('qtyDefective') > numVal('qtyChecked')) {
              setError('Defective quantity cannot exceed checked quantity.');
              return;
            }
            if (moduleKey === 'inventory' && !strVal('itemId')) {
              setError('Select an existing catalog item first (create one in Items Catalog if empty).');
              return;
            }

            setSaving(true);
            try {
              await onSave(
                moduleKey,
                form,
                editingRecord ? String(editingRecord.id) : undefined
              );
              onClose();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Unable to save record');
            } finally {
              setSaving(false);
            }
          }}
        >
          {error && (
            <div className="text-xs text-[#DC2626] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#7F1D1D]/25 border border-[#FCA5A5] dark:border-[#F06262]/40 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {moduleKey === 'production-orders' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>PO ID</label>
                <input
                  required
                  maxLength={60}
                  value={strVal('poId')}
                  onChange={(e) => setField('poId', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Finished Item (Optional Link)</label>
                <select
                  value={strVal('productItemId')}
                  onChange={(e) => {
                    const it = dataset.items.find((i) => i.id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      productItemId: e.target.value,
                      productName: it ? it.itemName : p.productName,
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="">Custom product name...</option>
                  {dataset.items
                    .filter((i) => i.itemType === 'FINISHED' || i.itemType === 'WIP')
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.itemName} ({i.sku})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Product Name</label>
                <input
                  required
                  maxLength={140}
                  value={strVal('productName')}
                  onChange={(e) => setField('productName', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Batch No</label>
                <input
                  maxLength={60}
                  value={strVal('batchNo')}
                  onChange={(e) => setField('batchNo', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Start Date</label>
                <input
                  type="date"
                  value={strVal('startDate')}
                  onChange={(e) => setField('startDate', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Target End Date</label>
                <input
                  type="date"
                  value={strVal('endDate')}
                  onChange={(e) => setField('endDate', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Assigned Machine</label>
                <select
                  value={strVal('machineId')}
                  onChange={(e) => {
                    const m = dataset.machines.find((x) => x.id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      machineId: e.target.value,
                      machineName: m?.machineName || '',
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="">Unassigned</option>
                  {dataset.machines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.machineName} ({m.machineId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Assigned Operator</label>
                <select
                  value={strVal('operatorId')}
                  onChange={(e) => {
                    const emp = dataset.employees.find((x) => x.id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      operatorId: e.target.value,
                      operatorName: emp?.name || '',
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="">Unassigned</option>
                  {dataset.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Planned Qty</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={numVal('plannedQty')}
                  onChange={(e) => setField('plannedQty', Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Actual Qty</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={numVal('actualQty')}
                  onChange={(e) => setField('actualQty', Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select
                  value={strVal('status')}
                  onChange={(e) => setField('status', e.target.value)}
                  className={inputCls}
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Primary Materials Used</label>
                <input
                  maxLength={240}
                  value={strVal('materialsUsed')}
                  onChange={(e) => setField('materialsUsed', e.target.value)}
                  placeholder="e.g. Stainless Steel Sheet 304"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Remark</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={strVal('remark')}
                  onChange={(e) => setField('remark', e.target.value)}
                  className={inputCls}
                />
              </div>

              {bomCheckRows.length > 0 && (
                <div className="sm:col-span-2 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg overflow-hidden">
                  <div className="px-3 py-2 bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F172A] dark:text-white">
                      BOM Material Readiness Check
                    </span>
                    <span
                      className={
                        bomCheckRows.some((r) => r.shortage > 0)
                          ? 'font-medium text-[#B8860B] dark:text-[#F9E2AF]'
                          : 'font-medium text-[#0A4DA2] dark:text-[#60A5FA]'
                      }
                    >
                      {bomCheckRows.some((r) => r.shortage > 0)
                        ? 'Material shortage detected'
                        : 'All BOM materials in stock'}
                    </span>
                  </div>
                  <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
                    {bomCheckRows.map((row) => (
                      <div key={row.id} className="px-3 py-2 flex items-center justify-between gap-3">
                        <span className="font-medium text-[#0F172A] dark:text-white truncate">
                          {row.componentName}
                        </span>
                        <div className="flex items-center gap-4 font-mono tabular-nums shrink-0">
                          <span className="text-[#475569] dark:text-[#94A3B8]">
                            Need {row.required} {row.unit}
                          </span>
                          <span className="text-[#0F172A] dark:text-white">
                            Stock {row.onHand} {row.unit}
                          </span>
                          <span
                            className={
                              row.shortage > 0
                                ? 'font-semibold text-[#DC2626] dark:text-[#FCA5A5]'
                                : 'font-semibold text-[#0A4DA2] dark:text-[#60A5FA]'
                            }
                          >
                            {row.shortage > 0 ? `-${row.shortage}` : 'OK'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {moduleKey === 'machines' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Machine Code</label>
                <input
                  required
                  maxLength={60}
                  value={strVal('machineId')}
                  onChange={(e) => setField('machineId', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Machine Name</label>
                <input
                  required
                  maxLength={120}
                  value={strVal('machineName')}
                  onChange={(e) => setField('machineName', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Type</label>
                <select
                  value={strVal('type')}
                  onChange={(e) => setField('type', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Machine Type').length
                    ? listOptions('Machine Type')
                    : ['CNC', 'Press', 'Lathe', 'Drill', 'Welding']
                  ).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Floor Location</label>
                <select
                  value={strVal('location')}
                  onChange={(e) => setField('location', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Location').length
                    ? listOptions('Location')
                    : ['Floor A', 'Floor B', 'Warehouse']
                  ).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Capacity (Units / Day)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={numVal('capacityPerDay')}
                  onChange={(e) => setField('capacityPerDay', Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select
                  value={strVal('status')}
                  onChange={(e) => setField('status', e.target.value)}
                  className={inputCls}
                >
                  <option value="Active">Active</option>
                  <option value="Under Maintenance">Under Maintenance</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Decommissioned">Decommissioned</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Last Maintenance</label>
                <input
                  type="date"
                  value={strVal('lastMaintenance')}
                  onChange={(e) => setField('lastMaintenance', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Next Scheduled Maintenance</label>
                <input
                  type="date"
                  value={strVal('nextMaintenance')}
                  onChange={(e) => setField('nextMaintenance', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Remark</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={strVal('remark')}
                  onChange={(e) => setField('remark', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {moduleKey === 'items' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>SKU Code</label>
                <input
                  required
                  maxLength={60}
                  value={strVal('sku')}
                  onChange={(e) => setField('sku', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Item Name</label>
                <input
                  required
                  maxLength={140}
                  value={strVal('itemName')}
                  onChange={(e) => setField('itemName', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Classification</label>
                <select
                  value={strVal('itemType')}
                  onChange={(e) => setField('itemType', e.target.value)}
                  className={inputCls}
                >
                  <option value="RAW">RAW Material</option>
                  <option value="WIP">WIP Assembly</option>
                  <option value="FINISHED">FINISHED Good</option>
                  <option value="CONSUMABLE">CONSUMABLE</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Unit of Measure</label>
                <select
                  value={strVal('unit')}
                  onChange={(e) => setField('unit', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Unit').length
                    ? listOptions('Unit')
                    : ['Kg', 'Litre', 'Piece', 'Box', 'Meter', 'Ton']
                  ).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Reorder Threshold</label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  required
                  value={numVal('reorderLevel')}
                  onChange={(e) => setField('reorderLevel', Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Standard Unit Cost</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={numVal('standardCost')}
                  onChange={(e) => setField('standardCost', Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Specification / Remark</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={strVal('remark')}
                  onChange={(e) => setField('remark', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {moduleKey === 'inventory' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelCls}>Catalog Item</label>
                <select
                  required
                  value={strVal('itemId')}
                  onChange={(e) => {
                    const it = dataset.items.find((i) => i.id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      itemId: e.target.value,
                      itemName: it?.itemName || '',
                      unit: it?.unit || 'Kg',
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="">Select catalog item...</option>
                  {dataset.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.itemName} ({i.sku} · {i.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Movement Type</label>
                <select
                  value={strVal('transactionType')}
                  onChange={(e) => setField('transactionType', e.target.value)}
                  className={inputCls}
                >
                  <option value="IN">IN (Stock Receipt)</option>
                  <option value="OUT">OUT (Issue / Consumption)</option>
                  <option value="ADJUST">ADJUST (Cycle Count)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Quantity ({strVal('unit') || 'Units'})</label>
                <input
                  type="number"
                  min={0.001}
                  step="0.01"
                  required
                  value={numVal('quantity')}
                  onChange={(e) => setField('quantity', Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Transaction Date</label>
                <input
                  type="date"
                  required
                  value={strVal('transactionDate')}
                  onChange={(e) => setField('transactionDate', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Reference Code</label>
                <input
                  maxLength={128}
                  value={strVal('referenceId')}
                  onChange={(e) => setField('referenceId', e.target.value)}
                  placeholder="Optional PO or Batch #"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Remark</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={strVal('remark')}
                  onChange={(e) => setField('remark', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {moduleKey === 'employees' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Full Name</label>
                <input
                  required
                  maxLength={120}
                  value={strVal('name')}
                  onChange={(e) => setField('name', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Role</label>
                <select
                  value={strVal('role')}
                  onChange={(e) => setField('role', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Employee Role').length
                    ? listOptions('Employee Role')
                    : ['Operator', 'Supervisor', 'Engineer', 'Manager', 'Inspector']
                  ).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Shift Schedule</label>
                <select
                  value={strVal('shiftTime')}
                  onChange={(e) => setField('shiftTime', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Shift Time').length
                    ? listOptions('Shift Time')
                    : ['Morning (6AM-2PM)', 'Afternoon (2PM-10PM)', 'Night (10PM-6AM)']
                  ).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Department</label>
                <select
                  value={strVal('department')}
                  onChange={(e) => setField('department', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Department').length
                    ? listOptions('Department')
                    : ['Production', 'Finance', 'HR', 'Logistics']
                  ).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Contact Phone (Protected PII)</label>
                <input
                  maxLength={40}
                  value={strVal('phone')}
                  onChange={(e) => setField('phone', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Email (Protected PII)</label>
                <input
                  type="email"
                  maxLength={200}
                  value={strVal('email')}
                  onChange={(e) => setField('email', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Remark</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={strVal('remark')}
                  onChange={(e) => setField('remark', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {moduleKey === 'suppliers' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Supplier Name</label>
                <input
                  required
                  maxLength={140}
                  value={strVal('supplierName')}
                  onChange={(e) => setField('supplierName', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Registered Company</label>
                <input
                  maxLength={140}
                  value={strVal('company')}
                  onChange={(e) => setField('company', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Primary Products Supplied</label>
                <input
                  maxLength={200}
                  value={strVal('productsSupplied')}
                  onChange={(e) => setField('productsSupplied', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Payment Terms</label>
                <select
                  value={strVal('paymentTerms')}
                  onChange={(e) => setField('paymentTerms', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Payment Terms').length
                    ? listOptions('Payment Terms')
                    : ['Net 30', 'Net 60', 'COD', 'Advance']
                  ).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Email (Protected PII)</label>
                <input
                  type="email"
                  maxLength={200}
                  value={strVal('email')}
                  onChange={(e) => setField('email', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Phone (Protected PII)</label>
                <input
                  maxLength={40}
                  value={strVal('phone')}
                  onChange={(e) => setField('phone', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Address (Protected PII)</label>
                <input
                  maxLength={300}
                  value={strVal('address')}
                  onChange={(e) => setField('address', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {moduleKey === 'purchases' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Purchase PO #</label>
                <input
                  required
                  maxLength={60}
                  value={strVal('poNumber')}
                  onChange={(e) => setField('poNumber', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Supplier</label>
                <select
                  required
                  value={strVal('supplierId')}
                  onChange={(e) => {
                    const s = dataset.suppliers.find((x) => x.id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      supplierId: e.target.value,
                      supplierName: s?.supplierName || p.supplierName,
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="">Select supplier...</option>
                  {dataset.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.supplierName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Catalog Item</label>
                <select
                  required
                  value={strVal('itemId')}
                  onChange={(e) => {
                    const it = dataset.items.find((x) => x.id === e.target.value);
                    const qty = numVal('quantity') || 1;
                    const price = it?.standardCost ?? numVal('unitPrice');
                    setForm((p) => ({
                      ...p,
                      itemId: e.target.value,
                      itemName: it?.itemName || '',
                      unitPrice: price,
                      totalCost: Math.round(qty * price * 100) / 100,
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="">Select catalog item...</option>
                  {dataset.items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.itemName} ({it.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Delivery Date</label>
                <input
                  type="date"
                  value={strVal('deliveryDate')}
                  onChange={(e) => setField('deliveryDate', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Quantity</label>
                <input
                  type="number"
                  min={0.001}
                  step="0.01"
                  required
                  value={numVal('quantity')}
                  onChange={(e) => {
                    const qty = Number(e.target.value);
                    setForm((p) => ({
                      ...p,
                      quantity: qty,
                      totalCost: Math.round(qty * Number(p.unitPrice || 0) * 100) / 100,
                    }));
                  }}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Unit Price</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={numVal('unitPrice')}
                  onChange={(e) => {
                    const price = Number(e.target.value);
                    setForm((p) => ({
                      ...p,
                      unitPrice: price,
                      totalCost: Math.round(Number(p.quantity || 0) * price * 100) / 100,
                    }));
                  }}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Computed Total Cost</label>
                <input
                  readOnly
                  value={numVal('totalCost').toFixed(2)}
                  className={`${inputCls} font-mono bg-[#F0F7FF] dark:bg-[#07152B]`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Remark</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={strVal('remark')}
                  onChange={(e) => setField('remark', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {moduleKey === 'expenses' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Category</label>
                <select
                  value={strVal('category')}
                  onChange={(e) => setField('category', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Expense Category').length
                    ? listOptions('Expense Category')
                    : ['Materials', 'Labour', 'Utilities', 'Maintenance', 'Transport', 'Admin']
                  ).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Amount</label>
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  required
                  value={numVal('amount')}
                  onChange={(e) => setField('amount', Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Expense Date</label>
                <input
                  type="date"
                  required
                  value={strVal('date')}
                  onChange={(e) => setField('date', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Department</label>
                <select
                  value={strVal('department')}
                  onChange={(e) => setField('department', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Department').length
                    ? listOptions('Department')
                    : ['Production', 'Finance', 'HR', 'Logistics']
                  ).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Vendor</label>
                <input
                  maxLength={140}
                  list="vendor-suggestions"
                  value={strVal('vendor')}
                  onChange={(e) => setField('vendor', e.target.value)}
                  className={inputCls}
                />
                <datalist id="vendor-suggestions">
                  {dataset.suppliers.map((s) => (
                    <option key={s.id} value={s.supplierName} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={labelCls}>Payment Method</label>
                <select
                  value={strVal('paymentMethod')}
                  onChange={(e) => setField('paymentMethod', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Payment Method').length
                    ? listOptions('Payment Method')
                    : ['Transfer', 'Cash', 'Cheque', 'POS']
                  ).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Approved By</label>
                <input
                  maxLength={120}
                  list="approver-suggestions"
                  value={strVal('approvedBy')}
                  onChange={(e) => setField('approvedBy', e.target.value)}
                  className={inputCls}
                />
                <datalist id="approver-suggestions">
                  {dataset.employees.map((e) => (
                    <option key={e.id} value={e.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select
                  value={strVal('status')}
                  onChange={(e) => setField('status', e.target.value)}
                  className={inputCls}
                >
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Paid">Paid</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Description</label>
                <input
                  maxLength={400}
                  value={strVal('description')}
                  onChange={(e) => setField('description', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {moduleKey === 'quality-control' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Production Order</label>
                <select
                  value={strVal('productionOrderId')}
                  onChange={(e) => {
                    const po = dataset.productionOrders.find((p) => p.id === e.target.value);
                    setForm((prev) => ({
                      ...prev,
                      productionOrderId: e.target.value,
                      orderId: po?.poId || prev.orderId,
                      batchNo: po?.batchNo || prev.batchNo,
                      inspectedItems: po?.productName || prev.inspectedItems,
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="">Manual order reference...</option>
                  {dataset.productionOrders.map((po) => (
                    <option key={po.id} value={po.id}>
                      {po.poId} — {po.productName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Order ID</label>
                <input
                  required
                  maxLength={60}
                  value={strVal('orderId')}
                  onChange={(e) => setField('orderId', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Batch No</label>
                <input
                  maxLength={60}
                  value={strVal('batchNo')}
                  onChange={(e) => setField('batchNo', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Inspection Date</label>
                <input
                  type="date"
                  required
                  value={strVal('inspectionDate')}
                  onChange={(e) => setField('inspectionDate', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Inspector</label>
                <input
                  maxLength={120}
                  list="inspector-suggestions"
                  value={strVal('inspectorName')}
                  onChange={(e) => setField('inspectorName', e.target.value)}
                  className={inputCls}
                />
                <datalist id="inspector-suggestions">
                  {dataset.employees.map((e) => (
                    <option key={e.id} value={e.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={labelCls}>Defect Category</label>
                <select
                  value={strVal('defectType')}
                  onChange={(e) => setField('defectType', e.target.value)}
                  className={inputCls}
                >
                  {(listOptions('Defect Type').length
                    ? listOptions('Defect Type')
                    : ['Dimensional', 'Surface Defect', 'Assembly Error', 'Material Defect']
                  ).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Qty Checked</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={numVal('qtyChecked')}
                  onChange={(e) => setField('qtyChecked', Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Qty Defective</label>
                <input
                  type="number"
                  min={0}
                  max={numVal('qtyChecked')}
                  required
                  value={numVal('qtyDefective')}
                  onChange={(e) => setField('qtyDefective', Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>QC Verdict</label>
                <select
                  value={strVal('qcStatus')}
                  onChange={(e) => setField('qcStatus', e.target.value)}
                  className={inputCls}
                >
                  <option value="Pass">Pass</option>
                  <option value="Fail">Fail</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Inspected Items</label>
                <input
                  maxLength={200}
                  value={strVal('inspectedItems')}
                  onChange={(e) => setField('inspectedItems', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Remark</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={strVal('remark')}
                  onChange={(e) => setField('remark', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#0F172A] dark:text-white border border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F8FAFC] dark:hover:bg-[#13294B] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] disabled:opacity-50 rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function MaintenanceModal({
  machine,
  employees,
  onClose,
  onSubmit,
}: {
  machine: { id: string; machineName: string } | null;
  employees: Array<{ id: string; name: string }>;
  onClose: () => void;
  onSubmit: (payload: {
    machineId: string;
    machineName: string;
    maintenanceDate: string;
    maintenanceType: MaintenanceType;
    technicianName: string;
    cost: number;
    nextScheduledDate: string;
    notes: string;
  }) => Promise<void>;
}) {
  const [maintenanceDate, setMaintenanceDate] = useState(todayIso());
  const [maintenanceType, setMaintenanceType] = useState<MaintenanceType>('Preventive');
  const [technicianName, setTechnicianName] = useState(employees[0]?.name || '');
  const [cost, setCost] = useState('0');
  const [nextScheduledDate, setNextScheduledDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  if (!machine) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#063A7A]/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl w-full max-w-md shadow-2xl">
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F8FAFC] dark:bg-[#07152B] rounded-t-xl flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">
            Log Service — {machine.machineName}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#475569] hover:text-[#0F172A] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          className="p-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            try {
              await onSubmit({
                machineId: machine.id,
                machineName: machine.machineName,
                maintenanceDate,
                maintenanceType,
                technicianName,
                cost: Number(cost) || 0,
                nextScheduledDate,
                notes,
              });
              onClose();
            } finally {
              setSaving(false);
            }
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                Service Date
              </label>
              <input
                type="date"
                required
                value={maintenanceDate}
                onChange={(e) => setMaintenanceDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                Service Type
              </label>
              <select
                value={maintenanceType}
                onChange={(e) => setMaintenanceType(e.target.value as MaintenanceType)}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
              >
                <option value="Preventive">Preventive</option>
                <option value="Corrective">Corrective</option>
                <option value="Calibration">Calibration</option>
                <option value="Inspection">Inspection</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                Technician
              </label>
              <input
                value={technicianName}
                onChange={(e) => setTechnicianName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
                Service Cost
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
              Next Scheduled Maintenance
            </label>
            <input
              type="date"
              required
              value={nextScheduledDate}
              onChange={(e) => setNextScheduledDate(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#13294B] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg text-[#0F172A] dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#0F172A] dark:text-white border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-[#13294B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#1565C0] rounded-lg"
            >
              {saving ? 'Logging...' : 'Complete Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
