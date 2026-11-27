import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  CalendarRange,
  CreditCard,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings2,
  ShoppingBag,
  Store,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
  sanitizeEmailToDocId,
  STORE_ID,
} from './firebase';
import {
  initializeDefaultDataIfEmpty,
  waitForPendingOwnerClaim,
} from './services/firestoreService';
import {
  ActiveMenu,
  AppSettings,
  DateFilterState,
  DebtPayment,
  Employee,
  Expense,
  ExpenseCategory,
  MasterItem,
  StockMovement,
  Transaction,
} from './types';
import { getMonthEndISO, getMonthStartISO, getTodayISO } from './utils/formatters';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { PosView } from './components/PosView';
import { ReceiptsView } from './components/ReceiptsView';
import { ReceivablesView } from './components/ReceivablesView';
import { ExpensesView } from './components/ExpensesView';
import { MasterDataView } from './components/MasterDataView';
import { DailyReportView } from './components/DailyReportView';
import { MonthlyReportView } from './components/MonthlyReportView';
import { InventoryView } from './components/InventoryView';
import { StaffAndLoginInfoView } from './components/StaffAndLoginInfoView';

const NAV_ITEMS: Array<{
  id: ActiveMenu;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard & Ringkasan', icon: LayoutDashboard },
  { id: 'pos', label: 'Kasir / Input Transaksi', icon: ShoppingBag },
  { id: 'receipts', label: 'Riwayat Struk / Nota', icon: Receipt },
  { id: 'receivables', label: 'Status & Piutang', icon: CreditCard },
  { id: 'expenses', label: 'Pengeluaran Operasional', icon: Wallet },
  { id: 'master', label: 'Master Produk & Biaya', icon: Settings2 },
  { id: 'daily-report', label: 'Laba Rugi & Grafik Harian', icon: BarChart3 },
  { id: 'monthly-report', label: 'Rekapitulasi Bulanan', icon: CalendarRange },
  { id: 'inventory', label: 'Persediaan & Stok', icon: Package },
  { id: 'staff', label: 'Karyawan & Info Login', icon: Users },
];

