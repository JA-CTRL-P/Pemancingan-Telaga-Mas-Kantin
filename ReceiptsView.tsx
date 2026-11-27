import React, { useMemo, useState } from 'react';
import { Eye, PlusCircle, Printer, Search, Trash2, X } from 'lucide-react';
import {
  ActiveMenu,
  DateFilterState,
  PaymentMethod,
  Transaction,
} from '../types';
import { deleteTransactionWithRollback } from '../services/firestoreService';
import { formatDateID, formatNumber, formatRupiah } from '../utils/formatters';
import { FilterBar } from './FilterBar';
import { ReceiptPrintModal } from './ReceiptPrintModal';

interface ReceiptsViewProps {
  transactions: Transaction[];
  filter: DateFilterState;
  onFilterChange: (next: DateFilterState) => void;
  activeOperator: string;
  storeName?: string;
  profilePhoto?: string;
  onNavigate: (menu: ActiveMenu) => void;
}

export const ReceiptsView: React.FC<ReceiptsViewProps> = ({
  transactions,
  filter,
  onFilterChange,
  activeOperator,
  storeName,
  profilePhoto,
  onNavigate,
}) => {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'Semua' | PaymentMethod>('Semua');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [printTx, setPrintTx] = useState<Transaction | null>(null);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter(
        (t) =>
          t.transactionDate >= filter.startDate &&
          t.transactionDate <= filter.endDate
      )
      .filter((t) => {
        if (filter.unitFilter === 'Pemancingan') return t.pemancinganRevenue > 0;
        if (filter.unitFilter === 'Kantin') return t.kantinRevenue > 0;
        return true;
      })
      .filter((t) => methodFilter === 'Semua' || t.paymentMethod === methodFilter)
      .filter(
        (t) =>
          !q ||
          t.receiptNumber.toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q) ||
          t.cashierName.toLowerCase().includes(q)
      );
  }, [transactions, filter, methodFilter, search]);

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTx) return;
    setDeleting(true);
    try {
      await deleteTransactionWithRollback(confirmDeleteTx, activeOperator);
      setFeedback(
        `Nota ${confirmDeleteTx.receiptNumber} berhasil dihapus. Stok fisik, omzet, dan piutang terkait telah di-roll back otomatis.`
      );
      setConfirmDeleteTx(null);
      if (selectedTx?.id === confirmDeleteTx.id) {
        setSelectedTx(null);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Lagoon Header Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-teal-700/40">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Riwayat Struk / Nota Transaksi
          </h1>
          <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
            Jika terjadi salah input, hapus nota untuk mengembalikan stok fisik & mereset omzet nota tersebut secara otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('pos')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          Buat Nota Baru
        </button>
      </div>

      <FilterBar filter={filter} onChange={onFilterChange} />

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-emerald-900">{feedback}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
            >
              Input Ulang di Kasir
            </button>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs text-emerald-800 hover:underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Search & Method Filter */}
      <div className="bg-white border border-teal-200/70 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. nota, pelanggan, kasir..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
          {(['Semua', 'Tunai', 'Transfer', 'QRIS', 'Kredit'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                methodFilter === m
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada struk transaksi pada filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                <tr>
                  <th className="px-4 py-3">No. Nota</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Kasir</th>
                  <th className="px-4 py-3 text-right">Pemancingan</th>
                  <th className="px-4 py-3 text-right">Kantin</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-900">
                      {tx.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateID(tx.transactionDate)}
                    </td>
                    <td className="px-4 py-3 text-slate-900">{tx.customerName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{tx.cashierName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatRupiah(tx.pemancinganRevenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatRupiah(tx.kantinRevenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(tx.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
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
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTx(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTx(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus Transaksi
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Receipt Detail Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Struk {selectedTx.receiptNumber}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatDateID(selectedTx.transactionDate)} · Kasir: {selectedTx.cashierName} · Pelanggan: {selectedTx.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {selectedTx.items.map((item, idx) => (
                <div key={`${item.itemId}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{item.itemName}</p>
                    <p className="text-xs text-slate-500">
                      {item.unit} · {formatNumber(item.qty)} {item.unitLabel} × {formatRupiah(item.sellPrice)}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatRupiah(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Pendapatan Pemancingan</span>
                <span className="font-mono tabular-nums">{formatRupiah(selectedTx.pemancinganRevenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Pendapatan Kantin</span>
                <span className="font-mono tabular-nums">{formatRupiah(selectedTx.kantinRevenue)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm text-slate-900 pt-1.5 border-t border-slate-200">
                <span>Total Nota</span>
                <span className="font-mono tabular-nums">{formatRupiah(selectedTx.totalAmount)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-slate-600">Dibayar ({selectedTx.paymentMethod})</span>
                <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                  {formatRupiah(
                    selectedTx.paymentMethod === 'Tunai' && selectedTx.cashReceived !== undefined
                      ? selectedTx.cashReceived
                      : selectedTx.paidAmount
                  )}
                </span>
              </div>
              {selectedTx.paymentMethod === 'Tunai' && (selectedTx.changeAmount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Kembalian</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatRupiah(selectedTx.changeAmount || 0)}
                  </span>
                </div>
              )}
              {selectedTx.remainingDebt > 0 && (
                <div className="flex justify-between">
                  <span className="text-rose-700 font-medium">Sisa Piutang</span>
                  <span className="font-mono tabular-nums text-rose-700 font-bold">
                    {formatRupiah(selectedTx.remainingDebt)}
                  </span>
                </div>
              )}
              {selectedTx.notes && (
                <p className="pt-2 text-slate-600">Catatan: {selectedTx.notes}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const tx = selectedTx;
                  setSelectedTx(null);
                  setPrintTx(tx);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Struk
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteTx(selectedTx)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Hapus Transaksi
              </button>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      <ReceiptPrintModal
        transaction={printTx}
        autoPrint={true}
        storeName={storeName}
        profilePhoto={profilePhoto}
        onClose={() => setPrintTx(null)}
      />

      {/* Confirm Delete Rollback Modal */}
      {confirmDeleteTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              Yakin ingin menghapus nota ini untuk input ulang?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Nota <strong className="font-mono text-slate-900">{confirmDeleteTx.receiptNumber}</strong> senilai{' '}
              <strong className="font-mono text-slate-900">{formatRupiah(confirmDeleteTx.totalAmount)}</strong> akan dihapus. Sistem otomatis mengembalikan stok fisik yang sempat berkurang, menghapus omzet/HPP dari laporan harian & bulanan, serta menghapus catatan kas/piutang nota ini.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteTx(null)}
                className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {deleting ? 'Memproses Roll-back...' : 'Ya, Hapus & Roll-back'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
