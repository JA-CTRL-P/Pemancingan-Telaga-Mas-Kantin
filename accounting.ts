import {
  DebtPayment,
  Expense,
  MasterItem,
  Transaction,
  UnitFilter,
} from '../types';
import { MONTH_NAMES_ID, MONTH_NAMES_SHORT } from './formatters';

export interface FinancialKpiSummary {
  pemancinganRevenue: number;
  kantinRevenue: number;
  totalRevenue: number;
  pemancinganHpp: number;
  kantinHpp: number;
  totalHpp: number;
  pemancinganExpense: number;
  kantinExpense: number;
  sharedExpense: number;
  totalExpense: number;
  netProfit: number;
  filteredRevenue: number;
  filteredExpense: number;
  filteredNetProfit: number;
  cashReceivedTotal: number;
  cashFromSales: number;
  cashFromDebtSettlements: number;
  openReceivablesAllTime: number;
  openReceivablesInPeriod: number;
  transactionCount: number;
  expenseCount: number;
}

export interface DailySummaryRow {
  date: string;
  pemancinganRevenue: number;
  kantinRevenue: number;
  totalRevenue: number;
  pemancinganExpense: number;
  kantinExpense: number;
  sharedExpense: number;
  totalExpense: number;
  pemancinganProfit: number;
  kantinProfit: number;
  netProfit: number;
  txCount: number;
}

export interface MonthlySummaryRow {
  monthIndex: number;
  monthKey: string; // YYYY-MM
  monthName: string;
  monthShort: string;
  pemancinganRevenue: number;
  kantinRevenue: number;
  totalRevenue: number;
  pemancinganExpense: number;
  kantinExpense: number;
  sharedExpense: number;
  totalExpense: number;
  netProfit: number;
}

export interface ItemSalesRow {
  itemId: string;
  itemName: string;
  unit: 'Pemancingan' | 'Kantin';
  category: string;
  unitLabel: string;
  qtySold: number;
  revenue: number;
  hpp: number;
  grossProfit: number;
}

