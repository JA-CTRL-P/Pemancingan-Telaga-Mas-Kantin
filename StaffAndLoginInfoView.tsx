import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { sanitizeUsername } from '../firebase';
import {
  removeEmployee,
  updateStoreProfile,
  upsertEmployee,
} from '../services/firestoreService';
import { Employee, EmployeeRole } from '../types';
import { resizeProfileImageFromFile } from '../utils/imageResize';

interface StaffAndLoginInfoViewProps {
  employees: Employee[];
  storeName: string;
  profilePhoto: string;
  canManageEmployees: boolean;
  currentUserLabel: string;
  currentUserRoleLabel: string;
  onLockTerminal?: () => void;
}

interface CredentialCard {
  name: string;
  username: string;
  password: string;
  role: EmployeeRole;
  authProviderStatus: 'synced' | 'provider_disabled' | 'password_mismatch' | 'skipped';
}

function generateRandomPassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let res = '';
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  for (let i = 0; i < 6; i++) {
    res += chars[arr[i] % chars.length];
  }
  return res;
}

export const StaffAndLoginInfoView: React.FC<StaffAndLoginInfoViewProps> = ({
  employees,
  storeName,
  profilePhoto,
  canManageEmployees,
  currentUserLabel,
  currentUserRoleLabel,
  onLockTerminal,
}) => {
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [empName, setEmpName] = useState('');
  const [empUsername, setEmpUsername] = useState('');
  const [empPassword, setEmpPassword] = useState('');
  const [showEmpPw, setShowEmpPw] = useState(true);
  const [empRole, setEmpRole] = useState<EmployeeRole>('kasir');
  const [savingEmp, setSavingEmp] = useState(false);
  const [empError, setEmpError] = useState<string | null>(null);

  const [issuedCard, setIssuedCard] = useState<CredentialCard | null>(null);
  const [copiedCard, setCopiedCard] = useState(false);

  const [confirmDeleteEmp, setConfirmDeleteEmp] = useState<Employee | null>(null);

  const [draftStoreName, setDraftStoreName] = useState(storeName);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftStoreName(storeName);
  }, [storeName]);

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleSelectDevicePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setSavingProfile(true);
    setProfileErr(null);
    setProfileMsg(null);
    try {
      const compressed = await resizeProfileImageFromFile(file);
      await updateStoreProfile({
        storeName: draftStoreName.trim() || storeName,
        profilePhoto: compressed,
      });
      setProfileMsg('Foto profil berhasil dipilih dari perangkat dan disimpan.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal menyimpan foto profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResetPhoto = async () => {
    setSavingProfile(true);
    setProfileErr(null);
    setProfileMsg(null);
    try {
      await updateStoreProfile({
        storeName: draftStoreName.trim() || storeName,
        profilePhoto: '',
      });
      setProfileMsg('Foto profil dikembalikan ke ikon bawaan.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal mereset foto profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveStoreName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftStoreName.trim()) return;
    setSavingProfile(true);
    setProfileErr(null);
    setProfileMsg(null);
    try {
      await updateStoreProfile({
        storeName: draftStoreName.trim(),
        profilePhoto,
      });
      setProfileMsg('Nama profil usaha berhasil disimpan.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal menyimpan nama usaha.');
    } finally {
      setSavingProfile(false);
    }
  };

  const openCreateModal = () => {
    setEditingEmp(null);
    setEmpName('');
    setEmpUsername('');
    setEmpPassword(generateRandomPassword());
    setShowEmpPw(true);
    setEmpRole('kasir');
    setEmpError(null);
    setShowEmpModal(true);
  };

  const openEditModal = (emp: Employee, focusResetPassword = false) => {
    setEditingEmp(emp);
    setEmpName(emp.name);
    setEmpUsername(emp.username);
    setEmpPassword(focusResetPassword ? generateRandomPassword() : '');
    setShowEmpPw(true);
    setEmpRole(emp.role);
    setEmpError(null);
    setShowEmpModal(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = sanitizeUsername(empUsername);
    if (cleanUser.length < 3) {
      setEmpError('Username minimal 3 karakter (huruf kecil, angka, titik, atau strip).');
      return;
    }
    if (!empName.trim()) {
      setEmpError('Nama lengkap karyawan wajib diisi.');
      return;
    }
    if (!editingEmp && empPassword.trim().length < 6) {
      setEmpError('Password karyawan baru minimal 6 karakter.');
      return;
    }
    if (editingEmp && empPassword.trim().length > 0 && empPassword.trim().length < 6) {
      setEmpError('Password baru minimal 6 karakter.');
      return;
    }

    setSavingEmp(true);
    setEmpError(null);
    try {
      const result = await upsertEmployee({
        username: cleanUser,
        password: empPassword.trim() || undefined,
        email: '',
        name: empName.trim(),
        role: empRole,
        isActive: editingEmp ? editingEmp.isActive : true,
        existingEmployee: editingEmp || undefined,
      });

      setShowEmpModal(false);

      if (empPassword.trim()) {
        setIssuedCard({
          name: empName.trim(),
          username: result.username,
          password: empPassword.trim(),
          role: empRole,
          authProviderStatus: result.authProviderStatus,
        });
      }
    } catch (err) {
      setEmpError(err instanceof Error ? err.message : 'Gagal menyimpan akun karyawan.');
    } finally {
      setSavingEmp(false);
    }
  };

  const handleToggleActive = async (emp: Employee) => {
    try {
      await upsertEmployee({
        username: emp.username,
        email: emp.email,
        name: emp.name,
        role: emp.role,
        isActive: !emp.isActive,
        existingEmployee: emp,
      });
    } catch (err) {
      setEmpError(err instanceof Error ? err.message : 'Gagal mengubah status karyawan.');
    }
  };

  const buildShareText = (card: CredentialCard) =>
    `INFO LOGIN KASIR — PEMANCINGAN TELAGA MAS & KANTIN
Link Aplikasi: ${appUrl}
Nama: ${card.name} (${card.role === 'admin' ? 'Admin' : 'Kasir'})
Username: ${card.username}
Password: ${card.password}

Buka link di atas, lalu masuk menggunakan Username & Password tersebut.`;

  const activeCount = employees.filter((e) => e.isActive).length;

  return (
    <div className="space-y-6">
      {/* Lagoon Header Banner */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-teal-700/40">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Karyawan & Info Login Aplikasi
          </h1>
          <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
            Kelola profil aplikasi, akun Username & Password karyawan untuk akses kasir dan operasional.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onLockTerminal && (
            <button
              type="button"
              onClick={onLockTerminal}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 border border-white/25 hover:bg-white/25 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-4 h-4 text-amber-300" />
              Kunci Layar / Ganti User
            </button>
          )}
          {canManageEmployees && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              Tambah Akun Karyawan
            </button>
          )}
        </div>
      </div>

      {/* Store Profile & Session Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Store Profile Photo Picker */}
        <div className="lg:col-span-7 bg-gradient-to-br from-white via-white to-teal-50/70 border border-teal-200/80 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative shrink-0">
              {profilePhoto ? (
                <img
                  src={profilePhoto}
                  alt={storeName}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-teal-200"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-teal-700 to-cyan-700 flex items-center justify-center text-amber-300">
                  <Store className="w-9 h-9" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-[200px] space-y-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Profil Aplikasi Telaga Mas
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih foto/logo dari galeri HP atau laptop Anda untuk tampil di menu samping, layar login, dan struk.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelectDevicePhoto}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {savingProfile ? 'Memproses...' : 'Pilih Foto dari Perangkat'}
                </button>
                {profilePhoto && (
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={handleResetPhoto}
                    className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Hapus Foto
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveStoreName} className="pt-3 border-t border-slate-100 flex flex-wrap items-end gap-2.5">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nama Profil Usaha
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={draftStoreName}
                onChange={(e) => setDraftStoreName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              Simpan Nama
            </button>
          </form>

          {profileMsg && (
            <p className="text-xs font-medium text-emerald-700">{profileMsg}</p>
          )}
          {profileErr && (
            <p className="text-xs font-medium text-rose-700">{profileErr}</p>
          )}
        </div>

        {/* Session Info Card */}
        <div className="lg:col-span-5 bg-gradient-to-br from-white via-white to-sky-50/70 border border-sky-200/80 rounded-xl p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                Informasi Sesi Anda
              </h2>
            </div>

            <div className="bg-sky-50/60 border border-sky-100 rounded-lg p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Akun Aktif</span>
                <span className="font-semibold text-slate-900">{currentUserLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Hak Akses</span>
                <span className="font-semibold text-teal-800">{currentUserRoleLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Status Sinkronisasi</span>
                <span className="font-semibold text-emerald-700">Terhubung ke Cloud</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Employee Accounts Table */}
      <div className="bg-white border border-teal-200/70 rounded-xl overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/60 border-b border-teal-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-teal-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Akun Karyawan (Username & Password)
              </h2>
              <p className="text-xs text-slate-500">
                {canManageEmployees
                  ? `${activeCount} akun aktif dari ${employees.length} akun terdaftar.`
                  : 'Pengelolaan akun karyawan hanya tersedia untuk Pemilik / Admin.'}
              </p>
            </div>
          </div>

          {canManageEmployees && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Karyawan
            </button>
          )}
        </div>

        {!canManageEmployees ? (
          <div className="p-8 text-center text-sm text-slate-600">
            Anda masuk sebagai <strong className="text-slate-900">{currentUserLabel}</strong>. Hubungi Pemilik atau Admin jika perlu membuat atau mereset akun kasir baru.
          </div>
        ) : employees.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              Belum ada akun karyawan tambahan yang dibuat.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Buat Akun Karyawan Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-teal-50/60 text-xs font-semibold text-teal-950 border-b border-teal-100">
                <tr>
                  <th className="px-5 py-3">Nama Karyawan</th>
                  <th className="px-5 py-3">Username Login</th>
                  <th className="px-5 py-3">Jabatan</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{emp.name}</td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-teal-800">
                      {emp.username}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-slate-700">
                      {emp.role === 'admin' ? 'Admin' : 'Kasir'}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold">
                      <span className={emp.isActive ? 'text-emerald-700' : 'text-slate-400'}>
                        {emp.isActive ? 'Aktif' : 'Non-Aktif'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(emp, true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold rounded-md cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Reset Password
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(emp, false)}
                          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                          title="Edit Data Karyawan"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(emp)}
                          className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
                        >
                          {emp.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEmp(emp)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Hapus Karyawan"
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

      {/* Add / Edit / Reset Password Modal */}
      {showEmpModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEmployee}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingEmp ? `Edit Akun: ${editingEmp.name}` : 'Tambah Akun Karyawan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowEmpModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Lengkap Karyawan
                </label>
                <input
                  type="text"
                  required
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Username Login
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingEmp)}
                    value={empUsername}
                    onChange={(e) => setEmpUsername(sanitizeUsername(e.target.value))}
                    placeholder="Contoh: kasir1"
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Jabatan / Peran
                  </label>
                  <select
                    value={empRole}
                    onChange={(e) => setEmpRole(e.target.value as EmployeeRole)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="kasir">Kasir</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600">
                    {editingEmp
                      ? 'Password Baru (Kosongkan jika tetap)'
                      : 'Password Login (Min. 6 karakter)'}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setEmpPassword(generateRandomPassword());
                      setShowEmpPw(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Acak Password
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showEmpPw ? 'text' : 'password'}
                    required={!editingEmp}
                    value={empPassword}
                    onChange={(e) => setEmpPassword(e.target.value)}
                    placeholder={editingEmp ? 'Isi hanya jika ingin ganti password' : 'Minimal 6 karakter'}
                    className="w-full pl-3 pr-10 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEmpPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showEmpPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {empError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {empError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowEmpModal(false)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEmp}
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {savingEmp ? 'Menyimpan...' : 'Simpan Akun'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Issued Login Info Card Modal */}
      {issuedCard && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Kartu Info Login Karyawan
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Salin detail login berikut untuk dibagikan kepada karyawan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssuedCard(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Nama</span>
                <span className="font-semibold text-slate-900">{issuedCard.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Jabatan</span>
                <span className="font-semibold text-teal-800">
                  {issuedCard.role === 'admin' ? 'Admin' : 'Kasir'}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200">
                <span className="text-slate-500">Username</span>
                <span className="font-mono font-bold text-slate-900">{issuedCard.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Password</span>
                <span className="font-mono font-bold text-slate-900">{issuedCard.password}</span>
              </div>
            </div>

            {issuedCard.authProviderStatus === 'provider_disabled' && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
                Pastikan provider <strong>Email/Password</strong> sudah diaktifkan di Firebase Console agar karyawan bisa login dari perangkat masing-masing.
              </div>
            )}

            {issuedCard.authProviderStatus === 'password_mismatch' && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
                Password baru langsung aktif untuk <strong>Ganti User / Kunci Layar</strong> di perangkat kasir ini. Untuk login dari perangkat terpisah, buat akun username baru jika karyawan lupa password lamanya.
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(buildShareText(issuedCard));
                  setCopiedCard(true);
                  setTimeout(() => setCopiedCard(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {copiedCard ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedCard ? 'Info Login Tersalin!' : 'Salin Info Login'}
              </button>
              <button
                type="button"
                onClick={() => setIssuedCard(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Employee */}
      {confirmDeleteEmp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Hapus Akun Karyawan?</h3>
            <p className="text-sm text-slate-600">
              Akun <strong className="text-slate-900">{confirmDeleteEmp.name}</strong> (username:{' '}
              <strong className="font-mono text-slate-900">{confirmDeleteEmp.username}</strong>) akan dihapus permanen.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteEmp(null)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await removeEmployee(confirmDeleteEmp.id);
                  setConfirmDeleteEmp(null);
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
