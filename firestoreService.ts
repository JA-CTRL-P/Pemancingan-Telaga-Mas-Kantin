import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  generateSalt,
  getSecondaryAuth,
  handleFirestoreError,
  hashPassword,
  OperationType,
  sanitizeEmailToDocId,
  sanitizeUsername,
  STORE_ID,
  usernameToLoginEmail,
  verifyPassword,
} from '../firebase';
import {
  BusinessUnit,
  DebtPayment,
  Employee,
  EmployeeRole,
  Expense,
  ExpensePaymentMethod,
  ExpenseUnit,
  ItemType,
  MasterItem,
  PaymentMethod,
  PaymentStatus,
  SettlementMethod,
  Transaction,
  TransactionLineItem,
} from '../types';
import { generateReceiptNumber, getTodayISO } from '../utils/formatters';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sesi login belum aktif. Silakan masuk terlebih dahulu.');
  }
  return uid;
}

let pendingOwnerClaimPromise: Promise<void> | null = null;

export async function waitForPendingOwnerClaim(): Promise<void> {
  if (pendingOwnerClaimPromise) {
    await pendingOwnerClaimPromise.catch(() => {});
  }
}

export async function claimPrimaryOwnerAccount(input: {
  username: string;
  password: string;
  name: string;
}): Promise<void> {
  const cleanUser = sanitizeUsername(input.username);
  if (cleanUser.length < 3 || cleanUser.length > 40) {
    throw new Error('Username minimal 3 karakter (huruf kecil, angka, titik, atau strip).');
  }
  if (input.password.trim().length < 6) {
    throw new Error('Password minimal 6 karakter.');
  }
  if (!input.name.trim()) {
    throw new Error('Nama pemilik wajib diisi.');
  }

  const runClaim = async () => {
    const loginEmail = usernameToLoginEmail(cleanUser);
    const docId = sanitizeEmailToDocId(loginEmail);
    const cred = await createUserWithEmailAndPassword(auth, loginEmail, input.password.trim());
    const uid = cred.user.uid;

    const ownerRef = doc(db, 'owner_config', 'primary');
    const existingOwner = await getDoc(ownerRef);
    if (existingOwner.exists()) {
      await firebaseSignOut(auth).catch(() => {});
      throw new Error('Akun Pemilik utama sudah pernah dibuat. Silakan masuk di tab Login.');
    }

    const salt = generateSalt();
    const hash = await hashPassword(input.password.trim(), salt);

    try {
      const batch = writeBatch(db);
      batch.set(ownerRef, {
        storeId: STORE_ID,
        ownerUid: uid,
        ownerUsername: cleanUser,
        ownerName: cleanStr(input.name, 80),
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'employees', docId), {
        username: cleanUser,
        loginEmail,
        email: '',
        name: cleanStr(input.name, 80),
        role: 'admin',
        passwordSalt: salt,
        passwordHash: hash,
        isActive: true,
        addedByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      await firebaseSignOut(auth).catch(() => {});
      handleFirestoreError(error, OperationType.WRITE, 'owner_config/primary');
    }
  };

  pendingOwnerClaimPromise = runClaim();
  try {
    await pendingOwnerClaimPromise;
  } finally {
    pendingOwnerClaimPromise = null;
  }
}

function cleanStr(val: string, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

const DEFAULT_MASTER_ITEMS: Array<{
  name: string;
  unit: BusinessUnit;
  itemType: ItemType;
  category: string;
  unitLabel: string;
  sellPrice: number;
  costPrice: number;
  stockInitial: number;
  minStockAlert: number;
}> = [
  { name: 'Tiket Mancing Harian (Kolam Umum)', unit: 'Pemancingan', itemType: 'Jasa / Non-Stok', category: 'Tiket Kolam', unitLabel: 'tiket', sellPrice: 35000, costPrice: 0, stockInitial: 0, minStockAlert: 0 },
  { name: 'Tiket Mancing Galatama / Lomba', unit: 'Pemancingan', itemType: 'Jasa / Non-Stok', category: 'Tiket Kolam', unitLabel: 'tiket', sellPrice: 75000, costPrice: 0, stockInitial: 0, minStockAlert: 0 },
  { name: 'Sewa Joran & Reel Lengkap', unit: 'Pemancingan', itemType: 'Jasa / Non-Stok', category: 'Sewa Alat', unitLabel: 'set', sellPrice: 20000, costPrice: 0, stockInitial: 0, minStockAlert: 0 },
  { name: 'Umpan Pelet Telaga Wangi', unit: 'Pemancingan', itemType: 'Barang Fisik', category: 'Umpan', unitLabel: 'bungkus', sellPrice: 12000, costPrice: 7000, stockInitial: 40, minStockAlert: 10 },
  { name: 'Umpan Cacing / Kroto Segar', unit: 'Pemancingan', itemType: 'Barang Fisik', category: 'Umpan', unitLabel: 'porsi', sellPrice: 15000, costPrice: 9000, stockInitial: 25, minStockAlert: 5 },
  { name: 'Hasil Timbang Ikan Mas', unit: 'Pemancingan', itemType: 'Barang Fisik', category: 'Hasil Timbang Ikan', unitLabel: 'kg', sellPrice: 42000, costPrice: 30000, stockInitial: 100, minStockAlert: 20 },
  { name: 'Hasil Timbang Ikan Nila / Lele', unit: 'Pemancingan', itemType: 'Barang Fisik', category: 'Hasil Timbang Ikan', unitLabel: 'kg', sellPrice: 34000, costPrice: 24000, stockInitial: 100, minStockAlert: 20 },
  { name: 'Nasi Goreng Telaga Mas', unit: 'Kantin', itemType: 'Barang Fisik', category: 'Makanan', unitLabel: 'porsi', sellPrice: 22000, costPrice: 12000, stockInitial: 30, minStockAlert: 5 },
  { name: 'Ikan Bakar / Goreng + Nasi', unit: 'Kantin', itemType: 'Barang Fisik', category: 'Makanan', unitLabel: 'porsi', sellPrice: 28000, costPrice: 16000, stockInitial: 25, minStockAlert: 5 },
  { name: 'Mie Rebus / Goreng Telur', unit: 'Kantin', itemType: 'Barang Fisik', category: 'Makanan', unitLabel: 'porsi', sellPrice: 15000, costPrice: 7500, stockInitial: 40, minStockAlert: 8 },
  { name: 'Es Teh Manis / Teh Hangat', unit: 'Kantin', itemType: 'Barang Fisik', category: 'Minuman', unitLabel: 'gelas', sellPrice: 6000, costPrice: 2000, stockInitial: 80, minStockAlert: 15 },
  { name: 'Kopi Hitam / Kopi Susu', unit: 'Kantin', itemType: 'Barang Fisik', category: 'Minuman', unitLabel: 'gelas', sellPrice: 8000, costPrice: 3000, stockInitial: 60, minStockAlert: 10 },
  { name: 'Air Mineral Botol 600ml', unit: 'Kantin', itemType: 'Barang Fisik', category: 'Minuman', unitLabel: 'botol', sellPrice: 5000, costPrice: 2500, stockInitial: 72, minStockAlert: 12 },
  { name: 'Gorengan & Camilan Hangat', unit: 'Kantin', itemType: 'Barang Fisik', category: 'Camilan', unitLabel: 'porsi', sellPrice: 10000, costPrice: 5000, stockInitial: 35, minStockAlert: 8 },
];

const DEFAULT_EXPENSE_CATEGORIES: Array<{ name: string; unit: ExpenseUnit }> = [
  { name: 'Pembelian Bibit / Ikan Kolam', unit: 'Pemancingan' },
  { name: 'Pakan & Umpan Ikan', unit: 'Pemancingan' },
  { name: 'Perawatan & Kebersihan Kolam', unit: 'Pemancingan' },
  { name: 'Gaji Penjaga Kolam', unit: 'Pemancingan' },
  { name: 'Belanja Bahan Baku Makanan & Minuman', unit: 'Kantin' },
  { name: 'Gas Elpiji & Air Galon Kantin', unit: 'Kantin' },
  { name: 'Listrik & Air Kantin', unit: 'Kantin' },
  { name: 'Gaji Pegawai Kantin', unit: 'Kantin' },
  { name: 'Kebersihan & Keamanan Area', unit: 'Operasional Bersama' },
  { name: 'Listrik & Penerangan Umum', unit: 'Operasional Bersama' },
  { name: 'Perawatan Fasilitas & Lain-lain', unit: 'Operasional Bersama' },
];

/**
 * Non-destructive initial seed: runs ONLY if app_settings/main does not exist yet
 * AND master_items & expense_categories are completely empty.
 * Never overwrites or resets existing valid data.
 */
export async function initializeDefaultDataIfEmpty(): Promise<void> {
  const uid = requireUid();
  const settingsRef = doc(db, 'app_settings', 'main');

  try {
    const settingsSnap = await getDoc(settingsRef);
    if (settingsSnap.exists()) return;

    const existingItemsSnap = await getDocs(
      query(collection(db, 'master_items'), where('storeId', '==', STORE_ID), limit(1))
    );
    const existingCatsSnap = await getDocs(
      query(collection(db, 'expense_categories'), where('storeId', '==', STORE_ID), limit(1))
    );

    const batch = writeBatch(db);
    batch.set(settingsRef, {
      storeId: STORE_ID,
      storeName: 'Pemancingan Telaga Mas & Kantin',
      initialized: true,
      operators: ['Pemilik', 'Kasir Pagi', 'Kasir Sore', 'Kasir Kantin'],
      updatedAt: serverTimestamp(),
      updatedByUid: uid,
    });

    if (existingItemsSnap.empty) {
      for (const item of DEFAULT_MASTER_ITEMS) {
        const ref = doc(collection(db, 'master_items'));
        batch.set(ref, {
          storeId: STORE_ID,
          name: item.name,
          unit: item.unit,
          itemType: item.itemType,
          category: item.category,
          unitLabel: item.unitLabel,
          sellPrice: item.sellPrice,
          costPrice: item.costPrice,
          stockInitial: item.stockInitial,
          stockIn: 0,
          stockOut: 0,
          stockCurrent: item.stockInitial,
          minStockAlert: item.minStockAlert,
          isActive: true,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (existingCatsSnap.empty) {
      for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
        const ref = doc(collection(db, 'expense_categories'));
        batch.set(ref, {
          storeId: STORE_ID,
          name: cat.name,
          unit: cat.unit,
          isActive: true,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'app_settings/main');
  }
}

export async function updateOperators(operators: string[], storeName: string): Promise<void> {
  const uid = requireUid();
  const cleanedOps = operators
    .map((o) => cleanStr(o, 60))
    .filter(Boolean)
    .slice(0, 20);
  if (cleanedOps.length === 0) cleanedOps.push('Kasir');

  const ref = doc(db, 'app_settings', 'main');
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          storeId: STORE_ID,
          storeName: cleanStr(storeName, 100) || 'Pemancingan Telaga Mas & Kantin',
          initialized: true,
          operators: cleanedOps,
          updatedAt: serverTimestamp(),
          updatedByUid: uid,
        });
      } else {
        tx.update(ref, {
          storeName: cleanStr(storeName, 100) || 'Pemancingan Telaga Mas & Kantin',
          operators: cleanedOps,
          updatedAt: serverTimestamp(),
          updatedByUid: uid,
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'app_settings/main');
  }
}

export async function updateStoreProfile(input: {
  storeName: string;
  profilePhoto: string;
}): Promise<void> {
  const uid = requireUid();
  const safeName = cleanStr(input.storeName, 100) || 'Pemancingan Telaga Mas & Kantin';
  const safePhoto =
    input.profilePhoto === '' ||
    (input.profilePhoto.length <= 60000 &&
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(input.profilePhoto))
      ? input.profilePhoto
      : '';

  const ref = doc(db, 'app_settings', 'main');
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          storeId: STORE_ID,
          storeName: safeName,
          profilePhoto: safePhoto,
          initialized: true,
          operators: ['Pemilik', 'Kasir Pagi', 'Kasir Sore', 'Kasir Kantin'],
          updatedAt: serverTimestamp(),
          updatedByUid: uid,
        });
      } else {
        tx.update(ref, {
          storeName: safeName,
          profilePhoto: safePhoto,
          updatedAt: serverTimestamp(),
          updatedByUid: uid,
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'app_settings/main');
  }
}

// --- Employees CRUD (Username & Password + Optional Google Email) ---
export interface UpsertEmployeeResult {
  username: string;
  authProviderStatus: 'synced' | 'provider_disabled' | 'password_mismatch' | 'skipped';
}

export async function upsertEmployee(input: {
  username: string;
  password?: string;
  email?: string;
  name: string;
  role: EmployeeRole;
  isActive: boolean;
  existingEmployee?: Employee;
}): Promise<UpsertEmployeeResult> {
  const uid = requireUid();
  const cleanUser = sanitizeUsername(input.username);
  if (cleanUser.length < 3 || cleanUser.length > 40) {
    throw new Error('Username minimal 3 karakter (hanya huruf kecil, angka, titik, garis bawah, atau strip).');
  }

  const loginEmail = usernameToLoginEmail(cleanUser);
  const docId = sanitizeEmailToDocId(loginEmail);
  const ref = doc(db, 'employees', docId);
  const optionalGoogleEmail = cleanStr(input.email || '', 150).toLowerCase();

  let passwordSalt = input.existingEmployee?.passwordSalt || '';
  let passwordHash = input.existingEmployee?.passwordHash || '';

  if (input.password && input.password.trim().length > 0) {
    if (input.password.trim().length < 4) {
      throw new Error('Password minimal 4 karakter.');
    }
    passwordSalt = generateSalt();
    passwordHash = await hashPassword(input.password.trim(), passwordSalt);
  } else if (!passwordSalt || !passwordHash) {
    throw new Error('Password wajib diisi untuk akun karyawan baru.');
  }

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          username: cleanUser,
          loginEmail,
          email: optionalGoogleEmail,
          name: cleanStr(input.name, 80),
          role: input.role,
          passwordSalt,
          passwordHash,
          isActive: input.isActive,
          addedByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          email: optionalGoogleEmail,
          name: cleanStr(input.name, 80),
          role: input.role,
          passwordSalt,
          passwordHash,
          isActive: input.isActive,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `employees/${docId}`);
  }

  // Also sync to Firebase Email/Password Auth via secondary app if password was provided & provider is enabled
  let authProviderStatus: UpsertEmployeeResult['authProviderStatus'] = 'skipped';
  if (input.password && input.password.trim().length >= 6) {
    try {
      const secAuth = getSecondaryAuth();
      try {
        await createUserWithEmailAndPassword(secAuth, loginEmail, input.password.trim());
        authProviderStatus = 'synced';
      } catch (createErr: unknown) {
        const code = (createErr as { code?: string })?.code || '';
        if (code === 'auth/email-already-in-use') {
          try {
            await signInWithEmailAndPassword(secAuth, loginEmail, input.password.trim());
            authProviderStatus = 'synced';
          } catch {
            authProviderStatus = 'password_mismatch';
          }
        } else if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
          authProviderStatus = 'provider_disabled';
        }
      } finally {
        if (secAuth.currentUser) {
          await firebaseSignOut(secAuth).catch(() => {});
        }
      }
    } catch {
      authProviderStatus = 'provider_disabled';
    }
  }

  return { username: cleanUser, authProviderStatus };
}

export async function verifyEmployeeCredentials(
  username: string,
  password: string
): Promise<Employee | null> {
  const cleanUser = sanitizeUsername(username);
  if (!cleanUser || !password) return null;
  const loginEmail = usernameToLoginEmail(cleanUser);
  const docId = sanitizeEmailToDocId(loginEmail);
  try {
    const snap = await getDoc(doc(db, 'employees', docId));
    if (!snap.exists()) return null;
    const emp = { id: snap.id, ...snap.data() } as Employee;
    if (!emp.isActive) return null;
    const ok = await verifyPassword(password.trim(), emp.passwordSalt, emp.passwordHash);
    return ok ? emp : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `employees/${docId}`);
  }
}

export async function removeEmployee(employeeId: string): Promise<void> {
  const ref = doc(db, 'employees', employeeId);
  try {
    const batch = writeBatch(db);
    batch.delete(ref);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `employees/${employeeId}`);
  }
}

