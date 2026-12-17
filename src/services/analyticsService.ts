import type {
  AnomalyAlert,
  DefectParetoRow,
  ErpDataset,
  ItemStockSummary,
  ItemType,
  MachineUtilizationRow,
  PriceVarianceAlert,
  ProductionOrder,
} from '../types/erp';

export interface AnalyticsFilter {
  dateFrom?: string;
  dateTo?: string;
}

export interface MonthlyMovementRow {
  month: string;
  inQty: number;
  outQty: number;
  adjustQty: number;
}

export interface MonthlyProductionRow {
  month: string;
  planned: number;
  actual: number;
  orders: number;
}

export interface StockByTypeRow {
  type: ItemType;
  skuCount: number;
  units: number;
  value: number;
}

export interface ExpenseCategoryRow {
  category: string;
  amount: number;
  count: number;
}

export interface SupplierPerformanceRow {
  supplierName: string;
  company: string;
  ordersCount: number;
  receivedCount: number;
  totalSpend: number;
}

export interface OperatorWorkloadRow {
  operatorName: string;
  ordersCount: number;
  completedCount: number;
  plannedUnits: number;
  actualUnits: number;
  attainmentPct: number;
}

export interface DashboardAnalytics {
  totalProductionOrders: number;
  pendingOrders: number;
  inProgressOrders: number;
  completedOrders: number;
  onHoldOrders: number;
  cancelledOrders: number;
  totalPlannedUnits: number;
  totalProducedUnits: number;
  planAttainmentPct: number;
  totalMachines: number;
  activeMachines: number;
  maintenanceAlertCount: number;
  machineAvailabilityPct: number;
  totalMaintenanceCost: number;
  totalEmployees: number;
  totalSuppliers: number;
  totalOnHandUnits: number;
  totalStockValuation: number;
  lowStockCount: number;
  criticalStockCount: number;
  approvedAndPaidExpenses: number;
  pendingExpenses: number;
  totalOperatingExpenses: number;
  totalPurchasesSpend: number;
  totalPurchasesCount: number;
  unreceivedPurchasesCount: number;
  fpyPct: number;
  defectRatePct: number;
  totalInspections: number;
  qcPassCount: number;
  qcFailCount: number;
  productionByStatus: { status: string; count: number }[];
  productionTrendMonthly: MonthlyProductionRow[];
  inventoryMovementsMonthly: MonthlyMovementRow[];
  stockByType: StockByTypeRow[];
  monthlyExpensesAsc: { month: string; paidApproved: number; pending: number; total: number }[];
  expenseByCategory: ExpenseCategoryRow[];
  supplierPerformance: SupplierPerformanceRow[];
  operatorWorkload: OperatorWorkloadRow[];
  stockSummaries: ItemStockSummary[];
  defectPareto: DefectParetoRow[];
  machineUtilization: MachineUtilizationRow[];
  priceVarianceAlerts: PriceVarianceAlert[];
  pendingQcOrders: ProductionOrder[];
  recentOrders: ProductionOrder[];
  anomalies: AnomalyAlert[];
}

