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
import {
  ArrowRight,
  CreditCard,
  Package,
  PlusCircle,
  Receipt,
  Store,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  ActiveMenu,
  DateFilterState,
  DebtPayment,
  Expense,
  MasterItem,
  Transaction,
} from '../types';
import {
  computeDailySummary,
  computeKpiSummary,
  getLowStockItems,
} from '../utils/accounting';
import { formatDateID, formatNumber, formatRupiah, formatShortDateID } from '../utils/formatters';
import { FilterBar } from './FilterBar';

interface DashboardViewProps {
  transactions: Transaction[];
  expenses: Expense[];
  debtPayments: DebtPayment[];
  masterItems: MasterItem[];
  filter: DateFilterState;
  onFilterChange: (next: DateFilterState) => void;
  onNavigate: (menu: ActiveMenu) => void;
  storeName?: string;
  profilePhoto?: string;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  transactions,
  expenses,
  debtPayments,
  masterItems,
  filter,
  onFilterChange,
  onNavigate,
  storeName = 'Pemancingan Telaga Mas & Kantin',
  profilePhoto = '',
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

  const lowStockItems = useMemo(() => getLowStockItems(masterItems), [masterItems]);

  const recentTransactions = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            t.transactionDate >= filter.startDate &&
            t.transactionDate <= filter.endDate &&
            (filter.unitFilter === 'Semua' ||
              (filter.unitFilter === 'Pemancingan' && t.pemancinganRevenue > 0) ||
              (filter.unitFilter === 'Kantin' && t.kantinRevenue > 0))
        )
        .slice(0, 6),
    [transactions, filter]
  );

  const unitLabel = filter.unitFilter === 'Semua' ? 'Gabungan' : filter.unitFilter;

  return (
    <div className="space-y-6">
      {/* Telaga Mas Lagoon Hero Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-5 border border-teal-700/40">
        <div className="flex items-center gap-4 min-w-0">
          {profilePhoto ? (
            <img
              src={profilePhoto}
              alt={storeName}
              className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-300/80 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Store className="w-7 h-7 text-amber-300" />
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-white leading-tight [text-wrap:balance]">
              Dashboard & Ringkasan Keuangan
            </h1>
            <p className="text-xs sm:text-sm text-teal-100">
              {storeName} · Periode {formatDateID(filter.startDate)} s.d. {formatDateID(filter.endDate)} · Unit {unitLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            Input Transaksi Kasir
          </button>
          <button
            type="button"
            onClick={() => onNavigate('expenses')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 border border-white/25 hover:bg-white/25 text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            Catat Pengeluaran
          </button>
        </div>
      </div>

      {/* Filters */}
      <FilterBar filter={filter} onChange={onFilterChange} />

      {/* 4 Primary Color-Tinted KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-white via-white to-teal-50/90 border border-teal-200/80 rounded-xl p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-teal-900">
              Total Pendapatan ({unitLabel})
            </span>
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(kpi.filteredRevenue)}
          </p>
          <div className="pt-1 text-xs text-slate-600 flex items-center gap-2 flex-wrap">
            <span>Pemancingan: <strong className="font-mono tabular-nums text-teal-800">{formatRupiah(kpi.pemancinganRevenue)}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Kantin: <strong className="font-mono tabular-nums text-sky-800">{formatRupiah(kpi.kantinRevenue)}</strong></span>
          </div>
        </div>

        <div className="bg-gradient-to-br from-white via-white to-rose-50/90 border border-rose-200/80 rounded-xl p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-rose-900">
              Total Pengeluaran ({unitLabel})
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-rose-700">
            {formatRupiah(kpi.filteredExpense)}
          </p>
          <div className="pt-1 text-xs text-slate-600 flex items-center gap-2 flex-wrap">
            <span>Pemancingan: <strong className="font-mono tabular-nums">{formatRupiah(kpi.pemancinganExpense)}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Kantin: <strong className="font-mono tabular-nums">{formatRupiah(kpi.kantinExpense)}</strong></span>
            {kpi.sharedExpense > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Bersama: <strong className="font-mono tabular-nums">{formatRupiah(kpi.sharedExpense)}</strong></span>
              </>
            )}
          </div>
        </div>

        <div
          className={`bg-gradient-to-br from-white via-white ${
            kpi.filteredNetProfit >= 0
              ? 'to-emerald-50/90 border-emerald-200/80'
              : 'to-rose-50/90 border-rose-200/80'
          } border rounded-xl p-5 space-y-2.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-950">
              Laba Bersih ({unitLabel})
            </span>
            <div
              className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${
                kpi.filteredNetProfit >= 0 ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-2xl font-bold font-mono tabular-nums ${
              kpi.filteredNetProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatRupiah(kpi.filteredNetProfit)}
          </p>
          <div className="pt-1 text-xs text-slate-600">
            {kpi.transactionCount} nota transaksi · {kpi.expenseCount} catatan biaya
          </div>
        </div>

        <div className="bg-gradient-to-br from-white via-white to-amber-50/90 border border-amber-200/80 rounded-xl p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-amber-950">
              Kas Diterima & Piutang Terbuka
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(kpi.cashReceivedTotal)}
          </p>
          <div className="pt-1 text-xs text-slate-600 flex items-center justify-between gap-2">
            <span>
              Piutang Aktif:{' '}
              <strong className="font-mono tabular-nums text-amber-700">
                {formatRupiah(kpi.openReceivablesAllTime)}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('receivables')}
              className="text-teal-700 hover:text-teal-800 font-semibold underline cursor-pointer whitespace-nowrap"
            >
              Kelola
            </button>
          </div>
        </div>
      </div>

      {/* Main Chart + Side Operational Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Daily Combined Chart */}
        <div className="xl:col-span-8 bg-white border border-teal-200/70 rounded-xl overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/70 border-b border-teal-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Grafik Harian Pendapatan vs Pengeluaran ({unitLabel})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan kontribusi Pemancingan dan Kantin dibandingkan total pengeluaran harian.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('daily-report')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer whitespace-nowrap"
            >
              Lihat Laporan Terpisah
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-5">
            <div className="h-80 w-full">
              {dailyRows.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 text-sm">
                  Belum ada data transaksi atau pengeluaran pada rentang tanggal ini.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyRows} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickFormatter={(v) => `${Math.round(v / 1000)}rb`}
                    />
                    <Tooltip
                      formatter={(value: unknown, name: unknown) => [
                        formatRupiah(Number(value) || 0),
                        String(name),
                      ]}
                      labelFormatter={(label) => `Tanggal ${label}`}
                      contentStyle={{
                        borderRadius: '0.75rem',
                        borderColor: '#cbd5e1',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    {filter.unitFilter !== 'Kantin' && (
                      <Bar
                        dataKey="pemancinganRevenue"
                        name="Pendapatan Pemancingan"
                        stackId="rev"
                        fill="#0f766e"
                        radius={[0, 0, 0, 0]}
                      />
                    )}
                    {filter.unitFilter !== 'Pemancingan' && (
                      <Bar
                        dataKey="kantinRevenue"
                        name="Pendapatan Kantin"
                        stackId="rev"
                        fill="#0284c7"
                        radius={[4, 4, 0, 0]}
                      />
                    )}
                    <Bar
                      dataKey={
                        filter.unitFilter === 'Pemancingan'
                          ? 'pemancinganExpense'
                          : filter.unitFilter === 'Kantin'
                          ? 'kantinExpense'
                          : 'totalExpense'
                      }
                      name={`Pengeluaran ${unitLabel}`}
                      fill="#e11d48"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Low Stock Alert & Quick Accounting Breakdown */}
        <div className="xl:col-span-4 space-y-6">
          <div className="bg-gradient-to-br from-white to-sky-50/60 border border-sky-200/80 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Arus Kas Masuk Periode Ini</h2>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between py-1.5 border-b border-sky-100">
                <span className="text-slate-600">Penjualan Tunai / QRIS / Transfer / DP</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatRupiah(kpi.cashFromSales)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-sky-100">
                <span className="text-slate-600">Pelunasan / Cicilan Piutang</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                  {formatRupiah(kpi.cashFromDebtSettlements)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5 bg-teal-50 border border-teal-200/70 rounded-lg">
                <span className="font-semibold text-teal-950">Total Pembayaran Diterima</span>
                <span className="font-mono tabular-nums font-bold text-teal-800">
                  {formatRupiah(kpi.cashReceivedTotal)}
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Catatan: Cicilan piutang hanya menambah kas masuk dan tidak dihitung sebagai omzet baru.
            </p>
          </div>

          <div
            className={`bg-gradient-to-br from-white ${
              lowStockItems.length > 0
                ? 'to-amber-50/70 border-amber-200/80'
                : 'to-emerald-50/60 border-emerald-200/80'
            } border rounded-xl p-5 space-y-3`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package
                  className={`w-4 h-4 ${
                    lowStockItems.length > 0 ? 'text-amber-600' : 'text-emerald-600'
                  }`}
                />
                <h2 className="text-base font-bold text-slate-900">Peringatan Stok Menipis</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                Stok Barang
              </button>
            </div>

            {lowStockItems.length === 0 ? (
              <p className="text-xs text-emerald-800 font-medium py-2">
                Seluruh stok barang fisik berada di atas batas minimum.
              </p>
            ) : (
              <div className="divide-y divide-amber-100">
                {lowStockItems.slice(0, 5).map((item) => (
                  <div key={item.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{item.name}</p>
                      <p className="text-slate-500">{item.unit} · Min {formatNumber(item.minStockAlert)} {item.unitLabel}</p>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-amber-700 shrink-0">
                      Sisa {formatNumber(item.stockCurrent)} {item.unitLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Receipts */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-teal-50/80 via-white to-slate-50 border-b border-teal-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">Nota Transaksi Terbaru</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('receipts')}
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer whitespace-nowrap"
          >
            Kelola Semua Struk
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm text-slate-600">Belum ada nota transaksi pada periode filter ini.</p>
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg"
            >
              Buat Nota Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                <tr>
                  <th className="px-4 py-3">No. Nota</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3 text-right">Pemancingan</th>
                  <th className="px-4 py-3 text-right">Kantin</th>
                  <th className="px-4 py-3 text-right">Total Nota</th>
                  <th className="px-4 py-3">Pembayaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-900">
                      {tx.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateID(tx.transactionDate)}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{tx.customerName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatRupiah(tx.pemancinganRevenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatRupiah(tx.kantinRevenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(tx.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`font-semibold ${
                          tx.paymentStatus === 'Lunas'
                            ? 'text-emerald-700'
                            : tx.paymentStatus === 'Sebagian'
                            ? 'text-amber-700'
                            : 'text-rose-700'
                        }`}
                      >
                        {tx.paymentMethod} · {tx.paymentStatus}
                      </span>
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
