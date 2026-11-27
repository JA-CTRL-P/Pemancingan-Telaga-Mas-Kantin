# Security Specification — Pemancingan Telaga Mas & Kantin

## 1. Data Invariants
1. **Identity & Email Verification**: Seluruh operasi baca/tulis pada koleksi operasional wajib dilakukan oleh pengguna terautentikasi dengan `request.auth.token.email_verified == true`.
2. **Role-Based Access Control (RBAC)**:
   - **Owner (Bootstrapped Admin)**: `pemancingantelagamas1@gmail.com` memiliki akses penuh, termasuk mengelola daftar karyawan di `/employees`.
   - **Staff / Karyawan Terdaftar**: Pengguna dengan dokumen aktif (`isActive == true`) di `/employees/{sanitizedEmail}` dapat mengoperasikan kasir, master produk, pengeluaran, stok, dan pelunasan piutang. Karyawan tidak dapat mengangkat dirinya menjadi `admin` atau memodifikasi koleksi `/employees` kecuali yang berstatus `admin` aktif (hanya Owner/Admin yang dapat menulis ke `/employees`).
3. **Strict Schema & Keys (Anti-Shadow Fields)**: Setiap dokumen pada `create` dan `update` wajib lolos `keys().hasAll(...)` dan `keys().hasOnly(...)`, tipe data, batas ukuran string (`maxLength`), dan regex ID/tanggal.
4. **Path Variable Hardening**: Setiap ID dokumen (`settingId`, `employeeId`, `itemId`, `categoryId`, `transactionId`, `paymentId`, `expenseId`, `movementId`) harus lolos `isValidId(id)`.
5. **Immutable Audit Fields & Temporal Integrity**: `createdAt == request.time` saat `create`, `createdAt` dan `createdByUid` bersifat kekal (`immutable`) saat `update`, dan `updatedAt == request.time` saat `update`.
6. **PII Isolation**: Koleksi `/employees` (berisi email karyawan) hanya bisa diakses `list` oleh Owner/Admin dan `get` oleh Owner/Admin atau karyawan bersangkutan pada dokumennya sendiri. Pengguna di luar toko (non-staff) ditolak total pada seluruh koleksi.
7. **Accounting & Stock Invariants**:
   - `totalAmount == pemancinganRevenue + kantinRevenue`
   - `paidAmount + remainingDebt == totalAmount`
   - Pembayaran non-kredit wajib `remainingDebt == 0` dan `paymentStatus == 'Lunas'`.
   - Pelunasan piutang pada `debt_payments` wajib mereferensikan `transactionId` yang ada (`exists(...)`).

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Anon client tries `getDocs(collection(db, 'transactions'))` -> DENIED.
2. **Unverified Email Spoof**: Signed-in user with `email: 'pemancingantelagamas1@gmail.com'` and `email_verified: false` -> DENIED.
3. **Unauthorized Outsider Staff Escalation**: Random verified Gmail user tries `setDoc(doc(db, 'employees', 'hacker_gmail_com'), { role: 'admin', isActive: true, ... })` -> DENIED.
4. **Ghost / Shadow Field Injection**: Active staff tries `addDoc(collection(db, 'transactions'), { ..., isAdminOverride: true })` -> DENIED by `hasOnly(...)`.
5. **ID Poisoning**: Attacker passes a 250-char or slash-injected doc ID to `setDoc(doc(db, 'master_items', 'a'.repeat(250)), ...)` -> DENIED by `isValidId()`.
6. **1MB Resource Poisoning String**: Staff tries to write a 50KB description into `expenses.description` -> DENIED by `size() <= 300`.
7. **Client Timestamp Forgery**: Client sends `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()` -> DENIED by `createdAt == request.time`.
8. **Immutable Creator Tampering**: Update on `transactions` attempts to alter `createdByUid` or `createdAt` -> DENIED by immutability check.
9. **Orphaned Debt Payment**: Staff tries to create `debt_payments` referencing a non-existent `transactionId: 'fake_tx_999'` -> DENIED by `exists(...)`.
10. **Self-Role Escalation**: Active `kasir` tries to update their own `/employees/{id}` doc to `role: 'admin'` -> DENIED.
11. **Revenue/Debt Accounting Mismatch**: Client submits `transactions` where `paidAmount + remainingDebt != totalAmount` or `totalAmount < 0` -> DENIED.
12. **Blanket Query Scraping by Non-Staff**: Non-staff authenticated user executes `list` on `/employees`, `/transactions`, or `/expenses` -> DENIED.
