import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CreditCard, Download, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { DateFilterState, DebtPayment, Expense, Transaction } from '../types';
import {
  computeDailySummary,
  computeItemSales,
  computeKpiSummary,
} from '../utils/accounting';
import {
  exportToCsv,
  formatDateID,
  formatNumber,
  formatRupiah,
  formatShortDateID,
} from '../utils/formatters';
import { FilterBar } from './FilterBar';

interface DailyReportViewProps {
  transactions: Transaction[];
  expenses: Expense[];
  debtPayments: DebtPayment[];
  filter: DateFilterState;
  onFilterChange: (next: DateFilterState) => void;
}

export const DailyReportView: React.FC<DailyReportViewProps> = ({
  transactions,
  expenses,
  debtPayments,
  filter,
  onFilterChange,
}) => {
  const kpi = useMemo(
    () =>
      computeKpiSummary(
        transactions,
        expenses,
        debtPayments,
        filter.startDate,
        filter.endDate,
        filter.unitFilter
      ),
    [transactions, expenses, debtPayments, filter]
  );

  const dailyRows = useMemo(
    () =>
      computeDailySummary(transactions, expenses, filter.startDate, filter.endDate).map(
        (r) => ({
          ...r,
          label: formatShortDateID(r.date),
        })
      ),
    [transactions, expenses, filter.startDate, filter.endDate]
  );

  const itemSales = useMemo(
    () =>
      computeItemSales(transactions, filter.startDate, filter.endDate, filter.unitFilter),
    [transactions, filter]
  );

  const dailyTotals = useMemo(() => {
    return dailyRows.reduce(
      (acc, r) => ({
        pemancinganRevenue: acc.pemancinganRevenue + r.pemancinganRevenue,
        kantinRevenue: acc.kantinRevenue + r.kantinRevenue,
        totalRevenue: acc.totalRevenue + r.totalRevenue,
        pemancinganExpense: acc.pemancinganExpense + r.pemancinganExpense,
        kantinExpense: acc.kantinExpense + r.kantinExpense,
        sharedExpense: acc.sharedExpense + r.sharedExpense,
        totalExpense: acc.totalExpense + r.totalExpense,
        netProfit: acc.netProfit + r.netProfit,
      }),
      {
        pemancinganRevenue: 0,
        kantinRevenue: 0,
        totalRevenue: 0,
        pemancinganExpense: 0,
        kantinExpense: 0,
        sharedExpense: 0,
        totalExpense: 0,
        netProfit: 0,
      }
    );
  }, [dailyRows]);

  const handleExportDailyCsv = () => {
    exportToCsv(
      `rekap-harian-telaga-mas-${filter.startDate}-sd-${filter.endDate}.csv`,
      [
        'Tanggal',
        'Pendapatan Pemancingan',
        'Pendapatan Kantin',
        'Total Pendapatan',
        'Pengeluaran Pemancingan',
        'Pengeluaran Kantin',
        'Pengeluaran Bersama',
        'Total Pengeluaran',
        'Laba Bersih Harian',
      ],
      dailyRows.map((r) => [
        r.date,
        r.pemancinganRevenue,
        r.kantinRevenue,
        r.totalRevenue,
        r.pemancinganExpense,
        r.kantinExpense,
        r.sharedExpense,
        r.totalExpense,
        r.netProfit,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Lagoon Header Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-teal-700/40">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Laporan Laba Rugi & Grafik Harian
          </h1>
          <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
            Grafik pendapatan vs pengeluaran per unit secara terpisah dan gabungan, serta penjualan item & laba kotor.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportDailyCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Unduh CSV Harian
        </button>
      </div>

      <FilterBar filter={filter} onChange={onFilterChange} />

      {/* Reconciled KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-white via-white to-teal-50/90 border border-teal-200/80 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-teal-900">Pendapatan Gabungan</p>
            <div className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(kpi.totalRevenue)}
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            {formatRupiah(kpi.pemancinganRevenue)} + {formatRupiah(kpi.kantinRevenue)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-rose-50/90 border border-rose-200/80 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-rose-900">Pengeluaran Gabungan</p>
            <div className="w-7 h-7 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
              <TrendingDown className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-rose-700">
            {formatRupiah(kpi.totalExpense)}
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            Pmc {formatRupiah(kpi.pemancinganExpense)} · Ktn {formatRupiah(kpi.kantinExpense)} · Bsm {formatRupiah(kpi.sharedExpense)}
          </p>
        </div>
        <div
          className={`bg-gradient-to-br from-white via-white ${
            kpi.netProfit >= 0
              ? 'to-emerald-50/90 border-emerald-200/80'
              : 'to-rose-50/90 border-rose-200/80'
          } border rounded-xl p-4 space-y-1.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-950">Laba Bersih Periode</p>
            <div
              className={`w-7 h-7 rounded-lg text-white flex items-center justify-center shrink-0 ${
                kpi.netProfit >= 0 ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <p
            className={`text-xl font-bold font-mono tabular-nums ${
              kpi.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatRupiah(kpi.netProfit)}
          </p>
          <p className="text-xs text-slate-600">Pendapatan - Pengeluaran</p>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-amber-50/90 border border-amber-200/80 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-950">Kas Diterima / Piutang</p>
            <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-teal-800">
            {formatRupiah(kpi.cashReceivedTotal)}
          </p>
          <p className="text-xs text-amber-700 font-mono tabular-nums font-medium">
            Piutang Aktif: {formatRupiah(kpi.openReceivablesAllTime)}
          </p>
        </div>
      </div>

      {/* 1. Separate Charts: Pemancingan & Kantin */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-gradient-to-r from-teal-50/80 via-white to-slate-50 border-b border-teal-100">
            <h2 className="text-base font-bold text-slate-900">
              Grafik Harian Unit Pemancingan
            </h2>
            <p className="text-xs text-slate-500">
              Pendapatan kolam/tiket/umpan/ikan vs pengeluaran unit pemancingan
            </p>
          </div>
          <div className="p-5">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `${Math.round(v / 1000)}rb`} />
                  <Tooltip formatter={(v: unknown, n: unknown) => [formatRupiah(Number(v) || 0), String(n)]} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="pemancinganRevenue" name="Pendapatan Pemancingan" fill="#0f766e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pemancinganExpense" name="Pengeluaran Pemancingan" fill="#e11d48" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="bg-white border border-sky-200/70 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-gradient-to-r from-sky-50/80 via-white to-slate-50 border-b border-sky-100">
            <h2 className="text-base font-bold text-slate-900">
              Grafik Harian Unit Kantin
            </h2>
            <p className="text-xs text-slate-500">
              Pendapatan makanan/minuman/camilan vs pengeluaran unit kantin
            </p>
          </div>
          <div className="p-5">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `${Math.round(v / 1000)}rb`} />
                  <Tooltip formatter={(v: unknown, n: unknown) => [formatRupiah(Number(v) || 0), String(n)]} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="kantinRevenue" name="Pendapatan Kantin" fill="#0284c7" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="kantinExpense" name="Pengeluaran Kantin" fill="#f97316" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Combined Daily Chart */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/70 border-b border-teal-100">
          <h2 className="text-base font-bold text-slate-900">
            Grafik Harian Gabungan (Pendapatan Pemancingan + Kantin vs Total Pengeluaran)
          </h2>
          <p className="text-xs text-slate-500">
            Batang bertumpuk pendapatan Pemancingan & Kantin dibandingkan total pengeluaran operasional harian.
          </p>
        </div>
        <div className="p-5">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `${Math.round(v / 1000)}rb`} />
                <Tooltip formatter={(v: unknown, n: unknown) => [formatRupiah(Number(v) || 0), String(n)]} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="pemancinganRevenue" name="Pendapatan Pemancingan" stackId="income" fill="#0f766e" />
                <Bar dataKey="kantinRevenue" name="Pendapatan Kantin" stackId="income" fill="#0284c7" radius={[4, 4, 0, 0]} />
                <Bar dataKey="totalExpense" name="Total Pengeluaran Harian" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 3. Reconciled Daily Table */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-teal-50/80 via-white to-slate-50 border-b border-teal-100">
          <h2 className="text-base font-bold text-slate-900">Tabel Rekap Harian</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
              <tr>
                <th className="px-3 py-3">Tanggal</th>
                <th className="px-3 py-3 text-right">Pend. Pemancingan</th>
                <th className="px-3 py-3 text-right">Pend. Kantin</th>
                <th className="px-3 py-3 text-right">Total Pendapatan</th>
                <th className="px-3 py-3 text-right">Biaya Pemancingan</th>
                <th className="px-3 py-3 text-right">Biaya Kantin</th>
                <th className="px-3 py-3 text-right">Biaya Bersama</th>
                <th className="px-3 py-3 text-right">Total Pengeluaran</th>
                <th className="px-3 py-3 text-right">Laba Bersih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dailyRows.map((r) => (
                <tr key={r.date} className="hover:bg-teal-50/30 transition-colors">
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-700 font-medium">
                    {formatDateID(r.date)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatRupiah(r.pemancinganRevenue)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatRupiah(r.kantinRevenue)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatRupiah(r.totalRevenue)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                    {formatRupiah(r.pemancinganExpense)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                    {formatRupiah(r.kantinExpense)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                    {formatRupiah(r.sharedExpense)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-rose-700">
                    {formatRupiah(r.totalExpense)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono tabular-nums font-bold ${
                      r.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {formatRupiah(r.netProfit)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-teal-50/80 font-bold text-slate-900 border-t-2 border-teal-200">
              <tr>
                <td className="px-3 py-3">TOTAL PERIODE</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(dailyTotals.pemancinganRevenue)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(dailyTotals.kantinRevenue)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(dailyTotals.totalRevenue)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(dailyTotals.pemancinganExpense)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(dailyTotals.kantinExpense)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(dailyTotals.sharedExpense)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-rose-700">
                  {formatRupiah(dailyTotals.totalExpense)}
                </td>
                <td
                  className={`px-3 py-3 text-right font-mono tabular-nums ${
                    dailyTotals.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatRupiah(dailyTotals.netProfit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* 4. Item Sales & Gross Profit Table */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-teal-50/80 via-white to-slate-50 border-b border-teal-100">
          <h2 className="text-base font-bold text-slate-900">
            Laporan Penjualan per Item & Laba Kotor ({filter.unitFilter})
          </h2>
        </div>
        {itemSales.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada penjualan item pada periode ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                <tr>
                  <th className="px-4 py-3">Item / Layanan</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Terjual</th>
                  <th className="px-4 py-3 text-right">Omzet</th>
                  <th className="px-4 py-3 text-right">Total HPP</th>
                  <th className="px-4 py-3 text-right">Laba Kotor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {itemSales.map((row) => (
                  <tr key={row.itemId} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-900">{row.itemName}</td>
                    <td
                      className={`px-4 py-3 text-xs font-semibold ${
                        row.unit === 'Pemancingan' ? 'text-teal-700' : 'text-sky-700'
                      }`}
                    >
                      {row.unit}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{row.category}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                      {formatNumber(row.qtySold)} {row.unitLabel}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(row.revenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                      {formatRupiah(row.hpp)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      {formatRupiah(row.grossProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