function daysBetween(isoFrom: string, isoTo: string): number | null {
  if (!isoFrom || !isoTo) return null;
  const a = Date.parse(isoFrom);
  const b = Date.parse(isoTo);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

function inDateRange(dateStr: string, filter?: AnalyticsFilter): boolean {
  if (!filter?.dateFrom && !filter?.dateTo) return true;
  if (!dateStr) return false;
  if (filter.dateFrom && dateStr < filter.dateFrom) return false;
  if (filter.dateTo && dateStr > filter.dateTo) return false;
  return true;
}

export function computeDashboardAnalytics(
  data: ErpDataset,
  filter?: AnalyticsFilter
): DashboardAnalytics {
  const today = new Date().toISOString().slice(0, 10);
  const cutoff30d = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

  // Filtered transactional slices when a dashboard period is selected
  const filteredOrders = data.productionOrders.filter((po) =>
    inDateRange(po.startDate || po.endDate || '', filter)
  );
  const filteredTransactions = data.inventoryTransactions.filter((tx) =>
    inDateRange(tx.transactionDate || '', filter)
  );
  const filteredQc = data.qualityControl.filter((qc) =>
    inDateRange(qc.inspectionDate || '', filter)
  );
  const filteredExpenses = data.expenses.filter((exp) =>
    inDateRange(exp.date || '', filter)
  );
  const filteredPurchases = data.purchases.filter((p) =>
    inDateRange(p.deliveryDate || '', filter)
  );
  const filteredMaintenance = data.maintenanceLogs.filter((m) =>
    inDateRange(m.maintenanceDate || '', filter)
  );

  // 1. Perpetual Inventory Ledger Math (always compute current physical on-hand from full ledger, plus period movement series)
  const txByItem = new Map<
    string,
    { inQty: number; outQty: number; adjustQty: number; out30d: number }
  >();

  for (const tx of data.inventoryTransactions) {
    const entry = txByItem.get(tx.itemId) || { inQty: 0, outQty: 0, adjustQty: 0, out30d: 0 };
    if (tx.transactionType === 'IN') {
      entry.inQty += tx.quantity;
    } else if (tx.transactionType === 'OUT') {
      entry.outQty += tx.quantity;
      if (tx.transactionDate >= cutoff30d) {
        entry.out30d += tx.quantity;
      }
    } else {
      entry.adjustQty += tx.quantity;
    }
    txByItem.set(tx.itemId, entry);
  }

  const movementMonthBuckets = new Map<
    string,
    { inQty: number; outQty: number; adjustQty: number }
  >();
  for (const tx of filteredTransactions) {
    const month = (tx.transactionDate || '').slice(0, 7) || 'Unknown';
    const b = movementMonthBuckets.get(month) || { inQty: 0, outQty: 0, adjustQty: 0 };
    if (tx.transactionType === 'IN') b.inQty += tx.quantity;
    else if (tx.transactionType === 'OUT') b.outQty += tx.quantity;
    else b.adjustQty += tx.quantity;
    movementMonthBuckets.set(month, b);
  }

  const inventoryMovementsMonthly: MonthlyMovementRow[] = Array.from(movementMonthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([month, v]) => ({
      month,
      inQty: Math.round(v.inQty * 10) / 10,
      outQty: Math.round(v.outQty * 10) / 10,
      adjustQty: Math.round(v.adjustQty * 10) / 10,
    }));

  const stockSummaries: ItemStockSummary[] = data.items.map((item) => {
    const sums = txByItem.get(item.id) || { inQty: 0, outQty: 0, adjustQty: 0, out30d: 0 };
    const onHand = sums.inQty - sums.outQty + sums.adjustQty;
    const avgDailyUsage30d = sums.out30d / 30;
    const daysOfSupply =
      avgDailyUsage30d > 0 && onHand > 0 ? Math.round((onHand / avgDailyUsage30d) * 10) / 10 : null;
    const health: ItemStockSummary['health'] =
      onHand <= 0 ? 'CRITICAL' : onHand <= item.reorderLevel ? 'LOW' : 'HEALTHY';

    return {
      item,
      totalIn: sums.inQty,
      totalOut: sums.outQty,
      totalAdjust: sums.adjustQty,
      onHand,
      avgDailyUsage30d,
      daysOfSupply,
      stockValue: Math.max(0, onHand) * item.standardCost,
      health,
    };
  });

  const typeOrder: ItemType[] = ['RAW', 'WIP', 'FINISHED', 'CONSUMABLE'];
  const stockByType: StockByTypeRow[] = typeOrder.map((t) => {
    const rows = stockSummaries.filter((s) => s.item.itemType === t);
    return {
      type: t,
      skuCount: rows.length,
      units: rows.reduce((acc, r) => acc + Math.max(0, r.onHand), 0),
      value: rows.reduce((acc, r) => acc + r.stockValue, 0),
    };
  });

  const totalOnHandUnits = stockSummaries.reduce((acc, s) => acc + Math.max(0, s.onHand), 0);
  const totalStockValuation = stockSummaries.reduce((acc, s) => acc + s.stockValue, 0);
  const lowStockCount = stockSummaries.filter((s) => s.health === 'LOW').length;
  const criticalStockCount = stockSummaries.filter((s) => s.health === 'CRITICAL').length;

  // 2. Production Orders & Attainment
  const statusMap = new Map<string, number>();
  const prodMonthMap = new Map<string, { planned: number; actual: number; orders: number }>();
  const operatorMap = new Map<
    string,
    { ordersCount: number; completedCount: number; plannedUnits: number; actualUnits: number }
  >();

  let totalPlannedUnits = 0;
  let totalProducedUnits = 0;
  let pendingOrders = 0;
  let inProgressOrders = 0;
  let completedOrders = 0;
  let onHoldOrders = 0;
  let cancelledOrders = 0;

  for (const po of filteredOrders) {
    statusMap.set(po.status, (statusMap.get(po.status) || 0) + 1);
    if (po.status === 'Pending') pendingOrders++;
    if (po.status === 'In Progress') inProgressOrders++;
    if (po.status === 'Completed') completedOrders++;
    if (po.status === 'On Hold') onHoldOrders++;
    if (po.status === 'Cancelled') cancelledOrders++;
    if (po.status !== 'Cancelled') {
      totalPlannedUnits += po.plannedQty || 0;
      totalProducedUnits += po.actualQty || 0;

      const m = (po.startDate || po.endDate || '').slice(0, 7) || 'Unknown';
      const mb = prodMonthMap.get(m) || { planned: 0, actual: 0, orders: 0 };
      mb.planned += po.plannedQty || 0;
      mb.actual += po.actualQty || 0;
      mb.orders += 1;
      prodMonthMap.set(m, mb);

      const op = po.operatorName?.trim() || 'Unassigned';
      const ob = operatorMap.get(op) || {
        ordersCount: 0,
        completedCount: 0,
        plannedUnits: 0,
        actualUnits: 0,
      };
      ob.ordersCount += 1;
      if (po.status === 'Completed') ob.completedCount += 1;
      ob.plannedUnits += po.plannedQty || 0;
      ob.actualUnits += po.actualQty || 0;
      operatorMap.set(op, ob);
    }
  }

  const planAttainmentPct =
    totalPlannedUnits > 0 ? Math.round((totalProducedUnits / totalPlannedUnits) * 1000) / 10 : 0;
  const productionByStatus = Array.from(statusMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  const productionTrendMonthly: MonthlyProductionRow[] = Array.from(prodMonthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([month, v]) => ({
      month,
      planned: v.planned,
      actual: v.actual,
      orders: v.orders,
    }));

  const operatorWorkload: OperatorWorkloadRow[] = Array.from(operatorMap.entries())
    .map(([operatorName, v]) => ({
      operatorName,
      ordersCount: v.ordersCount,
      completedCount: v.completedCount,
      plannedUnits: v.plannedUnits,
      actualUnits: v.actualUnits,
      attainmentPct:
        v.plannedUnits > 0 ? Math.round((v.actualUnits / v.plannedUnits) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.actualUnits - a.actualUnits);

  const recentOrders = [...filteredOrders]
    .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))
    .slice(0, 6);

  // 3. Machine Utilization & Maintenance Watchlist
  const machineUtilization: MachineUtilizationRow[] = data.machines.map((machine) => {
    const orders = filteredOrders.filter(
      (po) =>
        (po.machineId && po.machineId === machine.id) ||
        po.machineName.toLowerCase() === machine.machineName.toLowerCase()
    );
    const totalProduced = orders.reduce((acc, o) => acc + (o.actualQty || 0), 0);
    const plannedUnits = orders.reduce((acc, o) => acc + (o.plannedQty || 0), 0);
    const activeDays = Math.max(
      1,
      orders.reduce((acc, o) => {
        const diff = daysBetween(o.startDate, o.endDate);
        return acc + (diff !== null && diff > 0 ? diff : 1);
      }, 0)
    );
    const denom = machine.capacityPerDay > 0 ? machine.capacityPerDay * activeDays : 0;
    const utilizationPct =
      denom > 0 ? Math.min(150, Math.round((totalProduced / denom) * 1000) / 10) : 0;

    const maintenanceDaysLeft = daysBetween(today, machine.nextMaintenance);
    let maintenanceAlert: MachineUtilizationRow['maintenanceAlert'] = 'UNSCHEDULED';
    if (maintenanceDaysLeft !== null) {
      if (maintenanceDaysLeft < 0) maintenanceAlert = 'OVERDUE';
      else if (maintenanceDaysLeft <= 7) maintenanceAlert = 'DUE_SOON';
      else maintenanceAlert = 'OK';
    }

    return {
      machine,
      totalProduced,
      plannedUnits,
      utilizationPct,
      maintenanceDaysLeft,
      maintenanceAlert,
    };
  });

  const activeMachines = data.machines.filter((m) => m.status === 'Active').length;
  const machineAvailabilityPct =
    data.machines.length > 0 ? Math.round((activeMachines / data.machines.length) * 1000) / 10 : 0;
  const maintenanceAlertCount = machineUtilization.filter(
    (m) => m.maintenanceAlert === 'OVERDUE' || m.maintenanceAlert === 'DUE_SOON'
  ).length;
  const totalMaintenanceCost = filteredMaintenance.reduce((acc, l) => acc + (l.cost || 0), 0);

  // 4. Quality Control: First Pass Yield, Defect Pareto, Pending QC Orders
  let totalChecked = 0;
  let totalDefective = 0;
  let qcPassCount = 0;
  let qcFailCount = 0;
  const defectMap = new Map<string, number>();
  const inspectedOrderIds = new Set<string>();
  const inspectedPoCodes = new Set<string>();

  for (const qc of filteredQc) {
    if (qc.productionOrderId) inspectedOrderIds.add(qc.productionOrderId);
    if (qc.orderId) inspectedPoCodes.add(qc.orderId);
    totalChecked += qc.qtyChecked || 0;
    totalDefective += qc.qtyDefective || 0;
    if (qc.qcStatus === 'Pass') qcPassCount++;
    else qcFailCount++;

    if (qc.qtyDefective > 0) {
      const key = qc.defectType?.trim() || 'Unspecified';
      defectMap.set(key, (defectMap.get(key) || 0) + qc.qtyDefective);
    }
  }

  for (const qc of data.qualityControl) {
    if (qc.productionOrderId) inspectedOrderIds.add(qc.productionOrderId);
    if (qc.orderId) inspectedPoCodes.add(qc.orderId);
  }

  const pendingQcOrders = data.productionOrders
    .filter(
      (po) =>
        (po.status === 'Completed' || po.status === 'In Progress') &&
        !inspectedOrderIds.has(po.id) &&
        !inspectedPoCodes.has(po.poId)
    )
    .slice(0, 6);

  const defectRatePct = totalChecked > 0 ? Math.round((totalDefective / totalChecked) * 1000) / 10 : 0;
  const fpyPct =
    totalChecked > 0 ? Math.round(((totalChecked - totalDefective) / totalChecked) * 1000) / 10 : 100;

  const sortedDefects = Array.from(defectMap.entries()).sort((a, b) => b[1] - a[1]);
  let runningDefect = 0;
  const defectPareto: DefectParetoRow[] = sortedDefects.map(([defectType, defectiveQty]) => {
    runningDefect += defectiveQty;
    const sharePct = totalDefective > 0 ? Math.round((defectiveQty / totalDefective) * 1000) / 10 : 0;
    const cumulativePct =
      totalDefective > 0 ? Math.round((runningDefect / totalDefective) * 1000) / 10 : 0;
    return { defectType, defectiveQty, sharePct, cumulativePct };
  });

  // 5. Chronological Monthly Expenses & Category Breakdown
  const monthBuckets = new Map<string, { paidApproved: number; pending: number }>();
  const expCatMap = new Map<string, { amount: number; count: number }>();
  let approvedAndPaidExpenses = 0;
  let pendingExpenses = 0;

  for (const exp of filteredExpenses) {
    if (exp.status === 'Rejected') continue;
    const month = (exp.date || '').slice(0, 7) || 'Unknown';
    const bucket = monthBuckets.get(month) || { paidApproved: 0, pending: 0 };
    if (exp.status === 'Paid' || exp.status === 'Approved') {
      bucket.paidApproved += exp.amount || 0;
      approvedAndPaidExpenses += exp.amount || 0;

      const cat = exp.category?.trim() || 'Uncategorized';
      const cb = expCatMap.get(cat) || { amount: 0, count: 0 };
      cb.amount += exp.amount || 0;
      cb.count += 1;
      expCatMap.set(cat, cb);
    } else {
      bucket.pending += exp.amount || 0;
      pendingExpenses += exp.amount || 0;
    }
    monthBuckets.set(month, bucket);
  }

  // Confirmed operating expenses strictly exclude Pending and Rejected requests
  const totalOperatingExpenses = approvedAndPaidExpenses;

  const monthlyExpensesAsc = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([month, b]) => ({
      month,
      paidApproved: Math.round(b.paidApproved * 100) / 100,
      pending: Math.round(b.pending * 100) / 100,
      total: Math.round((b.paidApproved + b.pending) * 100) / 100,
    }));

  const expenseByCategory: ExpenseCategoryRow[] = Array.from(expCatMap.entries())
    .map(([category, v]) => ({ category, amount: v.amount, count: v.count }))
    .sort((a, b) => b.amount - a.amount);

  // 6. Procurement & Supplier Performance + Price Variance
  const itemPrices = new Map<string, number[]>();
  const supMap = new Map<
    string,
    { company: string; ordersCount: number; receivedCount: number; totalSpend: number }
  >();

  let totalPurchasesSpend = 0;
  let unreceivedPurchasesCount = 0;

  for (const p of filteredPurchases) {
    totalPurchasesSpend += p.totalCost || 0;
    if (!p.receivedToInventory) unreceivedPurchasesCount++;

    if (p.unitPrice > 0) {
      const list = itemPrices.get(p.itemName) || [];
      list.push(p.unitPrice);
      itemPrices.set(p.itemName, list);
    }

    const supKey = p.supplierName || 'Unknown Vendor';
    const sb = supMap.get(supKey) || {
      company: '',
      ordersCount: 0,
      receivedCount: 0,
      totalSpend: 0,
    };
    sb.ordersCount += 1;
    if (p.receivedToInventory) sb.receivedCount += 1;
    sb.totalSpend += p.totalCost || 0;
    supMap.set(supKey, sb);
  }

  const supplierPerformance: SupplierPerformanceRow[] = Array.from(supMap.entries())
    .map(([supplierName, v]) => {
      const supObj = data.suppliers.find((s) => s.supplierName === supplierName);
      return {
        supplierName,
        company: supObj?.company || v.company || '—',
        ordersCount: v.ordersCount,
        receivedCount: v.receivedCount,
        totalSpend: v.totalSpend,
      };
    })
    .sort((a, b) => b.totalSpend - a.totalSpend);

  const priceVarianceAlerts: PriceVarianceAlert[] = [];
  for (const p of filteredPurchases) {
    const prices = itemPrices.get(p.itemName) || [];
    if (prices.length < 2) continue;
    const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
    if (avg <= 0) continue;
    const variancePct = Math.round(((p.unitPrice - avg) / avg) * 1000) / 10;
    if (variancePct >= 10) {
      priceVarianceAlerts.push({
        purchaseId: p.id,
        poNumber: p.poNumber,
        itemName: p.itemName,
        supplierName: p.supplierName,
        unitPrice: p.unitPrice,
        baselineAvgPrice: Math.round(avg * 100) / 100,
        variancePct,
        deliveryDate: p.deliveryDate,
      });
    }
  }

  // 7. Anomaly Detection (Z-score & Threshold Alerts)
  const anomalies: AnomalyAlert[] = [];

  for (const s of stockSummaries) {
    if (s.health === 'CRITICAL') {
      anomalies.push({
        id: `stock-crit-${s.item.id}`,
        domain: 'Inventory',
        severity: 'critical',
        title: `Stockout on ${s.item.itemName}`,
        detail: `On-hand balance is ${s.onHand.toFixed(1)} ${s.item.unit} (reorder threshold ${s.item.reorderLevel}).`,
        metric: `${s.onHand.toFixed(1)} ${s.item.unit}`,
      });
    } else if (s.health === 'LOW') {
      anomalies.push({
        id: `stock-low-${s.item.id}`,
        domain: 'Inventory',
        severity: 'warning',
        title: `Reorder triggered for ${s.item.itemName}`,
        detail:
          s.daysOfSupply !== null
            ? `Estimated ${s.daysOfSupply} days of supply left at current burn rate.`
            : `On-hand (${s.onHand.toFixed(1)}) is below reorder point (${s.item.reorderLevel}).`,
        metric: `${s.onHand.toFixed(1)} ${s.item.unit}`,
      });
    }
  }

  for (const m of machineUtilization) {
    if (m.maintenanceAlert === 'OVERDUE') {
      anomalies.push({
        id: `maint-over-${m.machine.id}`,
        domain: 'Maintenance',
        severity: 'critical',
        title: `Overdue service: ${m.machine.machineName}`,
        detail: `Scheduled maintenance date ${m.machine.nextMaintenance} has passed.`,
        metric: `${Math.abs(m.maintenanceDaysLeft || 0)}d overdue`,
      });
    } else if (m.maintenanceAlert === 'DUE_SOON') {
      anomalies.push({
        id: `maint-due-${m.machine.id}`,
        domain: 'Maintenance',
        severity: 'warning',
        title: `Upcoming service: ${m.machine.machineName}`,
        detail: `Preventive maintenance due on ${m.machine.nextMaintenance}.`,
        metric: `${m.maintenanceDaysLeft}d left`,
      });
    }
  }

  const validExp = filteredExpenses.filter((e) => e.status !== 'Rejected' && e.amount > 0);
  if (validExp.length >= 4) {
    const mean = validExp.reduce((a, b) => a + b.amount, 0) / validExp.length;
    const variance =
      validExp.reduce((acc, e) => acc + Math.pow(e.amount - mean, 2), 0) / validExp.length;
    const std = Math.sqrt(variance);
    if (std > 0) {
      for (const e of validExp) {
        const z = (e.amount - mean) / std;
        if (z >= 1.8) {
          anomalies.push({
            id: `exp-z-${e.id}`,
            domain: 'Expense',
            severity: 'warning',
            title: `Expense spike in ${e.category}`,
            detail: `${e.description || e.vendor || 'Transaction'} on ${e.date} is ${z.toFixed(1)}σ above mean.`,
            metric: `${e.amount.toLocaleString()}`,
          });
        }
      }
    }
  }

  for (const qc of filteredQc) {
    if (qc.qtyChecked > 0 && qc.qtyDefective / qc.qtyChecked > 0.1) {
      const rate = ((qc.qtyDefective / qc.qtyChecked) * 100).toFixed(1);
      anomalies.push({
        id: `qc-spike-${qc.id}`,
        domain: 'Quality',
        severity: 'critical',
        title: `High defect rate on Order ${qc.orderId}`,
        detail: `${qc.qtyDefective} of ${qc.qtyChecked} inspected units failed (${qc.defectType || 'defect'}).`,
        metric: `${rate}% defect`,
      });
    }
  }

  return {
    totalProductionOrders: filteredOrders.length,
    pendingOrders,
    inProgressOrders,
    completedOrders,
    onHoldOrders,
    cancelledOrders,
    totalPlannedUnits,
    totalProducedUnits,
    planAttainmentPct,
    totalMachines: data.machines.length,
    activeMachines,
    maintenanceAlertCount,
    machineAvailabilityPct,
    totalMaintenanceCost,
    totalEmployees: data.employees.length,
    totalSuppliers: data.suppliers.length,
    totalOnHandUnits,
    totalStockValuation,
    lowStockCount,
    criticalStockCount,
    approvedAndPaidExpenses,
    pendingExpenses,
    totalOperatingExpenses,
    totalPurchasesSpend,
    totalPurchasesCount: filteredPurchases.length,
    unreceivedPurchasesCount,
    fpyPct,
    defectRatePct,
    totalInspections: filteredQc.length,
    qcPassCount,
    qcFailCount,
    productionByStatus,
    productionTrendMonthly,
    inventoryMovementsMonthly,
    stockByType,
    monthlyExpensesAsc,
    expenseByCategory,
    supplierPerformance,
    operatorWorkload,
    stockSummaries,
    defectPareto,
    machineUtilization,
    priceVarianceAlerts,
    pendingQcOrders,
    recentOrders,
    anomalies: anomalies.slice(0, 12),
  };
}