// --- Master Items CRUD & Stock In ---
export async function saveMasterItem(
  input: {
    id?: string;
    name: string;
    unit: BusinessUnit;
    itemType: ItemType;
    category: string;
    unitLabel: string;
    sellPrice: number;
    costPrice: number;
    stockInitial: number;
    minStockAlert: number;
    isActive: boolean;
  },
  existingItem?: MasterItem
): Promise<void> {
  const uid = requireUid();
  const isPhysical = input.itemType === 'Barang Fisik';
  const sellPrice = Math.max(0, Math.round(input.sellPrice));
  const costPrice = Math.max(0, Math.round(input.costPrice));
  const stockInitial = isPhysical ? Math.max(0, Number(input.stockInitial) || 0) : 0;
  const minStockAlert = isPhysical ? Math.max(0, Number(input.minStockAlert) || 0) : 0;

  if (input.id && existingItem) {
    const ref = doc(db, 'master_items', input.id);
    const stockIn = isPhysical ? existingItem.stockIn : 0;
    const stockOut = isPhysical ? existingItem.stockOut : 0;
    const stockCurrent = isPhysical ? Number((stockInitial + stockIn - stockOut).toFixed(3)) : 0;
    try {
      await runTransaction(db, async (tx) => {
        tx.update(ref, {
          name: cleanStr(input.name, 100),
          unit: input.unit,
          itemType: input.itemType,
          category: cleanStr(input.category, 60),
          unitLabel: cleanStr(input.unitLabel, 20) || 'pcs',
          sellPrice,
          costPrice,
          stockInitial,
          stockIn,
          stockOut,
          stockCurrent,
          minStockAlert,
          isActive: input.isActive,
          updatedAt: serverTimestamp(),
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `master_items/${input.id}`);
    }
  } else {
    const ref = doc(collection(db, 'master_items'));
    try {
      const batch = writeBatch(db);
      batch.set(ref, {
        storeId: STORE_ID,
        name: cleanStr(input.name, 100),
        unit: input.unit,
        itemType: input.itemType,
        category: cleanStr(input.category, 60),
        unitLabel: cleanStr(input.unitLabel, 20) || 'pcs',
        sellPrice,
        costPrice,
        stockInitial,
        stockIn: 0,
        stockOut: 0,
        stockCurrent: stockInitial,
        minStockAlert,
        isActive: true,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'master_items');
    }
  }
}

export async function archiveOrDeleteMasterItem(
  item: MasterItem,
  isUsedInTransactions: boolean
): Promise<'archived' | 'deleted'> {
  const ref = doc(db, 'master_items', item.id);
  try {
    if (isUsedInTransactions) {
      await runTransaction(db, async (tx) => {
        tx.update(ref, {
          isActive: false,
          updatedAt: serverTimestamp(),
        });
      });
      return 'archived';
    } else {
      const batch = writeBatch(db);
      batch.delete(ref);
      await batch.commit();
      return 'deleted';
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isUsedInTransactions ? OperationType.UPDATE : OperationType.DELETE,
      `master_items/${item.id}`
    );
  }
}

export async function restoreMasterItem(itemId: string): Promise<void> {
  const ref = doc(db, 'master_items', itemId);
  try {
    await runTransaction(db, async (tx) => {
      tx.update(ref, {
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `master_items/${itemId}`);
  }
}

export async function addStockIn(input: {
  item: MasterItem;
  qtyAdded: number;
  movementDate: string;
  notes: string;
  recordedByName: string;
}): Promise<void> {
  const uid = requireUid();
  const qty = Number(input.qtyAdded);
  if (!(qty > 0)) throw new Error('Jumlah stok masuk harus lebih dari 0.');

  const itemRef = doc(db, 'master_items', input.item.id);
  const movRef = doc(collection(db, 'stock_movements'));

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(itemRef);
      if (!snap.exists()) throw new Error('Item tidak ditemukan.');
      const data = snap.data() as MasterItem;
      const newStockIn = Number(((data.stockIn || 0) + qty).toFixed(3));
      const newStockCurrent = Number(
        ((data.stockInitial || 0) + newStockIn - (data.stockOut || 0)).toFixed(3)
      );

      tx.update(itemRef, {
        stockIn: newStockIn,
        stockCurrent: newStockCurrent,
        updatedAt: serverTimestamp(),
      });

      tx.set(movRef, {
        storeId: STORE_ID,
        itemId: input.item.id,
        itemName: cleanStr(data.name, 100),
        unit: data.unit,
        movementDate: input.movementDate || getTodayISO(),
        type: 'Stok Masuk',
        qtyChange: qty,
        referenceId: 'RESTOK',
        notes: cleanStr(input.notes || 'Penambahan stok masuk', 200),
        recordedByName: cleanStr(input.recordedByName, 80) || 'Admin',
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `master_items/${input.item.id}`);
  }
}

// --- Expense Categories CRUD ---
export async function saveExpenseCategory(input: {
  id?: string;
  name: string;
  unit: ExpenseUnit;
  isActive: boolean;
}): Promise<void> {
  const uid = requireUid();
  try {
    if (input.id) {
      const ref = doc(db, 'expense_categories', input.id);
      await runTransaction(db, async (tx) => {
        tx.update(ref, {
          name: cleanStr(input.name, 80),
          unit: input.unit,
          isActive: input.isActive,
          updatedAt: serverTimestamp(),
        });
      });
    } else {
      const ref = doc(collection(db, 'expense_categories'));
      const batch = writeBatch(db);
      batch.set(ref, {
        storeId: STORE_ID,
        name: cleanStr(input.name, 80),
        unit: input.unit,
        isActive: true,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'expense_categories');
  }
}

export async function deleteExpenseCategory(categoryId: string): Promise<void> {
  const ref = doc(db, 'expense_categories', categoryId);
  try {
    const batch = writeBatch(db);
    batch.delete(ref);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `expense_categories/${categoryId}`);
  }
}

// --- Transactions (Create + Atomic Stock Deduction) ---
export async function createTransaction(input: {
  transactionDate: string;
  items: TransactionLineItem[];
  paymentMethod: PaymentMethod;
  initialDp?: number;
  cashReceived?: number;
  customerName: string;
  notes: string;
  cashierName: string;
}): Promise<Transaction> {
  const uid = requireUid();
  if (input.items.length === 0) {
    throw new Error('Keranjang belanja masih kosong.');
  }
  if (input.items.length > 50) {
    throw new Error('Maksimal 50 item per struk.');
  }

  let pemancinganRevenue = 0;
  let pemancinganHpp = 0;
  let kantinRevenue = 0;
  let kantinHpp = 0;

  const normalizedItems: TransactionLineItem[] = input.items.map((item) => {
    const qty = Number(item.qty) || 0;
    const subtotal = Math.round(qty * item.sellPrice);
    const subtotalHpp = Math.round(qty * item.costPrice);
    if (item.unit === 'Pemancingan') {
      pemancinganRevenue += subtotal;
      pemancinganHpp += subtotalHpp;
    } else {
      kantinRevenue += subtotal;
      kantinHpp += subtotalHpp;
    }
    return {
      ...item,
      qty,
      subtotal,
      subtotalHpp,
    };
  });

  const totalAmount = pemancinganRevenue + kantinRevenue;
  const totalHpp = pemancinganHpp + kantinHpp;

  let paidAmount = totalAmount;
  let cashReceived = totalAmount;
  let changeAmount = 0;
  let remainingDebt = 0;
  let paymentStatus: PaymentStatus = 'Lunas';

  if (input.paymentMethod === 'Kredit') {
    const dp = Math.min(totalAmount, Math.max(0, Math.round(input.initialDp || 0)));
    paidAmount = dp;
    cashReceived = dp;
    changeAmount = 0;
    remainingDebt = totalAmount - dp;
    paymentStatus = remainingDebt === 0 ? 'Lunas' : dp > 0 ? 'Sebagian' : 'Belum Lunas';
  } else if (input.paymentMethod === 'Tunai') {
    const rawCash =
      input.cashReceived !== undefined ? Math.round(input.cashReceived) : totalAmount;
    if (rawCash < totalAmount) {
      throw new Error('Uang dibayar kurang dari total tagihan. Pilih Kredit jika ingin kasbon.');
    }
    cashReceived = rawCash;
    changeAmount = Math.max(0, cashReceived - totalAmount);
  }

  const receiptNumber = generateReceiptNumber();
  const customerName =
    input.paymentMethod === 'Kredit'
      ? cleanStr(input.customerName, 100) || 'Pelanggan Kasbon'
      : cleanStr(input.customerName, 100) || 'Umum';
  const cashierName = cleanStr(input.cashierName, 80) || 'Kasir';
  const notes = cleanStr(input.notes, 300);

  const txRef = doc(collection(db, 'transactions'));

  // Aggregate physical item quantities by itemId in case same item appears once or multiple times
  const physicalQtyByItem = new Map<string, { qty: number; item: TransactionLineItem }>();
  for (const line of normalizedItems) {
    if (line.itemType === 'Barang Fisik') {
      const prev = physicalQtyByItem.get(line.itemId);
      if (prev) {
        prev.qty += line.qty;
      } else {
        physicalQtyByItem.set(line.itemId, { qty: line.qty, item: line });
      }
    }
  }

  try {
    await runTransaction(db, async (tx) => {
      // Read all physical items first (Firestore transaction requirement: reads before writes)
      const itemSnapshots = new Map<string, MasterItem>();
      for (const itemId of physicalQtyByItem.keys()) {
        const itemSnap = await tx.get(doc(db, 'master_items', itemId));
        if (itemSnap.exists()) {
          itemSnapshots.set(itemId, itemSnap.data() as MasterItem);
        }
      }

      // Write transaction
      tx.set(txRef, {
        storeId: STORE_ID,
        receiptNumber,
        transactionDate: input.transactionDate,
        items: normalizedItems,
        pemancinganRevenue,
        pemancinganHpp,
        kantinRevenue,
        kantinHpp,
        totalAmount,
        totalHpp,
        paymentMethod: input.paymentMethod,
        paymentStatus,
        paidAmount,
        cashReceived,
        changeAmount,
        remainingDebt,
        customerName,
        notes,
        cashierName,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Deduct stock & log stock movement
      for (const [itemId, entry] of physicalQtyByItem.entries()) {
        const currentData = itemSnapshots.get(itemId);
        if (currentData) {
          const newStockOut = Number(((currentData.stockOut || 0) + entry.qty).toFixed(3));
          const newStockCurrent = Number(
            ((currentData.stockInitial || 0) + (currentData.stockIn || 0) - newStockOut).toFixed(3)
          );
          tx.update(doc(db, 'master_items', itemId), {
            stockOut: newStockOut,
            stockCurrent: newStockCurrent,
            updatedAt: serverTimestamp(),
          });

          const movRef = doc(collection(db, 'stock_movements'));
          tx.set(movRef, {
            storeId: STORE_ID,
            itemId,
            itemName: cleanStr(entry.item.itemName, 100),
            unit: entry.item.unit,
            movementDate: input.transactionDate,
            type: 'Penjualan',
            qtyChange: -entry.qty,
            referenceId: receiptNumber,
            notes: `Penjualan nota ${receiptNumber}`,
            recordedByName: cashierName,
            createdByUid: uid,
            createdAt: serverTimestamp(),
          });
        }
      }
    });

    return {
      id: txRef.id,
      storeId: STORE_ID,
      receiptNumber,
      transactionDate: input.transactionDate,
      items: normalizedItems,
      pemancinganRevenue,
      pemancinganHpp,
      kantinRevenue,
      kantinHpp,
      totalAmount,
      totalHpp,
      paymentMethod: input.paymentMethod,
      paymentStatus,
      paidAmount,
      cashReceived,
      changeAmount,
      remainingDebt,
      customerName,
      notes,
      cashierName,
      createdByUid: uid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'transactions');
  }
}

// --- Delete Transaction with Automatic Roll-back ---
export async function deleteTransactionWithRollback(
  transaction: Transaction,
  operatorName: string
): Promise<void> {
  const uid = requireUid();
  const txRef = doc(db, 'transactions', transaction.id);

  // Gather physical items to roll back
  const physicalQtyByItem = new Map<string, { qty: number; item: TransactionLineItem }>();
  for (const line of transaction.items) {
    if (line.itemType === 'Barang Fisik') {
      const prev = physicalQtyByItem.get(line.itemId);
      if (prev) prev.qty += line.qty;
      else physicalQtyByItem.set(line.itemId, { qty: line.qty, item: line });
    }
  }

  try {
    // Query linked debt_payments before transaction
    const paymentsSnap = await getDocs(
      query(
        collection(db, 'debt_payments'),
        where('storeId', '==', STORE_ID)
      )
    );
    const linkedPaymentDocs = paymentsSnap.docs.filter(
      (d) => d.data()?.transactionId === transaction.id
    );

    await runTransaction(db, async (tx) => {
      // Read master_items first
      const itemSnapshots = new Map<string, MasterItem>();
      for (const itemId of physicalQtyByItem.keys()) {
        const snap = await tx.get(doc(db, 'master_items', itemId));
        if (snap.exists()) {
          itemSnapshots.set(itemId, snap.data() as MasterItem);
        }
      }

      // Restore physical stock & record Roll-back Nota movement
      for (const [itemId, entry] of physicalQtyByItem.entries()) {
        const currentData = itemSnapshots.get(itemId);
        if (currentData) {
          const newStockOut = Math.max(
            0,
            Number(((currentData.stockOut || 0) - entry.qty).toFixed(3))
          );
          const newStockCurrent = Number(
            ((currentData.stockInitial || 0) + (currentData.stockIn || 0) - newStockOut).toFixed(3)
          );
          tx.update(doc(db, 'master_items', itemId), {
            stockOut: newStockOut,
            stockCurrent: newStockCurrent,
            updatedAt: serverTimestamp(),
          });

          const movRef = doc(collection(db, 'stock_movements'));
          tx.set(movRef, {
            storeId: STORE_ID,
            itemId,
            itemName: cleanStr(entry.item.itemName, 100),
            unit: entry.item.unit,
            movementDate: getTodayISO(),
            type: 'Roll-back Nota',
            qtyChange: entry.qty,
            referenceId: transaction.receiptNumber,
            notes: `Roll-back penghapusan nota ${transaction.receiptNumber}`,
            recordedByName: cleanStr(operatorName, 80) || 'Admin',
            createdByUid: uid,
            createdAt: serverTimestamp(),
          });
        }
      }

      // Delete linked debt payments
      for (const pDoc of linkedPaymentDocs) {
        tx.delete(pDoc.ref);
      }

      // Delete the transaction itself
      tx.delete(txRef);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `transactions/${transaction.id}`);
  }
}

// --- Debt Settlement / Installment (Cicilan & Pelunasan) ---
export async function recordDebtPayment(input: {
  transaction: Transaction;
  amount: number;
  paymentMethod: SettlementMethod;
  paymentDate: string;
  notes: string;
  recordedByName: string;
}): Promise<void> {
  const uid = requireUid();
  const payAmt = Math.round(input.amount);
  if (!(payAmt > 0)) throw new Error('Nominal pembayaran harus lebih dari Rp 0.');

  const txRef = doc(db, 'transactions', input.transaction.id);
  const payRef = doc(collection(db, 'debt_payments'));

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(txRef);
      if (!snap.exists()) throw new Error('Nota transaksi tidak ditemukan.');
      const current = snap.data() as Transaction;
      if (current.remainingDebt <= 0) {
        throw new Error('Piutang pada nota ini sudah lunas.');
      }
      const applied = Math.min(payAmt, current.remainingDebt);
      const newPaid = current.paidAmount + applied;
      const newRemaining = current.totalAmount - newPaid;
      const newStatus: PaymentStatus = newRemaining === 0 ? 'Lunas' : 'Sebagian';

      tx.update(txRef, {
        paidAmount: newPaid,
        remainingDebt: newRemaining,
        paymentStatus: newStatus,
        updatedAt: serverTimestamp(),
      });

      tx.set(payRef, {
        storeId: STORE_ID,
        transactionId: input.transaction.id,
        receiptNumber: current.receiptNumber,
        customerName: current.customerName,
        paymentDate: input.paymentDate || getTodayISO(),
        amount: applied,
        paymentMethod: input.paymentMethod,
        notes: cleanStr(input.notes, 200),
        recordedByName: cleanStr(input.recordedByName, 80) || 'Kasir',
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `debt_payments/${input.transaction.id}`);
  }
}

// --- Expenses CRUD ---
export async function saveExpense(input: {
  id?: string;
  expenseDate: string;
  unit: ExpenseUnit;
  category: string;
  amount: number;
  description: string;
  paymentMethod: ExpensePaymentMethod;
  recordedByName: string;
}): Promise<void> {
  const uid = requireUid();
  const amount = Math.round(input.amount);
  if (!(amount > 0)) throw new Error('Nominal pengeluaran harus lebih dari Rp 0.');

  try {
    if (input.id) {
      const ref = doc(db, 'expenses', input.id);
      await runTransaction(db, async (tx) => {
        tx.update(ref, {
          expenseDate: input.expenseDate,
          unit: input.unit,
          category: cleanStr(input.category, 80),
          amount,
          description: cleanStr(input.description, 300),
          paymentMethod: input.paymentMethod,
          recordedByName: cleanStr(input.recordedByName, 80) || 'Kasir',
          updatedAt: serverTimestamp(),
        });
      });
    } else {
      const ref = doc(collection(db, 'expenses'));
      const batch = writeBatch(db);
      batch.set(ref, {
        storeId: STORE_ID,
        expenseDate: input.expenseDate,
        unit: input.unit,
        category: cleanStr(input.category, 80),
        amount,
        description: cleanStr(input.description, 300),
        paymentMethod: input.paymentMethod,
        recordedByName: cleanStr(input.recordedByName, 80) || 'Kasir',
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'expenses');
  }
}

export async function deleteExpense(expenseId: string): Promise<void> {
  const ref = doc(db, 'expenses', expenseId);
  try {
    const batch = writeBatch(db);
    batch.delete(ref);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `expenses/${expenseId}`);
  }
}
