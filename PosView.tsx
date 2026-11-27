import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import {
  MasterItem,
  PaymentMethod,
  Transaction,
  TransactionLineItem,
  UnitFilter,
} from '../types';
import { createTransaction } from '../services/firestoreService';
import { formatNumber, formatRupiah, getTodayISO } from '../utils/formatters';
import { ReceiptPrintModal } from './ReceiptPrintModal';

interface PosViewProps {
  masterItems: MasterItem[];
  activeOperator: string;
  storeName?: string;
  profilePhoto?: string;
}

export const PosView: React.FC<PosViewProps> = ({
  masterItems,
  activeOperator,
  storeName,
  profilePhoto,
}) => {
  const [unitTab, setUnitTab] = useState<UnitFilter>('Semua');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<TransactionLineItem[]>([]);
  const [transactionDate, setTransactionDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [initialDp, setInitialDp] = useState<string>('0');
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<Transaction | null>(null);
  const [receiptModalTx, setReceiptModalTx] = useState<Transaction | null>(null);
  const [autoPrintReceipt, setAutoPrintReceipt] = useState(false);

  const activeItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return masterItems
      .filter((item) => item.isActive)
      .filter((item) => unitTab === 'Semua' || item.unit === unitTab)
      .filter(
        (item) =>
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .sort((a, b) => a.unit.localeCompare(b.unit) || a.name.localeCompare(b.name));
  }, [masterItems, unitTab, search]);

  const addToCart = (item: MasterItem) => {
    setErrorMsg(null);
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.itemId === item.id);
      if (idx >= 0) {
        const updated = [...prev];
        const nextQty = Number((updated[idx].qty + 1).toFixed(2));
        updated[idx] = {
          ...updated[idx],
          qty: nextQty,
          subtotal: Math.round(nextQty * updated[idx].sellPrice),
          subtotalHpp: Math.round(nextQty * updated[idx].costPrice),
        };
        return updated;
      }
      return [
        ...prev,
        {
          itemId: item.id,
          itemName: item.name,
          unit: item.unit,
          itemType: item.itemType,
          category: item.category,
          unitLabel: item.unitLabel,
          qty: 1,
          sellPrice: item.sellPrice,
          costPrice: item.costPrice,
          subtotal: item.sellPrice,
          subtotalHpp: item.costPrice,
        },
      ];
    });
  };

  const updateCartQty = (itemId: string, rawQty: number) => {
    if (rawQty <= 0) {
      setCart((prev) => prev.filter((c) => c.itemId !== itemId));
      return;
    }
    setCart((prev) =>
      prev.map((c) =>
        c.itemId === itemId
          ? {
              ...c,
              qty: rawQty,
              subtotal: Math.round(rawQty * c.sellPrice),
              subtotalHpp: Math.round(rawQty * c.costPrice),
            }
          : c
      )
    );
  };

  const totals = useMemo(() => {
    let pemancingan = 0;
    let kantin = 0;
    for (const c of cart) {
      if (c.unit === 'Pemancingan') pemancingan += c.subtotal;
      else kantin += c.subtotal;
    }
    return {
      pemancingan,
      kantin,
      grandTotal: pemancingan + kantin,
    };
  }, [cart]);

  const parsedCashInput =
    cashReceivedInput.trim() === ''
      ? null
      : Math.max(0, Math.round(Number(cashReceivedInput) || 0));
  const effectiveCashReceived =
    paymentMethod === 'Tunai'
      ? parsedCashInput === null
        ? totals.grandTotal
        : parsedCashInput
      : totals.grandTotal;
  const changeAmount =
    paymentMethod === 'Tunai'
      ? Math.max(0, effectiveCashReceived - totals.grandTotal)
      : 0;
  const cashShortfall =
    paymentMethod === 'Tunai'
      ? Math.max(0, totals.grandTotal - effectiveCashReceived)
      : 0;

  const saveTransaction = async (shouldAutoPrint: boolean) => {
    if (cart.length === 0) {
      setErrorMsg('Pilih minimal 1 item ke keranjang.');
      return;
    }
    if (paymentMethod === 'Tunai' && cashShortfall > 0) {
      setErrorMsg(
        `Uang dibayar kurang ${formatRupiah(cashShortfall)} dari total tagihan. Pilih Kredit jika ingin kasbon.`
      );
      return;
    }
    if (paymentMethod === 'Kredit' && !customerName.trim()) {
      setErrorMsg('Nama pelanggan wajib diisi untuk transaksi Kredit / Piutang.');
      return;
    }
    const dpNum = paymentMethod === 'Kredit' ? Math.max(0, Number(initialDp) || 0) : 0;
    if (paymentMethod === 'Kredit' && dpNum > totals.grandTotal) {
      setErrorMsg('Uang muka (DP) tidak boleh melebihi total nota.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await createTransaction({
        transactionDate,
        items: cart,
        paymentMethod,
        initialDp: dpNum,
        cashReceived: paymentMethod === 'Tunai' ? effectiveCashReceived : undefined,
        customerName: customerName.trim() || 'Umum',
        notes: notes.trim(),
        cashierName: activeOperator,
      });
      setLastReceipt(created);
      setAutoPrintReceipt(shouldAutoPrint);
      setReceiptModalTx(created);
      setCart([]);
      setCustomerName('');
      setNotes('');
      setInitialDp('0');
      setCashReceivedInput('');
      setPaymentMethod('Tunai');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveTransaction(true);
  };

  const paymentMethods: { id: PaymentMethod; label: string }[] = [
    { id: 'Tunai', label: 'Tunai' },
    { id: 'Transfer', label: 'Transfer' },
    { id: 'QRIS', label: 'QRIS' },
    { id: 'Kredit', label: 'Kredit / Piutang' },
  ];

  return (
    <div className="space-y-6">
      {/* Lagoon Header Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-teal-700/40">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Input Transaksi / Kasir
          </h1>
          <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
            Satu struk dapat menggabungkan item Pemancingan dan Kantin sekaligus dengan multi-pembayaran.
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-white/15 border border-white/25 text-xs text-teal-50">
          Kasir Bertugas: <span className="font-bold text-amber-300">{activeOperator}</span>
        </div>
      </div>

      {/* Receipt Success Banner / Printable Preview */}
      {lastReceipt && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                Nota {lastReceipt.receiptNumber} berhasil disimpan ({lastReceipt.paymentMethod} · {lastReceipt.paymentStatus})
              </p>
              <p className="text-xs text-emerald-800 mt-0.5 font-mono tabular-nums">
                Total: {formatRupiah(lastReceipt.totalAmount)} · Pemancingan {formatRupiah(lastReceipt.pemancinganRevenue)} · Kantin {formatRupiah(lastReceipt.kantinRevenue)}
                {(lastReceipt.changeAmount ?? 0) > 0 && ` · Kembalian ${formatRupiah(lastReceipt.changeAmount || 0)}`}
                {lastReceipt.remainingDebt > 0 && ` · Sisa Piutang ${formatRupiah(lastReceipt.remainingDebt)}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAutoPrintReceipt(false);
                setReceiptModalTx(lastReceipt);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-emerald-300 text-emerald-900 text-xs font-medium rounded-lg hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Lihat / Cetak Struk
            </button>
            <button
              type="button"
              onClick={() => setLastReceipt(null)}
              className="px-3 py-1.5 text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Catalog Selector */}
        <div className="xl:col-span-7 bg-white border border-teal-200/70 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              {(['Semua', 'Pemancingan', 'Kantin'] as UnitFilter[]).map((tab) => {
                const isActive = unitTab === tab;
                const activeClass =
                  tab === 'Kantin'
                    ? 'bg-sky-700 text-white shadow-xs'
                    : 'bg-teal-700 text-white shadow-xs';
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setUnitTab(tab)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? activeClass
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari menu, umpan, tiket..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {activeItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Tidak ada produk atau layanan aktif yang cocok.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeItems.map((item) => {
                const isLowStock =
                  item.itemType === 'Barang Fisik' && item.stockCurrent <= item.minStockAlert;
                const isPemancingan = item.unit === 'Pemancingan';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addToCart(item)}
                    className={`text-left p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2 cursor-pointer ${
                      isPemancingan
                        ? 'bg-gradient-to-br from-white to-teal-50/70 border-teal-200/80 hover:border-teal-600 hover:to-teal-100/60'
                        : 'bg-gradient-to-br from-white to-sky-50/70 border-sky-200/80 hover:border-sky-600 hover:to-sky-100/60'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500 flex items-center gap-1.5">
                        <span
                          className={`font-semibold ${
                            isPemancingan ? 'text-teal-700' : 'text-sky-700'
                          }`}
                        >
                          {item.unit}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.category}</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 leading-snug">
                        {item.name}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`font-mono tabular-nums text-sm font-bold ${
                          isPemancingan ? 'text-teal-900' : 'text-sky-900'
                        }`}
                      >
                        {formatRupiah(item.sellPrice)}
                        <span className="text-xs font-normal text-slate-500">/{item.unitLabel}</span>
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          item.itemType === 'Jasa / Non-Stok'
                            ? 'text-slate-500'
                            : isLowStock
                            ? 'text-amber-700 font-semibold'
                            : 'text-slate-600'
                        }`}
                      >
                        {item.itemType === 'Jasa / Non-Stok'
                          ? 'Jasa'
                          : `Stok ${formatNumber(item.stockCurrent)}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Cart & Checkout Panel */}
        <form
          onSubmit={handleCheckout}
          className="xl:col-span-5 bg-white border border-teal-200/80 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-3.5 bg-gradient-to-r from-teal-800 to-teal-700 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-amber-300" />
              <h2 className="text-base font-bold text-white">Keranjang Nota</h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-teal-100">
              {cart.length} item
            </span>
          </div>

          <div className="p-5 space-y-4">

          {cart.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Klik item di sebelah kiri untuk menambahkan ke struk.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
              {cart.map((line) => (
                <div key={line.itemId} className="py-2.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {line.itemName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {line.unit} · {formatRupiah(line.sellPrice)}/{line.unitLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.itemId, 0)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      aria-label={`Hapus ${line.itemName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateCartQty(line.itemId, Number((line.qty - 1).toFixed(2)))}
                        className="w-7 h-7 flex items-center justify-center bg-slate-100 hover:bg-slate-200 rounded text-slate-700 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        value={line.qty}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!isNaN(v)) updateCartQty(line.itemId, v);
                        }}
                        className="w-16 text-center text-sm font-mono tabular-nums py-1 bg-slate-50 border border-slate-200 rounded"
                      />
                      <button
                        type="button"
                        onClick={() => updateCartQty(line.itemId, Number((line.qty + 1).toFixed(2)))}
                        className="w-7 h-7 flex items-center justify-center bg-slate-100 hover:bg-slate-200 rounded text-slate-700 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs text-slate-500 ml-1">{line.unitLabel}</span>
                    </div>

                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {formatRupiah(line.subtotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Split Summary */}
          <div className="bg-gradient-to-br from-teal-50/70 to-sky-50/70 border border-teal-200/70 rounded-lg p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal Unit Pemancingan</span>
              <span className="font-mono tabular-nums font-semibold text-teal-800">
                {formatRupiah(totals.pemancingan)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Subtotal Unit Kantin</span>
              <span className="font-mono tabular-nums font-semibold text-sky-800">
                {formatRupiah(totals.kantin)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-teal-200/70 text-sm font-bold text-slate-900">
              <span>Total Tagihan</span>
              <span className="font-mono tabular-nums text-teal-800">
                {formatRupiah(totals.grandTotal)}
              </span>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Tanggal Transaksi
                </label>
                <input
                  type="date"
                  required
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Pelanggan {paymentMethod === 'Kredit' ? '(Wajib)' : '(Opsional)'}
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={paymentMethod === 'Kredit' ? 'Contoh: Pak Budi Lapak 4' : 'Umum'}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {paymentMethods.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`px-2.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      paymentMethod === m.id
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === 'Tunai' && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Uang Dibayar Pelanggan (Rp)
                  </label>
                  {cashReceivedInput !== '' && (
                    <button
                      type="button"
                      onClick={() => setCashReceivedInput('')}
                      className="text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
                    >
                      Reset Uang Pas
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={cashReceivedInput}
                  onChange={(e) => setCashReceivedInput(e.target.value)}
                  placeholder={`Uang pas (${formatRupiah(totals.grandTotal)})`}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashReceivedInput('')}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 hover:border-teal-600 text-slate-700 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    Uang Pas
                  </button>
                  {[20000, 50000, 100000].map((nominal) => (
                    <button
                      key={nominal}
                      type="button"
                      onClick={() => setCashReceivedInput(String(nominal))}
                      className="px-2.5 py-1 text-[11px] font-mono font-semibold bg-white border border-slate-200 hover:border-teal-600 text-slate-700 rounded-md cursor-pointer whitespace-nowrap"
                    >
                      {formatRupiah(nominal)}
                    </button>
                  ))}
                </div>
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                  {cashShortfall > 0 ? (
                    <>
                      <span className="font-semibold text-rose-700">Kurang Bayar</span>
                      <span className="font-mono tabular-nums text-sm font-bold text-rose-700">
                        {formatRupiah(cashShortfall)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-slate-700">Kembalian</span>
                      <span
                        className={`font-mono tabular-nums text-base font-bold ${
                          changeAmount > 0 ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {formatRupiah(changeAmount)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}

            {paymentMethod === 'Kredit' && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                <label className="block text-xs font-semibold text-amber-900">
                  Uang Muka / DP Awal (Rp) — Isi 0 jika kasbon penuh
                </label>
                <input
                  type="number"
                  min="0"
                  max={totals.grandTotal}
                  value={initialDp}
                  onChange={(e) => setInitialDp(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-amber-300 rounded-lg"
                />
                <p className="text-xs text-amber-800 font-mono tabular-nums">
                  Sisa masuk Piutang:{' '}
                  {formatRupiah(Math.max(0, totals.grandTotal - (Number(initialDp) || 0)))}
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Catatan Nota (Opsional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Nomor lapak, pesanan khusus, dll."
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>
              {submitting
                ? 'Menyimpan & Mencetak...'
                : `Simpan & Cetak (${formatRupiah(totals.grandTotal)})`}
            </span>
          </button>
          </div>
        </form>
      </div>

      <ReceiptPrintModal
        transaction={receiptModalTx}
        autoPrint={autoPrintReceipt}
        storeName={storeName}
        profilePhoto={profilePhoto}
        onClose={() => {
          setReceiptModalTx(null);
          setAutoPrintReceipt(false);
        }}
      />
    </div>
  );
};
