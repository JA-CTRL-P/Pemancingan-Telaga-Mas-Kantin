import React, { useMemo, useState } from 'react';
import { Building2, Edit2, Fish, Plus, Trash2, TrendingDown, UtensilsCrossed, X } from 'lucide-react';
import {
  DateFilterState,
  Expense,
  ExpenseCategory,
  ExpensePaymentMethod,
  ExpenseUnit,
} from '../types';
import { deleteExpense, saveExpense } from '../services/firestoreService';
import { formatDateID, formatRupiah, getTodayISO } from '../utils/formatters';
import { FilterBar } from './FilterBar';

interface ExpensesViewProps {
  expenses: Expense[];
  expenseCategories: ExpenseCategory[];
  filter: DateFilterState;
  onFilterChange: (next: DateFilterState) => void;
  activeOperator: string;
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  expenses,
  expenseCategories,
  filter,
  onFilterChange,
  activeOperator,
}) => {
  const [unitFilterExp, setUnitFilterExp] = useState<'Semua' | ExpenseUnit>('Semua');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [expenseDate, setExpenseDate] = useState(getTodayISO());
  const [unit, setUnit] = useState<ExpenseUnit>('Pemancingan');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('Tunai');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Expense | null>(null);

  const availableCategories = useMemo(
    () => expenseCategories.filter((c) => c.isActive && c.unit === unit),
    [expenseCategories, unit]
  );

  const openCreateForm = () => {
    setEditingId(null);
    setExpenseDate(getTodayISO());
    const defaultUnit: ExpenseUnit = 'Pemancingan';
    setUnit(defaultUnit);
    const firstCat = expenseCategories.find((c) => c.isActive && c.unit === defaultUnit);
    setCategory(firstCat?.name || '');
    setAmount('');
    setDescription('');
    setPaymentMethod('Tunai');
    setErrorMsg(null);
    setShowForm(true);
  };

  const openEditForm = (exp: Expense) => {
    setEditingId(exp.id);
    setExpenseDate(exp.expenseDate);
    setUnit(exp.unit);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setDescription(exp.description);
    setPaymentMethod(exp.paymentMethod);
    setErrorMsg(null);
    setShowForm(true);
  };

  const handleUnitChange = (nextUnit: ExpenseUnit) => {
    setUnit(nextUnit);
    const firstCat = expenseCategories.find((c) => c.isActive && c.unit === nextUnit);
    setCategory(firstCat?.name || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = Number(amount);
    if (!(numAmt > 0)) {
      setErrorMsg('Nominal pengeluaran harus lebih dari Rp 0.');
      return;
    }
    if (!category.trim()) {
      setErrorMsg('Pilih atau isi kategori pengeluaran.');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('Keterangan pengeluaran wajib diisi.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await saveExpense({
        id: editingId || undefined,
        expenseDate,
        unit,
        category: category.trim(),
        amount: numAmt,
        description: description.trim(),
        paymentMethod,
        recordedByName: activeOperator,
      });
      setShowForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengeluaran.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((e) => e.expenseDate >= filter.startDate && e.expenseDate <= filter.endDate)
      .filter((e) => {
        if (unitFilterExp !== 'Semua') return e.unit === unitFilterExp;
        if (filter.unitFilter === 'Pemancingan') return e.unit === 'Pemancingan';
        if (filter.unitFilter === 'Kantin') return e.unit === 'Kantin';
        return true;
      });
  }, [expenses, filter, unitFilterExp]);

  const totals = useMemo(() => {
    let pemancingan = 0;
    let kantin = 0;
    let bersama = 0;
    for (const e of filteredExpenses) {
      if (e.unit === 'Pemancingan') pemancingan += e.amount;
      else if (e.unit === 'Kantin') kantin += e.amount;
      else bersama += e.amount;
    }
    return { pemancingan, kantin, bersama, total: pemancingan + kantin + bersama };
  }, [filteredExpenses]);

  return (
    <div className="space-y-6">
      {/* Lagoon Header Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-teal-700/40">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Input & Riwayat Pengeluaran Operasional
          </h1>
          <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
            Catat biaya pembelian bibit ikan, umpan, bahan baku kantin, gaji, listrik, dan operasional bersama.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Catat Pengeluaran Baru
        </button>
      </div>

      <FilterBar filter={filter} onChange={onFilterChange} showUnitFilter={false} />

      {/* Summary & Unit Segmented Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-white via-white to-rose-50/90 border border-rose-200/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-rose-900">Total Pengeluaran (Filter)</p>
            <div className="w-7 h-7 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
              <TrendingDown className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-rose-700">
            {formatRupiah(totals.total)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-teal-50/90 border border-teal-200/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-teal-900">Unit Pemancingan</p>
            <div className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <Fish className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(totals.pemancingan)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-sky-50/90 border border-sky-200/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-sky-900">Unit Kantin</p>
            <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(totals.kantin)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-amber-50/90 border border-amber-200/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-950">Operasional Bersama</p>
            <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(totals.bersama)}
          </p>
        </div>
      </div>

      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-gradient-to-r from-rose-50/60 via-white to-teal-50/50 border-b border-teal-100 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">Daftar Pengeluaran</h2>
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(['Semua', 'Pemancingan', 'Kantin', 'Operasional Bersama'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnitFilterExp(u)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  unitFilterExp === u
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada catatan pengeluaran pada periode ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Unit Usaha</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Metode</th>
                  <th className="px-4 py-3">Pencatat</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateID(exp.expenseDate)}
                    </td>
                    <td
                      className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${
                        exp.unit === 'Pemancingan'
                          ? 'text-teal-700'
                          : exp.unit === 'Kantin'
                          ? 'text-sky-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {exp.unit}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{exp.category}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                      {exp.description}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{exp.paymentMethod}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{exp.recordedByName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-rose-700">
                      {formatRupiah(exp.amount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(exp)}
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                          title="Edit Pengeluaran"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(exp)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Hapus Pengeluaran"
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
        )}
      </div>

      {/* Add/Edit Expense Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Pengeluaran' : 'Catat Pengeluaran Operasional'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Tanggal Pengeluaran
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Unit Usaha
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => handleUnitChange(e.target.value as ExpenseUnit)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Pemancingan">Pemancingan</option>
                    <option value="Kantin">Kantin</option>
                    <option value="Operasional Bersama">Operasional Bersama</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Kategori Pengeluaran
                </label>
                {availableCategories.length > 0 ? (
                  <select
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="">-- Pilih Kategori --</option>
                    {availableCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Nama kategori pengeluaran..."
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Contoh: 150000"
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Metode Pembayaran Keluar
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as ExpensePaymentMethod)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer">Transfer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Keterangan / Rincian
                </label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Beli bibit ikan mas 20 kg / Belanja beras & minyak goreng"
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
                onClick={() => setShowForm(false)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Pengeluaran'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Expense */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Hapus Catatan Pengeluaran?</h3>
            <p className="text-sm text-slate-600">
              Pengeluaran <strong className="text-slate-900">{confirmDelete.category}</strong> senilai{' '}
              <strong className="font-mono text-rose-700">{formatRupiah(confirmDelete.amount)}</strong> akan dihapus dari laporan keuangan.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteExpense(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