function enumerateDates(startDate: string, endDate: string): string[] {
  if (!startDate || !endDate || startDate > endDate) return [];
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0 || diffDays > 62) return [];

  const dates: string[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

export function computeKpiSummary(
  transactions: Transaction[],
  expenses: Expense[],
  debtPayments: DebtPayment[],
  startDate: string,
  endDate: string,
  unitFilter: UnitFilter
): FinancialKpiSummary {
  const txInPeriod = transactions.filter(
    (t) => t.transactionDate >= startDate && t.transactionDate <= endDate
  );
  const expInPeriod = expenses.filter(
    (e) => e.expenseDate >= startDate && e.expenseDate <= endDate
  );
  const paymentsInPeriod = debtPayments.filter(
    (p) => p.paymentDate >= startDate && p.paymentDate <= endDate
  );

  // Sum of debt payments per transaction ID (all-time) to determine initial DP on Kredit sales
  const paymentSumByTx = new Map<string, number>();
  for (const p of debtPayments) {
    paymentSumByTx.set(p.transactionId, (paymentSumByTx.get(p.transactionId) || 0) + p.amount);
  }

  let pemancinganRevenue = 0;
  let kantinRevenue = 0;
  let pemancinganHpp = 0;
  let kantinHpp = 0;
  let cashFromSales = 0;
  let openReceivablesInPeriod = 0;

  for (const t of txInPeriod) {
    pemancinganRevenue += t.pemancinganRevenue;
    kantinRevenue += t.kantinRevenue;
    pemancinganHpp += t.pemancinganHpp;
    kantinHpp += t.kantinHpp;
    openReceivablesInPeriod += t.remainingDebt;

    if (t.paymentMethod !== 'Kredit') {
      cashFromSales += t.paidAmount;
    } else {
      const laterPayments = paymentSumByTx.get(t.id) || 0;
      const initialDp = Math.max(0, t.paidAmount - laterPayments);
      cashFromSales += initialDp;
    }
  }

  let cashFromDebtSettlements = 0;
  for (const p of paymentsInPeriod) {
    cashFromDebtSettlements += p.amount;
  }

  let pemancinganExpense = 0;
  let kantinExpense = 0;
  let sharedExpense = 0;
  for (const e of expInPeriod) {
    if (e.unit === 'Pemancingan') pemancinganExpense += e.amount;
    else if (e.unit === 'Kantin') kantinExpense += e.amount;
    else sharedExpense += e.amount;
  }

  let openReceivablesAllTime = 0;
  for (const t of transactions) {
    if (t.remainingDebt > 0) {
      openReceivablesAllTime += t.remainingDebt;
    }
  }

  const totalRevenue = pemancinganRevenue + kantinRevenue;
  const totalHpp = pemancinganHpp + kantinHpp;
  const totalExpense = pemancinganExpense + kantinExpense + sharedExpense;
  const netProfit = totalRevenue - totalExpense;

  let filteredRevenue = totalRevenue;
  let filteredExpense = totalExpense;
  if (unitFilter === 'Pemancingan') {
    filteredRevenue = pemancinganRevenue;
    filteredExpense = pemancinganExpense;
  } else if (unitFilter === 'Kantin') {
    filteredRevenue = kantinRevenue;
    filteredExpense = kantinExpense;
  }

  return {
    pemancinganRevenue,
    kantinRevenue,
    totalRevenue,
    pemancinganHpp,
    kantinHpp,
    totalHpp,
    pemancinganExpense,
    kantinExpense,
    sharedExpense,
    totalExpense,
    netProfit,
    filteredRevenue,
    filteredExpense,
    filteredNetProfit: filteredRevenue - filteredExpense,
    cashReceivedTotal: cashFromSales + cashFromDebtSettlements,
    cashFromSales,
    cashFromDebtSettlements,
    openReceivablesAllTime,
    openReceivablesInPeriod,
    transactionCount: txInPeriod.length,
    expenseCount: expInPeriod.length,
  };
}

export function computeDailySummary(
  transactions: Transaction[],
  expenses: Expense[],
  startDate: string,
  endDate: string
): DailySummaryRow[] {
  const map = new Map<string, DailySummaryRow>();
  const ensureRow = (date: string): DailySummaryRow => {
    let row = map.get(date);
    if (!row) {
      row = {
        date,
        pemancinganRevenue: 0,
        kantinRevenue: 0,
        totalRevenue: 0,
        pemancinganExpense: 0,
        kantinExpense: 0,
        sharedExpense: 0,
        totalExpense: 0,
        pemancinganProfit: 0,
        kantinProfit: 0,
        netProfit: 0,
        txCount: 0,
      };
      map.set(date, row);
    }
    return row;
  };

  for (const d of enumerateDates(startDate, endDate)) {
    ensureRow(d);
  }

  for (const t of transactions) {
    if (t.transactionDate < startDate || t.transactionDate > endDate) continue;
    const row = ensureRow(t.transactionDate);
    row.pemancinganRevenue += t.pemancinganRevenue;
    row.kantinRevenue += t.kantinRevenue;
    row.totalRevenue += t.totalAmount;
    row.txCount += 1;
  }

  for (const e of expenses) {
    if (e.expenseDate < startDate || e.expenseDate > endDate) continue;
    const row = ensureRow(e.expenseDate);
    if (e.unit === 'Pemancingan') row.pemancinganExpense += e.amount;
    else if (e.unit === 'Kantin') row.kantinExpense += e.amount;
    else row.sharedExpense += e.amount;
    row.totalExpense += e.amount;
  }

  const rows = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  for (const r of rows) {
    r.pemancinganProfit = r.pemancinganRevenue - r.pemancinganExpense;
    r.kantinProfit = r.kantinRevenue - r.kantinExpense;
    r.netProfit = r.totalRevenue - r.totalExpense;
  }
  return rows;
}

export function computeMonthlySummary(
  transactions: Transaction[],
  expenses: Expense[],
  year: number
): { rows: MonthlySummaryRow[]; annualTotal: MonthlySummaryRow } {
  const yearStr = String(year);
  const rows: MonthlySummaryRow[] = MONTH_NAMES_ID.map((monthName, idx) => ({
    monthIndex: idx,
    monthKey: `${yearStr}-${String(idx + 1).padStart(2, '0')}`,
    monthName,
    monthShort: MONTH_NAMES_SHORT[idx],
    pemancinganRevenue: 0,
    kantinRevenue: 0,
    totalRevenue: 0,
    pemancinganExpense: 0,
    kantinExpense: 0,
    sharedExpense: 0,
    totalExpense: 0,
    netProfit: 0,
  }));

  for (const t of transactions) {
    if (!t.transactionDate.startsWith(`${yearStr}-`)) continue;
    const mIdx = Number(t.transactionDate.slice(5, 7)) - 1;
    if (mIdx < 0 || mIdx > 11) continue;
    rows[mIdx].pemancinganRevenue += t.pemancinganRevenue;
    rows[mIdx].kantinRevenue += t.kantinRevenue;
    rows[mIdx].totalRevenue += t.totalAmount;
  }

  for (const e of expenses) {
    if (!e.expenseDate.startsWith(`${yearStr}-`)) continue;
    const mIdx = Number(e.expenseDate.slice(5, 7)) - 1;
    if (mIdx < 0 || mIdx > 11) continue;
    if (e.unit === 'Pemancingan') rows[mIdx].pemancinganExpense += e.amount;
    else if (e.unit === 'Kantin') rows[mIdx].kantinExpense += e.amount;
    else rows[mIdx].sharedExpense += e.amount;
    rows[mIdx].totalExpense += e.amount;
  }

  const annualTotal: MonthlySummaryRow = {
    monthIndex: -1,
    monthKey: yearStr,
    monthName: `TOTAL TAHUNAN ${yearStr}`,
    monthShort: yearStr,
    pemancinganRevenue: 0,
    kantinRevenue: 0,
    totalRevenue: 0,
    pemancinganExpense: 0,
    kantinExpense: 0,
    sharedExpense: 0,
    totalExpense: 0,
    netProfit: 0,
  };

  for (const r of rows) {
    r.netProfit = r.totalRevenue - r.totalExpense;
    annualTotal.pemancinganRevenue += r.pemancinganRevenue;
    annualTotal.kantinRevenue += r.kantinRevenue;
    annualTotal.totalRevenue += r.totalRevenue;
    annualTotal.pemancinganExpense += r.pemancinganExpense;
    annualTotal.kantinExpense += r.kantinExpense;
    annualTotal.sharedExpense += r.sharedExpense;
    annualTotal.totalExpense += r.totalExpense;
    annualTotal.netProfit += r.netProfit;
  }

  return { rows, annualTotal };
}

export function computeItemSales(
  transactions: Transaction[],
  startDate: string,
  endDate: string,
  unitFilter: UnitFilter
): ItemSalesRow[] {
  const map = new Map<string, ItemSalesRow>();

  for (const t of transactions) {
    if (t.transactionDate < startDate || t.transactionDate > endDate) continue;
    for (const item of t.items) {
      if (unitFilter !== 'Semua' && item.unit !== unitFilter) continue;
      const existing = map.get(item.itemId);
      if (!existing) {
        map.set(item.itemId, {
          itemId: item.itemId,
          itemName: item.itemName,
          unit: item.unit,
          category: item.category,
          unitLabel: item.unitLabel,
          qtySold: item.qty,
          revenue: item.subtotal,
          hpp: item.subtotalHpp,
          grossProfit: item.subtotal - item.subtotalHpp,
        });
      } else {
        existing.qtySold += item.qty;
        existing.revenue += item.subtotal;
        existing.hpp += item.subtotalHpp;
        existing.grossProfit = existing.revenue - existing.hpp;
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
}

export function computeUsedItemIds(transactions: Transaction[]): Set<string> {
  const used = new Set<string>();
  for (const t of transactions) {
    for (const item of t.items) {
      used.add(item.itemId);
    }
  }
  return used;
}

export function getLowStockItems(items: MasterItem[]): MasterItem[] {
  return items.filter(
    (item) =>
      item.isActive &&
      item.itemType === 'Barang Fisik' &&
      item.stockCurrent <= item.minStockAlert
  );
}