function TelagaMasApp() {
  const today = getTodayISO();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthorizedStaff, setIsAuthorizedStaff] = useState(false);
  const [canManageEmployees, setCanManageEmployees] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Terminal lock & active employee profile (supports switching cashiers via Username & Password)
  const [terminalLocked, setTerminalLocked] = useState(false);
  const [activeEmployeeSession, setActiveEmployeeSession] = useState<Employee | null>(null);

  const [activeMenu, setActiveMenu] = useState<ActiveMenu>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [filter, setFilter] = useState<DateFilterState>({
    startDate: getMonthStartISO(today),
    endDate: getMonthEndISO(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1),
    unitFilter: 'Semua',
  });

  // Firestore Live State
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [activeOperator, setActiveOperator] = useState<string>('Pemilik');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [masterItems, setMasterItems] = useState<MasterItem[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [debtPayments, setDebtPayments] = useState<DebtPayment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [dataReady, setDataReady] = useState(false);

  // 1. Auth & Staff Authorization Check
  useEffect(() => {
    let activeCheckId = 0;
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      const checkId = ++activeCheckId;
      await waitForPendingOwnerClaim();
      if (checkId !== activeCheckId) return;

      const currentUser = auth.currentUser;
      if (!currentUser || !firebaseUser || currentUser.uid !== firebaseUser.uid) {
        setUser(null);
        setIsAuthorizedStaff(false);
        setCanManageEmployees(false);
        setAuthError(null);
        setTerminalLocked(false);
        setActiveEmployeeSession(null);
        setAuthLoading(false);
        setDataReady(false);
        return;
      }

      setUser(firebaseUser);
      setAuthError(null);
      setTerminalLocked(false);
      setActiveEmployeeSession(null);

      const emailLower = (firebaseUser.email || '').toLowerCase();
      const ownerMatch = Boolean(firebaseUser.emailVerified && emailLower === OWNER_EMAIL);

      if (ownerMatch) {
        setCanManageEmployees(true);
        setIsAuthorizedStaff(true);
        setActiveOperator(firebaseUser.displayName || 'Pemilik');
        try {
          await initializeDefaultDataIfEmpty();
        } catch (err) {
          console.error('Init seed error:', err);
        }
        if (checkId === activeCheckId) setAuthLoading(false);
        return;
      }

      // Username/Password login (@telagamas.local) or registered employee
      const isPasswordEmployee = emailLower.endsWith('@telagamas.local');
      if ((!firebaseUser.emailVerified && !isPasswordEmployee) || !emailLower) {
        setCanManageEmployees(false);
        setIsAuthorizedStaff(false);
        setAuthError('Email akun belum terverifikasi.');
        setAuthLoading(false);
        return;
      }

      const empDocId = sanitizeEmailToDocId(emailLower);
      try {
        const [empSnap, ownerConfigSnap] = await Promise.all([
          getDoc(doc(db, 'employees', empDocId)),
          getDoc(doc(db, 'owner_config', 'primary')),
        ]);
        if (checkId !== activeCheckId) return;
        const isPrimaryOwnerUid =
          ownerConfigSnap.exists() && ownerConfigSnap.data()?.ownerUid === firebaseUser.uid;

        if (empSnap.exists() && empSnap.data()?.isActive === true) {
          const empData = { id: empSnap.id, ...empSnap.data() } as Employee;
          setIsAuthorizedStaff(true);
          setCanManageEmployees(isPrimaryOwnerUid || empData.role === 'admin');
          setActiveEmployeeSession(empData);
          setActiveOperator(empData.name || 'Kasir');
          await initializeDefaultDataIfEmpty();
        } else if (isPrimaryOwnerUid) {
          setIsAuthorizedStaff(true);
          setCanManageEmployees(true);
          setActiveOperator(ownerConfigSnap.data()?.ownerName || 'Pemilik');
          await initializeDefaultDataIfEmpty();
        } else {
          setCanManageEmployees(false);
          setIsAuthorizedStaff(false);
        }
      } catch (err) {
        console.error('Employee auth check failed:', err);
        if (checkId === activeCheckId) {
          setCanManageEmployees(false);
          setIsAuthorizedStaff(false);
        }
      } finally {
        if (checkId === activeCheckId) setAuthLoading(false);
      }
    });

    return () => {
      activeCheckId += 1;
      unsub();
    };
  }, []);

  // 2. Real-time Firestore Subscriptions (only when authenticated & authorized)
  useEffect(() => {
    if (!user || !isAuthorizedStaff) return;

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'app_settings', 'main'),
        (snap) => {
          if (snap.exists()) {
            const data = { id: snap.id, ...snap.data() } as AppSettings;
            setAppSettings(data);
            try {
              localStorage.setItem('telaga_mas_profile_photo', data.profilePhoto || '');
              localStorage.setItem(
                'telaga_mas_store_name',
                data.storeName || 'Pemancingan Telaga Mas & Kantin'
              );
            } catch {
              // ignore storage quota errors
            }
          }
          setDataReady(true);
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'app_settings/main')
      )
    );

    if (canManageEmployees) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'employees'), where('isActive', 'in', [true, false])),
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...d.data() }) as Employee)
              .sort((a, b) => a.name.localeCompare(b.name));
            setEmployees(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'employees')
        )
      );
    }

    unsubs.push(
      onSnapshot(
        query(collection(db, 'master_items'), where('storeId', '==', STORE_ID)),
        (snap) => {
          setMasterItems(
            snap.docs.map((d) => ({ id: d.id, ...d.data() }) as MasterItem)
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'master_items')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'expense_categories'), where('storeId', '==', STORE_ID)),
        (snap) => {
          setExpenseCategories(
            snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ExpenseCategory)
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'expense_categories')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'transactions'), where('storeId', '==', STORE_ID)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as Transaction)
            .sort(
              (a, b) =>
                b.transactionDate.localeCompare(a.transactionDate) ||
                b.receiptNumber.localeCompare(a.receiptNumber)
            );
          setTransactions(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'debt_payments'), where('storeId', '==', STORE_ID)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as DebtPayment)
            .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
          setDebtPayments(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'debt_payments')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'expenses'), where('storeId', '==', STORE_ID)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as Expense)
            .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
          setExpenses(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'expenses')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'stock_movements'), where('storeId', '==', STORE_ID)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as StockMovement)
            .sort((a, b) => b.movementDate.localeCompare(a.movementDate));
          setStockMovements(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'stock_movements')
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, isAuthorizedStaff, canManageEmployees]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-teal-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600 font-medium">Memeriksa sesi login...</p>
        </div>
      </div>
    );
  }

  if (!user || !isAuthorizedStaff || terminalLocked) {
    return (
      <LoginView
        user={user}
        terminalLocked={terminalLocked}
        accessDenied={Boolean(user && !isAuthorizedStaff)}
        authError={authError}
        onUnlockTerminal={(emp) => {
          setActiveEmployeeSession(emp);
          setActiveOperator(emp.name);
          setTerminalLocked(false);
        }}
      />
    );
  }

  const operators = appSettings?.operators || ['Pemilik', 'Kasir Pagi', 'Kasir Sore'];
  const currentMenuLabel =
    NAV_ITEMS.find((n) => n.id === activeMenu)?.label || 'Dashboard';

  const currentUserLabel = activeEmployeeSession
    ? `${activeEmployeeSession.name} (${activeEmployeeSession.username})`
    : user.displayName || 'Pemilik';

  const currentUserRoleLabel = activeEmployeeSession
    ? activeEmployeeSession.role === 'admin'
      ? 'Admin'
      : 'Kasir'
    : 'Pemilik Utama';

  const handleLockTerminal = () => {
    setTerminalLocked(true);
  };

  const storeName = appSettings?.storeName || 'Pemancingan Telaga Mas & Kantin';
  const profilePhoto = appSettings?.profilePhoto || '';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-teal-50/40 to-sky-50/40 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-gradient-to-b from-slate-900 via-slate-900 to-teal-950 text-slate-200 no-print border-r border-slate-800/80">
        <button
          type="button"
          onClick={() => setActiveMenu('staff')}
          title="Klik untuk ubah foto profil Telaga Mas"
          className="h-16 px-5 flex items-center gap-3 border-b border-slate-800/90 shrink-0 text-left hover:bg-white/5 transition-colors cursor-pointer"
        >
          {profilePhoto ? (
            <img
              src={profilePhoto}
              alt={storeName}
              className="w-9 h-9 rounded-lg object-cover border border-teal-500/40 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4 text-white" />
            </div>
          )}
          <div className="min-w-0">
            <span className="block text-sm font-bold text-white tracking-tight truncate">
              {storeName}
            </span>
            <span className="block text-[10px] text-teal-300/80">
              Klik untuk ganti profil
            </span>
          </div>
        </button>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveMenu(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-all text-left cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-200' : 'text-teal-400/80'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/90 space-y-2.5 bg-slate-950/30">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{currentUserLabel}</p>
            <p className="text-amber-300 text-[11px] font-medium">{currentUserRoleLabel}</p>
          </div>
          {canManageEmployees && (
            <button
              type="button"
              onClick={handleLockTerminal}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-teal-700 hover:bg-teal-600 text-white rounded-lg cursor-pointer transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Ganti User / Kunci Layar
            </button>
          )}
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-slate-800/90 hover:bg-slate-700 text-slate-200 rounded-lg cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-full bg-slate-900 text-slate-200 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                {profilePhoto ? (
                  <img
                    src={profilePhoto}
                    alt={storeName}
                    className="w-8 h-8 rounded-lg object-cover border border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
                    <Store className="w-4 h-4 text-white" />
                  </div>
                )}
                <span className="text-sm font-bold text-white truncate">{storeName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeMenu === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveMenu(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg text-left ${
                      active
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800 space-y-2">
              {canManageEmployees && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    handleLockTerminal();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-teal-700 text-white rounded-lg"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Ganti User / Kunci Layar
                </button>
              )}
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-slate-800 text-slate-200 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Akun
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white/90 backdrop-blur-sm border-b border-teal-100 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-slate-500 truncate">
              <span>{storeName}</span>
              <span className="mx-2 text-teal-500" aria-hidden="true">/</span>
              <span className="text-teal-900 font-semibold">{currentMenuLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <label className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
                Operator Aktif:
              </label>
              <select
                value={activeOperator}
                onChange={(e) => setActiveOperator(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold bg-teal-50/70 border border-teal-200 rounded-lg text-teal-950"
              >
                {!operators.includes(activeOperator) && (
                  <option value={activeOperator}>{activeOperator}</option>
                )}
                {operators.map((op) => (
                  <option key={op} value={op}>
                    {op}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">
          {!dataReady ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <div className="w-8 h-8 border-4 border-teal-700 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-slate-600">Memuat data usaha dari Cloud Firestore...</p>
            </div>
          ) : (
            <>
              {activeMenu === 'dashboard' && (
                <DashboardView
                  transactions={transactions}
                  expenses={expenses}
                  debtPayments={debtPayments}
                  masterItems={masterItems}
                  filter={filter}
                  onFilterChange={setFilter}
                  onNavigate={setActiveMenu}
                  storeName={storeName}
                  profilePhoto={profilePhoto}
                />
              )}
              {activeMenu === 'pos' && (
                <PosView
                  masterItems={masterItems}
                  activeOperator={activeOperator}
                  storeName={storeName}
                  profilePhoto={profilePhoto}
                />
              )}
              {activeMenu === 'receipts' && (
                <ReceiptsView
                  transactions={transactions}
                  filter={filter}
                  onFilterChange={setFilter}
                  activeOperator={activeOperator}
                  storeName={storeName}
                  profilePhoto={profilePhoto}
                  onNavigate={setActiveMenu}
                />
              )}
              {activeMenu === 'receivables' && (
                <ReceivablesView
                  transactions={transactions}
                  debtPayments={debtPayments}
                  activeOperator={activeOperator}
                />
              )}
              {activeMenu === 'expenses' && (
                <ExpensesView
                  expenses={expenses}
                  expenseCategories={expenseCategories}
                  filter={filter}
                  onFilterChange={setFilter}
                  activeOperator={activeOperator}
                />
              )}
              {activeMenu === 'master' && (
                <MasterDataView
                  masterItems={masterItems}
                  expenseCategories={expenseCategories}
                  transactions={transactions}
                />
              )}
              {activeMenu === 'daily-report' && (
                <DailyReportView
                  transactions={transactions}
                  expenses={expenses}
                  debtPayments={debtPayments}
                  filter={filter}
                  onFilterChange={setFilter}
                />
              )}
              {activeMenu === 'monthly-report' && (
                <MonthlyReportView transactions={transactions} expenses={expenses} />
              )}
              {activeMenu === 'inventory' && (
                <InventoryView
                  masterItems={masterItems}
                  stockMovements={stockMovements}
                  activeOperator={activeOperator}
                />
              )}
              {activeMenu === 'staff' && (
                <StaffAndLoginInfoView
                  employees={employees}
                  storeName={storeName}
                  profilePhoto={profilePhoto}
                  canManageEmployees={canManageEmployees}
                  currentUserLabel={currentUserLabel}
                  currentUserRoleLabel={currentUserRoleLabel}
                  onLockTerminal={canManageEmployees ? handleLockTerminal : undefined}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TelagaMasApp />
    </ErrorBoundary>
  );
}
