import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, Clock, CreditCard, Search, Wallet, X } from 'lucide-react';
import {
  DebtPayment,
  PaymentStatus,
  SettlementMethod,
  Transaction,
} from '../types';
import { recordDebtPayment } from '../services/firestoreService';
import { formatDateID, formatRupiah, getTodayISO } from '../utils/formatters';

interface ReceivablesViewProps {
  transactions: Transaction[];
  debtPayments: DebtPayment[];
  activeOperator: string;
}

export const ReceivablesView: React.FC<ReceivablesViewProps> = ({
  transactions,
  debtPayments,
  activeOperator,
}) => {
  const [statusFilter, setStatusFilter] = useState<'Belum Lunas & Sebagian' | 'Semua' | PaymentStatus>(
    'Belum Lunas & Sebagian'
  );
  const [search, setSearch] = useState('');
  const [payingTx, setPayingTx] = useState<Transaction | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<SettlementMethod>('Tunai');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payNotes, setPayNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const summary = useMemo(() => {
    let totalPiutang = 0;
    let totalKreditTerjual = 0;
    let totalKreditTerbayar = 0;
    let unpaidCount = 0;

    for (const t of transactions) {
      if (t.paymentMethod === 'Kredit') {
        totalKreditTerjual += t.totalAmount;
        totalKreditTerbayar += t.paidAmount;
      }
      if (t.remainingDebt > 0) {
        totalPiutang += t.remainingDebt;
        unpaidCount += 1;
      }
    }

    return { totalPiutang, totalKreditTerjual, totalKreditTerbayar, unpaidCount };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (statusFilter === 'Belum Lunas & Sebagian') {
          return t.remainingDebt > 0;
        }
        if (statusFilter === 'Semua') return true;
        return t.paymentStatus === statusFilter;
      })
      .filter(
        (t) =>
          !q ||
          t.customerName.toLowerCase().includes(q) ||
          t.receiptNumber.toLowerCase().includes(q)
      );
  }, [transactions, statusFilter, search]);

  const openPayModal = (tx: Transaction, fullPay: boolean) => {
    setPayingTx(tx);
    setPayAmount(fullPay ? String(tx.remainingDebt) : '');
    setPayMethod('Tunai');
    setPayDate(getTodayISO());
    setPayNotes(fullPay ? 'Pelunasan penuh kasbon' : 'Cicilan piutang');
    setErrorMsg(null);
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingTx) return;
    const amt = Number(payAmount);
    if (!(amt > 0)) {
      setErrorMsg('Nominal cicilan/pelunasan harus lebih dari Rp 0.');
      return;
    }
    if (amt > payingTx.remainingDebt) {
      setErrorMsg(`Nominal melebihi sisa piutang (${formatRupiah(payingTx.remainingDebt)}).`);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await recordDebtPayment({
        transaction: payingTx,
        amount: amt,
        paymentMethod: payMethod,
        paymentDate: payDate,
        notes: payNotes,
        recordedByName: activeOperator,
      });
      setSuccessMsg(
        `Pembayaran piutang ${formatRupiah(amt)} untuk ${payingTx.customerName} (${payingTx.receiptNumber}) berhasil dicatat ke Kas/Bank.`
      );
      setPayingTx(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Lagoon Header Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-5 border border-teal-700/40">
        <h1 className="text-xl sm:text-2xl font-bold text-white">
          Status Transaksi & Piutang Pelanggan
        </h1>
        <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
          Kelola nota kasbon/kredit pelanggan. Piutang dapat dicicil berkali-kali atau dilunasi langsung tanpa menambah omzet baru.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-white via-white to-amber-50/90 border border-amber-200/80 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-950">Total Piutang Terbuka (Aktif)</p>
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">
            {formatRupiah(summary.totalPiutang)}
          </p>
          <p className="text-xs text-slate-600">{summary.unpaidCount} nota belum lunas</p>
        </div>

        <div className="bg-gradient-to-br from-white via-white to-sky-50/90 border border-sky-200/80 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-sky-900">Total Penjualan Kredit</p>
            <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(summary.totalKreditTerjual)}
          </p>
          <p className="text-xs text-slate-600">Akumulasi nota metode Kredit</p>
        </div>

        <div className="bg-gradient-to-br from-white via-white to-emerald-50/90 border border-emerald-200/80 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-950">Cicilan & Pelunasan Diterima</p>
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {formatRupiah(summary.totalKreditTerbayar)}
          </p>
          <p className="text-xs text-slate-600">Sudah masuk ke Kas/Bank</p>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-xs text-emerald-800 hover:underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-teal-200/70 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pelanggan atau no. nota..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            ['Belum Lunas & Sebagian', 'Belum Lunas', 'Sebagian', 'Lunas', 'Semua'] as const
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Receivables Table */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada data transaksi pada status ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                <tr>
                  <th className="px-4 py-3">No. Nota</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3 text-right">Total Tagihan</th>
                  <th className="px-4 py-3 text-right">Sudah Dibayar</th>
                  <th className="px-4 py-3 text-right">Sisa Piutang</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-900">
                      {tx.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateID(tx.transactionDate)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{tx.customerName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                      {formatRupiah(tx.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700">
                      {formatRupiah(tx.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-rose-700">
                      {formatRupiah(tx.remainingDebt)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          tx.paymentStatus === 'Lunas'
                            ? 'text-emerald-700'
                            : tx.paymentStatus === 'Sebagian'
                            ? 'text-amber-700'
                            : 'text-rose-700'
                        }
                      >
                        {tx.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {tx.remainingDebt > 0 ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPayModal(tx, false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold rounded-md cursor-pointer"
                          >
                            Bayar Cicilan
                          </button>
                          <button
                            type="button"
                            onClick={() => openPayModal(tx, true)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-md cursor-pointer"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            Terima Pelunasan
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Selesai</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Installment / Settlement History */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-teal-50/80 via-white to-emerald-50/60 border-b border-teal-100">
          <h2 className="text-base font-bold text-slate-900">
            Riwayat Cicilan & Pelunasan Piutang Masuk
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Catatan arus kas pelunasan kasbon (hanya menambah Kas/Bank, tidak dihitung omzet baru).
          </p>
        </div>

        {debtPayments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada riwayat pembayaran cicilan atau pelunasan piutang.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                <tr>
                  <th className="px-4 py-3">Tanggal Bayar</th>
                  <th className="px-4 py-3">No. Nota</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Penerima</th>
                  <th className="px-4 py-3 text-right">Nominal Masuk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {debtPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateID(p.paymentDate)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-900">
                      {p.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-900">{p.customerName}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">{p.paymentMethod}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.notes || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.recordedByName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      {formatRupiah(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Modal */}
      {payingTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePaySubmit}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Terima Cicilan / Pelunasan
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {payingTx.customerName} · Nota {payingTx.receiptNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingTx(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">Total Nota</span>
                <span className="font-mono tabular-nums font-semibold">{formatRupiah(payingTx.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Sudah Dibayar</span>
                <span className="font-mono tabular-nums text-emerald-700">{formatRupiah(payingTx.paidAmount)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-200">
                <span>Sisa Piutang Saat Ini</span>
                <span className="font-mono tabular-nums text-rose-700">{formatRupiah(payingTx.remainingDebt)}</span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600">
                    Nominal Bayar / Cicil (Rp)
                  </label>
                  <button
                    type="button"
                    onClick={() => setPayAmount(String(payingTx.remainingDebt))}
                    className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Isi Penuh ({formatRupiah(payingTx.remainingDebt)})
                  </button>
                </div>
                <input
                  type="number"
                  required
                  min="1"
                  max={payingTx.remainingDebt}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Masukkan jumlah cicilan..."
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Tanggal Terima
                  </label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Metode Masuk
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as SettlementMethod)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer">Transfer</option>
                    <option value="QRIS">QRIS</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Cicilan ke-1, pelunasan, dll."
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPayingTx(null)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Pembayaran'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
