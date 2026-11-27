import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Printer, X } from 'lucide-react';
import { Transaction } from '../types';
import { formatDateID, formatNumber, formatRupiah } from '../utils/formatters';

interface ReceiptPrintModalProps {
  transaction: Transaction | null;
  autoPrint?: boolean;
  storeName?: string;
  profilePhoto?: string;
  onClose: () => void;
}

export const ReceiptPrintModal: React.FC<ReceiptPrintModalProps> = ({
  transaction,
  autoPrint = false,
  storeName = 'Pemancingan Telaga Mas & Kantin',
  profilePhoto = '',
  onClose,
}) => {
  const triggerPrint = () => {
    document.body.classList.add('printing-receipt');
    const cleanup = () => {
      document.body.classList.remove('printing-receipt');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1500);
    }, 80);
  };

  useEffect(() => {
    return () => {
      document.body.classList.remove('printing-receipt');
    };
  }, []);

  useEffect(() => {
    if (!transaction || !autoPrint) return;
    const timer = setTimeout(() => {
      triggerPrint();
    }, 150);
    return () => clearTimeout(timer);
  }, [transaction, autoPrint]);

  if (!transaction || typeof document === 'undefined') return null;

  const modalContent = (
    <div
      id="receipt-print-portal"
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:static print:inset-auto print:bg-white print:p-0 print:block"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden print:border-0 print:rounded-none print:max-w-[80mm] print:max-h-none print:shadow-none print:mx-auto">
        {/* Modal Action Bar (Hidden when printing) */}
        <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2 text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="text-xs font-bold">Struk Transaksi Tersimpan</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
            aria-label="Tutup struk"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Thermal Receipt Body */}
        <div className="p-6 overflow-y-auto print:p-2 print:overflow-visible">
          <div className="text-center pb-3 border-b border-dashed border-slate-300 space-y-1.5">
            {profilePhoto && (
              <img
                src={profilePhoto}
                alt={storeName}
                className="w-12 h-12 rounded-full object-cover mx-auto border border-slate-200"
              />
            )}
            <h3 className="text-base font-bold text-slate-900 tracking-tight uppercase">
              {storeName}
            </h3>
            <p className="text-[11px] text-slate-600">
              Struk Pembayaran Resmi
            </p>
          </div>

          <div className="py-3 border-b border-dashed border-slate-300 space-y-1 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">No. Nota</span>
              <span className="font-mono font-bold text-slate-900">
                {transaction.receiptNumber}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Tanggal</span>
              <span className="text-slate-900">{formatDateID(transaction.transactionDate)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Kasir</span>
              <span className="text-slate-900">{transaction.cashierName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Pelanggan</span>
              <span className="font-medium text-slate-900">{transaction.customerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Pembayaran</span>
              <span className="font-semibold text-slate-900">
                {transaction.paymentMethod} ({transaction.paymentStatus})
              </span>
            </div>
          </div>

          {/* Itemized List */}
          <div className="py-3 border-b border-dashed border-slate-300 space-y-2.5">
            {transaction.items.map((item, idx) => (
              <div key={`${item.itemId}-${idx}`} className="text-xs space-y-0.5">
                <div className="flex justify-between gap-2 font-medium text-slate-900">
                  <span>{item.itemName}</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {formatRupiah(item.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>
                    {item.unit} · {formatNumber(item.qty)} {item.unitLabel} × {formatRupiah(item.sellPrice)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="py-3 border-b border-dashed border-slate-300 space-y-1.5 text-xs">
            {transaction.pemancinganRevenue > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Pemancingan</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(transaction.pemancinganRevenue)}
                </span>
              </div>
            )}
            {transaction.kantinRevenue > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Kantin</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(transaction.kantinRevenue)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-1.5 border-t border-slate-200 text-sm font-bold text-slate-900">
              <span>TOTAL</span>
              <span className="font-mono tabular-nums">
                {formatRupiah(transaction.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>{transaction.paymentMethod === 'Tunai' ? 'Uang Bayar (Tunai)' : 'Dibayar'}</span>
              <span className="font-mono tabular-nums font-semibold">
                {formatRupiah(
                  transaction.paymentMethod === 'Tunai' && transaction.cashReceived !== undefined
                    ? transaction.cashReceived
                    : transaction.paidAmount
                )}
              </span>
            </div>
            {transaction.paymentMethod === 'Tunai' &&
              (transaction.changeAmount !== undefined || transaction.cashReceived !== undefined) && (
                <div className="flex justify-between text-slate-900 font-semibold">
                  <span>Kembalian</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(
                      transaction.changeAmount ??
                        Math.max(0, (transaction.cashReceived ?? transaction.totalAmount) - transaction.totalAmount)
                    )}
                  </span>
                </div>
              )}
            {transaction.remainingDebt > 0 && (
              <div className="flex justify-between text-rose-700 font-semibold">
                <span>Sisa Piutang / Kasbon</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(transaction.remainingDebt)}
                </span>
              </div>
            )}
            {transaction.notes && (
              <p className="pt-1.5 text-[11px] text-slate-600">
                Catatan: {transaction.notes}
              </p>
            )}
          </div>

          <div className="pt-3 text-center text-[11px] text-slate-500 space-y-0.5">
            <p className="font-medium text-slate-700">Terima kasih atas kunjungan Anda!</p>
            <p>Selamat memancing & menikmati hidangan kami.</p>
          </div>
        </div>

        {/* Footer Buttons (Hidden when printing) */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
          >
            Tutup / Nota Baru
          </button>
          <button
            type="button"
            onClick={triggerPrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Struk
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
