import React, { useMemo, useState } from 'react';
import { Archive, Edit2, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import {
  BusinessUnit,
  ExpenseCategory,
  ExpenseUnit,
  ItemType,
  MasterItem,
  Transaction,
  UnitFilter,
} from '../types';
import {
  archiveOrDeleteMasterItem,
  deleteExpenseCategory,
  restoreMasterItem,
  saveExpenseCategory,
  saveMasterItem,
} from '../services/firestoreService';
import { computeUsedItemIds } from '../utils/accounting';
import { formatNumber, formatRupiah } from '../utils/formatters';

interface MasterDataViewProps {
  masterItems: MasterItem[];
  expenseCategories: ExpenseCategory[];
  transactions: Transaction[];
}

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  masterItems,
  expenseCategories,
  transactions,
}) => {
  const [activeTab, setActiveTab] = useState<'items' | 'categories'>('items');
  const [unitFilter, setUnitFilter] = useState<UnitFilter>('Semua');
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Item Modal State
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterItem | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemUnit, setItemUnit] = useState<BusinessUnit>('Pemancingan');
  const [itemType, setItemType] = useState<ItemType>('Barang Fisik');
  const [sellPrice, setSellPrice] = useState('');
  const [stockInitial, setStockInitial] = useState('0');
  const [minStockAlert, setMinStockAlert] = useState('5');
  const [savingItem, setSavingItem] = useState(false);
  const [itemError, setItemError] = useState<string | null>(null);

  // Category Modal State
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<ExpenseCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catUnit, setCatUnit] = useState<ExpenseUnit>('Pemancingan');
  const [savingCat, setSavingCat] = useState(false);

  const usedItemIds = useMemo(() => computeUsedItemIds(transactions), [transactions]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return masterItems
      .filter((i) => (showArchived ? !i.isActive : i.isActive))
      .filter((i) => unitFilter === 'Semua' || i.unit === unitFilter)
      .filter(
        (i) =>
          !q ||
          i.name.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      )
      .sort((a, b) => a.unit.localeCompare(b.unit) || a.name.localeCompare(b.name));
  }, [masterItems, showArchived, unitFilter, search]);

  const openNewItem = () => {
    setEditingItem(null);
    setItemName('');
    setItemUnit('Pemancingan');
    setItemType('Barang Fisik');
    setSellPrice('');
    setStockInitial('0');
    setMinStockAlert('5');
    setItemError(null);
    setShowItemModal(true);
  };

  const openEditItem = (item: MasterItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemUnit(item.unit);
    setItemType(item.itemType);
    setSellPrice(String(item.sellPrice));
    setStockInitial(String(item.stockInitial));
    setMinStockAlert(String(item.minStockAlert));
    setItemError(null);
    setShowItemModal(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) {
      setItemError('Nama produk/layanan wajib diisi.');
      return;
    }
    setSavingItem(true);
    setItemError(null);
    try {
      await saveMasterItem(
        {
          id: editingItem?.id,
          name: itemName.trim(),
          unit: itemUnit,
          itemType,
          category: editingItem?.category || 'Umum',
          unitLabel: editingItem?.unitLabel || 'pcs',
          sellPrice: Number(sellPrice) || 0,
          costPrice: editingItem?.costPrice ?? 0,
          stockInitial: Number(stockInitial) || 0,
          minStockAlert: Number(minStockAlert) || 0,
          isActive: editingItem ? editingItem.isActive : true,
        },
        editingItem || undefined
      );
      setShowItemModal(false);
      setFeedback(
        editingItem
          ? `Perubahan pada "${itemName}" berhasil disimpan.`
          : `Item baru "${itemName}" berhasil ditambahkan.`
      );
    } catch (err) {
      setItemError(err instanceof Error ? err.message : 'Gagal menyimpan master item.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleArchiveOrDelete = async (item: MasterItem) => {
    const isUsed = usedItemIds.has(item.id);
    const result = await archiveOrDeleteMasterItem(item, isUsed);
    if (result === 'archived') {
      setFeedback(
        `"${item.name}" sudah pernah dipakai di riwayat transaksi, sehingga otomatis diubah menjadi Arsip / Non-Aktif agar laporan masa lalu tetap aman.`
      );
    } else {
      setFeedback(`"${item.name}" belum pernah dipakai transaksi dan telah dihapus permanen.`);
    }
  };

  const openNewCat = () => {
    setEditingCat(null);
    setCatName('');
    setCatUnit('Pemancingan');
    setShowCatModal(true);
  };

  const openEditCat = (cat: ExpenseCategory) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatUnit(cat.unit);
    setShowCatModal(true);
  };

  const handleSaveCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      await saveExpenseCategory({
        id: editingCat?.id,
        name: catName.trim(),
        unit: catUnit,
        isActive: true,
      });
      setShowCatModal(false);
    } finally {
      setSavingCat(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Lagoon Header Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-teal-700/40">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Master Produk, Layanan & Kategori Biaya
          </h1>
          <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
            Tambah, edit, atau arsipkan menu kantin, tarif kolam, umpan, serta kategori pengeluaran.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'items' ? (
            <button
              type="button"
              onClick={openNewItem}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Produk / Layanan
            </button>
          ) : (
            <button
              type="button"
              onClick={openNewCat}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Kategori Biaya
            </button>
          )}
        </div>
      </div>

      {/* Main Switch Tabs */}
      <div className="inline-flex items-center p-1 bg-white border border-teal-200/80 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab('items')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'items' ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Produk & Layanan ({masterItems.filter((i) => i.isActive).length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('categories')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'categories' ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Kategori Pengeluaran ({expenseCategories.length})
        </button>
      </div>

      {feedback && (
        <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 flex items-center justify-between gap-3 text-sm text-teal-900">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold hover:underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {activeTab === 'items' ? (
        <div className="space-y-4">
          <div className="bg-white border border-teal-200/70 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama produk atau kategori..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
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

              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                  showArchived
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {showArchived ? 'Tampilkan Item Aktif' : 'Lihat Item Arsip'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
            {filteredItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {showArchived
                  ? 'Tidak ada item yang diarsipkan.'
                  : 'Belum ada produk atau layanan aktif.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                    <tr>
                      <th className="px-4 py-3">Nama Produk / Layanan</th>
                      <th className="px-4 py-3">Unit</th>
                      <th className="px-4 py-3">Jenis</th>
                      <th className="px-4 py-3 text-right">Harga Jual</th>
                      <th className="px-4 py-3 text-right">Stok Saat Ini</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredItems.map((item) => {
                      const used = usedItemIds.has(item.id);
                      return (
                        <tr key={item.id} className="hover:bg-teal-50/30 transition-colors">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {item.name}
                          </td>
                          <td
                            className={`px-4 py-3 text-xs font-semibold ${
                              item.unit === 'Pemancingan' ? 'text-teal-700' : 'text-sky-700'
                            }`}
                          >
                            {item.unit}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{item.itemType}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatRupiah(item.sellPrice)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                            {item.itemType === 'Jasa / Non-Stok'
                              ? 'Non-Stok'
                              : formatNumber(item.stockCurrent)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditItem(item)}
                                className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                                title="Edit"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              {item.isActive ? (
                                <button
                                  type="button"
                                  onClick={() => handleArchiveOrDelete(item)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                                  title={
                                    used
                                      ? 'Arsipkan (sudah dipakai transaksi)'
                                      : 'Hapus permanen'
                                  }
                                >
                                  {used ? (
                                    <>
                                      <Archive className="w-3.5 h-3.5" />
                                      Arsipkan
                                    </>
                                  ) : (
                                    <>
                                      <Trash2 className="w-3.5 h-3.5" />
                                      Hapus
                                    </>
                                  )}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => restoreMasterItem(item.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Aktifkan
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                <tr>
                  <th className="px-4 py-3">Nama Kategori Pengeluaran</th>
                  <th className="px-4 py-3">Unit Usaha</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenseCategories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-900">{cat.name}</td>
                    <td
                      className={`px-4 py-3 text-xs font-semibold ${
                        cat.unit === 'Pemancingan'
                          ? 'text-teal-700'
                          : cat.unit === 'Kantin'
                          ? 'text-sky-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {cat.unit}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditCat(cat)}
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteExpenseCategory(cat.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveItem}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingItem ? 'Edit Produk / Layanan' : 'Tambah Produk / Layanan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Produk / Layanan
                </label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Contoh: Umpan Pelet Super / Kopi Susu Gula Aren"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Unit Usaha
                  </label>
                  <select
                    value={itemUnit}
                    onChange={(e) => setItemUnit(e.target.value as BusinessUnit)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Pemancingan">Pemancingan</option>
                    <option value="Kantin">Kantin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Jenis Persediaan
                  </label>
                  <select
                    value={itemType}
                    onChange={(e) => setItemType(e.target.value as ItemType)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Barang Fisik">Barang Fisik (Pakai Stok)</option>
                    <option value="Jasa / Non-Stok">Jasa / Non-Stok (Tiket/Sewa)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Harga Jual (Rp)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  placeholder="Contoh: 12000"
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              {itemType === 'Barang Fisik' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Stok Awal
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={stockInitial}
                      onChange={(e) => setStockInitial(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Batas Peringatan Stok Minimum
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={minStockAlert}
                      onChange={(e) => setMinStockAlert(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>

            {itemError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {itemError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingItem}
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {savingItem ? 'Menyimpan...' : 'Simpan Data'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCat}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingCat ? 'Edit Kategori Pengeluaran' : 'Tambah Kategori Pengeluaran'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCatModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Kategori
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Contoh: Pembelian Pakan Ikan"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Unit Usaha
                </label>
                <select
                  value={catUnit}
                  onChange={(e) => setCatUnit(e.target.value as ExpenseUnit)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="Pemancingan">Pemancingan</option>
                  <option value="Kantin">Kantin</option>
                  <option value="Operasional Bersama">Operasional Bersama</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCatModal(false)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingCat}
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {savingCat ? 'Menyimpan...' : 'Simpan Kategori'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
