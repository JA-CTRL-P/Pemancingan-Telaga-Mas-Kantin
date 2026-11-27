import React, { useMemo, useState } from 'react';
import { AlertTriangle, Layers, Package, PackagePlus, Search, Wallet, X } from 'lucide-react';
import { MasterItem, StockMovement, UnitFilter } from '../types';
import { addStockIn } from '../services/firestoreService';
import { formatDateID, formatNumber, formatRupiah, getTodayISO } from '../utils/formatters';

interface InventoryViewProps {
  masterItems: MasterItem[];
  stockMovements: StockMovement[];
  activeOperator: string;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  masterItems,
  stockMovements,
  activeOperator,
}) => {
  const [unitFilter, setUnitFilter] = useState<UnitFilter>('Semua');
  const [search, setSearch] = useState('');
  const [restockItem, setRestockItem] = useState<MasterItem | null>(null);
  const [qtyAdded, setQtyAdded] = useState('');
  const [restockDate, setRestockDate] = useState(getTodayISO());
  const [restockNotes, setRestockNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return masterItems
      .filter((i) => i.isActive)
      .filter((i) => unitFilter === 'Semua' || i.unit === unitFilter)
      .filter(
        (i) =>
          !q ||
          i.name.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      )
      .sort((a, b) => a.itemType.localeCompare(b.itemType) || a.name.localeCompare(b.name));
  }, [masterItems, unitFilter, search]);

  const inventoryStats = useMemo(() => {
    let physicalCount = 0;
    let serviceCount = 0;
    let lowCount = 0;
    let totalAssetValue = 0;
    for (const item of masterItems) {
      if (!item.isActive) continue;
      if (item.itemType === 'Barang Fisik') {
        physicalCount += 1;
        if (item.stockCurrent <= item.minStockAlert) lowCount += 1;
        totalAssetValue += Math.max(0, item.stockCurrent) * item.costPrice;
      } else {
        serviceCount += 1;
      }
    }
    return { physicalCount, serviceCount, lowCount, totalAssetValue };
  }, [masterItems]);

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockItem) return;
    const qty = Number(qtyAdded);
    if (!(qty > 0)) return;
    setSubmitting(true);
    try {
      await addStockIn({
        item: restockItem,
        qtyAdded: qty,
        movementDate: restockDate,
        notes: restockNotes || 'Penambahan stok masuk',
        recordedByName: activeOperator,
      });
      setRestockItem(null);
      setQtyAdded('');
      setRestockNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Lagoon Header Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-5 border border-teal-700/40">
        <h1 className="text-xl sm:text-2xl font-bold text-white">
          Laporan Persediaan & Stok Barang
        </h1>
        <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
          Rumus persediaan fisik: <span className="font-mono font-semibold text-amber-300">Stok Akhir = Stok Awal + Stok Masuk - Stok Keluar</span>. Otomatis berkurang saat transaksi dan kembali saat nota dihapus.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-white via-white to-teal-50/90 border border-teal-200/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-teal-900">Item Barang Fisik Aktif</p>
            <div className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <Package className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
            {inventoryStats.physicalCount} item
          </p>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-sky-50/90 border border-sky-200/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-sky-900">Item Jasa / Non-Stok</p>
            <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
            {inventoryStats.serviceCount} layanan
          </p>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-amber-50/90 border border-amber-200/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-950">Stok Menipis / Habis</p>
            <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-amber-700">
            {inventoryStats.lowCount} item
          </p>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-emerald-50/90 border border-emerald-200/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-950">Estimasi Nilai Modal Stok</p>
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-teal-800">
            {formatRupiah(inventoryStats.totalAssetValue)}
          </p>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-white border border-teal-200/70 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama barang atau kategori..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
          {(['Semua', 'Pemancingan', 'Kantin'] as UnitFilter[]).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnitFilter(u)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                unitFilter === u ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      {/* Stock Table */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
              <tr>
                <th className="px-4 py-3">Nama Produk / Layanan</th>
                <th className="px-4 py-3">Unit</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3 text-right">Stok Awal</th>
                <th className="px-4 py-3 text-right">Stok Masuk</th>
                <th className="px-4 py-3 text-right">Stok Keluar</th>
                <th className="px-4 py-3 text-right">Stok Akhir</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => {
                const isService = item.itemType === 'Jasa / Non-Stok';
                const computedEnd = Number(
                  (item.stockInitial + item.stockIn - item.stockOut).toFixed(2)
                );
                const isLow = !isService && computedEnd <= item.minStockAlert;

                return (
                  <tr key={item.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {item.name}
                      <span className="text-xs text-slate-500 ml-1.5">({item.unitLabel})</span>
                    </td>
                    <td
                      className={`px-4 py-3 text-xs font-semibold ${
                        item.unit === 'Pemancingan' ? 'text-teal-700' : 'text-sky-700'
                      }`}
                    >
                      {item.unit}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {isService ? 'Non-Stok / Jasa' : 'Barang Fisik'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                      {isService ? '-' : formatNumber(item.stockInitial)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700">
                      {isService ? '-' : `+${formatNumber(item.stockIn)}`}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-rose-700">
                      {isService ? '-' : `-${formatNumber(item.stockOut)}`}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums font-bold ${
                        isService
                          ? 'text-slate-400'
                          : isLow
                          ? 'text-amber-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {isService ? 'Non-Stok' : `${formatNumber(computedEnd)} ${item.unitLabel}`}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {!isService ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRestockItem(item);
                            setQtyAdded('');
                            setRestockDate(getTodayISO());
                            setRestockNotes('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold rounded-md cursor-pointer"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          Tambah Stok
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Jasa</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Movement Log */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-teal-50/80 via-white to-slate-50 border-b border-teal-100">
          <h2 className="text-base font-bold text-slate-900">
            Riwayat Mutasi Stok (Stok Masuk, Penjualan & Roll-back Nota)
          </h2>
        </div>
        {stockMovements.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada riwayat mutasi stok barang.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Jenis Mutasi</th>
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3 text-right">Perubahan Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockMovements.slice(0, 30).map((m) => (
                  <tr key={m.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateID(m.movementDate)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{m.itemName}</td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-slate-700">{m.type}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{m.referenceId}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{m.notes}</td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono tabular-nums font-bold ${
                        m.qtyChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {m.qtyChange >= 0 ? `+${formatNumber(m.qtyChange)}` : formatNumber(m.qtyChange)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Restock Modal */}
      {restockItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRestockSubmit}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Tambah Stok Masuk</h3>
                <p className="text-xs text-slate-500 mt-0.5">{restockItem.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setRestockItem(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Jumlah Stok Masuk ({restockItem.unitLabel})
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={qtyAdded}
                  onChange={(e) => setQtyAdded(e.target.value)}
                  placeholder="Contoh: 20"
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Tanggal Masuk
                </label>
                <input
                  type="date"
                  required
                  value={restockDate}
                  onChange={(e) => setRestockDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={restockNotes}
                  onChange={(e) => setRestockNotes(e.target.value)}
                  placeholder="Belanja supplier / kulakan baru"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRestockItem(null)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Stok Masuk'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
