export type BusinessUnit = 'Pemancingan' | 'Kantin';
export type ExpenseUnit = 'Pemancingan' | 'Kantin' | 'Operasional Bersama';
export type UnitFilter = 'Semua' | 'Pemancingan' | 'Kantin';

export type ItemType = 'Barang Fisik' | 'Jasa / Non-Stok';
export type PaymentMethod = 'Tunai' | 'Transfer' | 'QRIS' | 'Kredit';
export type SettlementMethod = 'Tunai' | 'Transfer' | 'QRIS';
export type ExpensePaymentMethod = 'Tunai' | 'Transfer';
export type PaymentStatus = 'Lunas' | 'Sebagian' | 'Belum Lunas';
export type EmployeeRole = 'admin' | 'kasir';

export interface AppSettings {
  id: string;
  storeId: 'telaga_mas';
  storeName: string;
  profilePhoto?: string;
  initialized: boolean;
  operators: string[];
  updatedAt?: unknown;
  updatedByUid: string;
}

export interface Employee {
  id: string;
  username: string;
  loginEmail: string;
  email: string;
  name: string;
  role: EmployeeRole;
  passwordSalt: string;
  passwordHash: string;
  isActive: boolean;
  addedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MasterItem {
  id: string;
  storeId: 'telaga_mas';
  name: string;
  unit: BusinessUnit;
  itemType: ItemType;
  category: string;
  unitLabel: string;
  sellPrice: number;
  costPrice: number;
  stockInitial: number;
  stockIn: number;
  stockOut: number;
  stockCurrent: number;
  minStockAlert: number;
  isActive: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseCategory {
  id: string;
  storeId: 'telaga_mas';
  name: string;
  unit: ExpenseUnit;
  isActive: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionLineItem {
  itemId: string;
  itemName: string;
  unit: BusinessUnit;
  itemType: ItemType;
  category: string;
  unitLabel: string;
  qty: number;
  sellPrice: number;
  costPrice: number;
  subtotal: number;
  subtotalHpp: number;
}

export interface Transaction {
  id: string;
  storeId: 'telaga_mas';
  receiptNumber: string;
  transactionDate: string; // YYYY-MM-DD
  items: TransactionLineItem[];
  pemancinganRevenue: number;
  pemancinganHpp: number;
  kantinRevenue: number;
  kantinHpp: number;
  totalAmount: number;
  totalHpp: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  cashReceived?: number;
  changeAmount?: number;
  remainingDebt: number;
  customerName: string;
  notes: string;
  cashierName: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DebtPayment {
  id: string;
  storeId: 'telaga_mas';
  transactionId: string;
  receiptNumber: string;
  customerName: string;
  paymentDate: string; // YYYY-MM-DD
  amount: number;
  paymentMethod: SettlementMethod;
  notes: string;
  recordedByName: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface Expense {
  id: string;
  storeId: 'telaga_mas';
  expenseDate: string; // YYYY-MM-DD
  unit: ExpenseUnit;
  category: string;
  amount: number;
  description: string;
  paymentMethod: ExpensePaymentMethod;
  recordedByName: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StockMovement {
  id: string;
  storeId: 'telaga_mas';
  itemId: string;
  itemName: string;
  unit: BusinessUnit;
  movementDate: string;
  type: 'Stok Masuk' | 'Penjualan' | 'Roll-back Nota' | 'Penyesuaian';
  qtyChange: number;
  referenceId: string;
  notes: string;
  recordedByName: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface DateFilterState {
  startDate: string;
  endDate: string;
  unitFilter: UnitFilter;
}

export type ActiveMenu =
  | 'dashboard'
  | 'pos'
  | 'receipts'
  | 'receivables'
  | 'expenses'
  | 'master'
  | 'daily-report'
  | 'monthly-report'
  | 'inventory'
  | 'staff';
