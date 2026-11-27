import React, { useMemo, useState } from 'react';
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
import { Download, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { Expense, Transaction } from '../types';
import { computeMonthlySummary } from '../utils/accounting';
import { exportToCsv, formatRupiah, getTodayISO } from '../utils/formatters';

interface MonthlyReportViewProps {
  transactions: Transaction[];
  expenses: Expense[];
}

export const MonthlyReportView: React.FC<MonthlyReportViewProps> = ({
  transactions,
  expenses,
}) => {
  const currentYear = Number(getTodayISO().slice(0, 4));
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const yearOptions = useMemo(() => {
    const set = new Set<number>([currentYear - 1, currentYear, currentYear + 1]);
    for (const t of transactions) set.add(Number(t.transactionDate.slice(0, 4)));
    for (const e of expenses) set.add(Number(e.expenseDate.slice(0, 4)));
    return Array.from(set)
      .filter((y) => !isNaN(y) && y > 2000)
      .sort((a, b) => b - a);
  }, [transactions, expenses, currentYear]);

  const { rows, annualTotal } = useMemo(
    () => computeMonthlySummary(transactions, expenses, selectedYear),
    [transactions, expenses, selectedYear]
  );

  const handleExportCsv = () => {
    exportToCsv(
      `rekap-bulanan-telaga-mas-${selectedYear}.csv`,
      [
        'Bulan',
        'Omzet Pemancingan',
        'Omzet Kantin',
        'Total Omzet',
        'Pengeluaran Pemancingan',
        'Pengeluaran Kantin',
        'Pengeluaran Bersama',
        'Total Pengeluaran',
        'Laba Bersih Bulanan',
      ],
      [
        ...rows.map((r) => [
          r.monthName,
          r.pemancinganRevenue,
          r.kantinRevenue,
          r.totalRevenue,
          r.pemancinganExpense,
          r.kantinExpense,
          r.sharedExpense,
          r.totalExpense,
          r.netProfit,
        ]),
        [
          annualTotal.monthName,
          annualTotal.pemancinganRevenue,
          annualTotal.kantinRevenue,
          annualTotal.totalRevenue,
          annualTotal.pemancinganExpense,
          annualTotal.kantinExpense,
          annualTotal.sharedExpense,
          annualTotal.totalExpense,
          annualTotal.netProfit,
        ],
      ]
    );
  };

  return (
    <div className="space-y-6">
      {/* Lagoon Header Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-teal-700/40">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Laporan Rekapitulasi Bulanan (Laba Rugi)
          </h1>
          <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
            Perbandingan pendapatan, pengeluaran, dan laba bersih dari Januari hingga Desember secara otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-teal-100">Pilih Tahun:</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-3 py-2 text-sm font-mono font-semibold bg-white/15 border border-white/25 text-white rounded-xl focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y} className="text-slate-900">
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh CSV Tahunan
          </button>
        </div>
      </div>

      {/* Annual Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-white via-white to-teal-50/90 border border-teal-200/80 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-teal-900">Total Omzet Tahun {selectedYear}</p>
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(annualTotal.totalRevenue)}
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            Pemancingan {formatRupiah(annualTotal.pemancinganRevenue)} · Kantin {formatRupiah(annualTotal.kantinRevenue)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-rose-50/90 border border-rose-200/80 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-rose-900">Total Pengeluaran Tahun {selectedYear}</p>
            <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-rose-700">
            {formatRupiah(annualTotal.totalExpense)}
          </p>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            Pmc {formatRupiah(annualTotal.pemancinganExpense)} · Ktn {formatRupiah(annualTotal.kantinExpense)} · Bsm {formatRupiah(annualTotal.sharedExpense)}
          </p>
        </div>
        <div
          className={`bg-gradient-to-br from-white via-white ${
            annualTotal.netProfit >= 0
              ? 'to-emerald-50/90 border-emerald-200/80'
              : 'to-rose-50/90 border-rose-200/80'
          } border rounded-xl p-5 space-y-2`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-950">Laba Bersih Tahun {selectedYear}</p>
            <div
              className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${
                annualTotal.netProfit >= 0 ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-2xl font-bold font-mono tabular-nums ${
              annualTotal.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatRupiah(annualTotal.netProfit)}
          </p>
          <p className="text-xs text-slate-600">Total Omzet - Total Pengeluaran</p>
        </div>
      </div>

      {/* Monthly Bar Chart */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/70 border-b border-teal-100">
          <h2 className="text-base font-bold text-slate-900">
            Grafik Perbandingan Pendapatan, Pengeluaran & Laba Bersih ({selectedYear})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Rekap real-time 12 bulan penuh.
          </p>
        </div>
        <div className="p-5">
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="monthShort" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v) => `${Math.round(v / 1000)}rb`}
                />
                <Tooltip
                  formatter={(v: unknown, n: unknown) => [formatRupiah(Number(v) || 0), String(n)]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="totalRevenue" name="Total Pendapatan" fill="#0f766e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="totalExpense" name="Total Pengeluaran" fill="#e11d48" radius={[4, 4, 0, 0]} />
                <Bar dataKey="netProfit" name="Laba Bersih" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Recap Table */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-teal-50/80 via-white to-slate-50 border-b border-teal-100">
          <h2 className="text-base font-bold text-slate-900">
            Tabel Rekapitulasi Bulanan {selectedYear}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
              <tr>
                <th className="px-3 py-3">Bulan</th>
                <th className="px-3 py-3 text-right">Omzet Pemancingan</th>
                <th className="px-3 py-3 text-right">Omzet Kantin</th>
                <th className="px-3 py-3 text-right">Total Omzet</th>
                <th className="px-3 py-3 text-right">Biaya Pemancingan</th>
                <th className="px-3 py-3 text-right">Biaya Kantin</th>
                <th className="px-3 py-3 text-right">Biaya Bersama</th>
                <th className="px-3 py-3 text-right">Total Pengeluaran</th>
                <th className="px-3 py-3 text-right">Laba Bersih Bulanan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.monthKey} className="hover:bg-teal-50/30 transition-colors">
                  <td className="px-3 py-3 font-medium text-slate-900">{r.monthName}</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                    {formatRupiah(r.pemancinganRevenue)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                    {formatRupiah(r.kantinRevenue)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatRupiah(r.totalRevenue)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                    {formatRupiah(r.pemancinganExpense)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                    {formatRupiah(r.kantinExpense)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                    {formatRupiah(r.sharedExpense)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-rose-700">
                    {formatRupiah(r.totalExpense)}
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-mono tabular-nums font-bold ${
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
                <td className="px-3 py-3.5">{annualTotal.monthName}</td>
                <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                  {formatRupiah(annualTotal.pemancinganRevenue)}
                </td>
                <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                  {formatRupiah(annualTotal.kantinRevenue)}
                </td>
                <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                  {formatRupiah(annualTotal.totalRevenue)}
                </td>
                <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                  {formatRupiah(annualTotal.pemancinganExpense)}
                </td>
                <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                  {formatRupiah(annualTotal.kantinExpense)}
                </td>
                <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                  {formatRupiah(annualTotal.sharedExpense)}
                </td>
                <td className="px-3 py-3.5 text-right font-mono tabular-nums text-rose-700">
                  {formatRupiah(annualTotal.totalExpense)}
                </td>
                <td
                  className={`px-3 py-3.5 text-right font-mono tabular-nums ${
                    annualTotal.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatRupiah(annualTotal.netProfit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
