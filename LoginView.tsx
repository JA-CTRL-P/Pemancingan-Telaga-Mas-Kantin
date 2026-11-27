import React, { useState } from 'react';
import { signInWithEmailAndPassword, signOut, User } from 'firebase/auth';
import {
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  ShieldAlert,
  Store,
  UserPlus,
} from 'lucide-react';
import {
  auth,
  FIREBASE_PROJECT_ID,
  sanitizeUsername,
  usernameToLoginEmail,
} from '../firebase';
import {
  claimPrimaryOwnerAccount,
  verifyEmployeeCredentials,
} from '../services/firestoreService';
import { Employee } from '../types';

interface LoginViewProps {
  user: User | null;
  terminalLocked: boolean;
  accessDenied: boolean;
  authError: string | null;
  onUnlockTerminal: (employee: Employee) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  user,
  terminalLocked,
  accessDenied,
  authError,
  onUnlockTerminal,
}) => {
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [needsProviderEnable, setNeedsProviderEnable] = useState(false);

  const cachedPhoto =
    typeof window !== 'undefined' ? localStorage.getItem('telaga_mas_profile_photo') || '' : '';
  const cachedStoreName =
    typeof window !== 'undefined'
      ? localStorage.getItem('telaga_mas_store_name') || 'Telaga Mas & Kantin'
      : 'Telaga Mas & Kantin';

  const firebaseProvidersUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = sanitizeUsername(username);
    if (cleanUser.length < 3) {
      setLocalError('Username minimal 3 karakter (huruf kecil, angka, titik, atau strip).');
      return;
    }
    if (!password || (mode === 'setup' && password.trim().length < 6)) {
      setLocalError(
        mode === 'setup'
          ? 'Password akun baru minimal 6 karakter.'
          : 'Password wajib diisi.'
      );
      return;
    }

    setLoading(true);
    setLocalError(null);
    setNeedsProviderEnable(false);

    try {
      if (mode === 'setup' && !terminalLocked) {
        await claimPrimaryOwnerAccount({
          username: cleanUser,
          password: password.trim(),
          name: ownerName.trim() || 'Pemilik Telaga Mas',
        });
        return;
      }

      if (terminalLocked && user) {
        const emp = await verifyEmployeeCredentials(cleanUser, password);
        if (!emp) {
          setLocalError('Username atau password salah, atau akun sedang non-aktif.');
          return;
        }
        onUnlockTerminal(emp);
        return;
      }

      const loginEmail = usernameToLoginEmail(cleanUser);
      await signInWithEmailAndPassword(auth, loginEmail, password.trim());
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
        setNeedsProviderEnable(true);
        setLocalError(
          'Fitur login Username & Password (Email/Password) belum diaktifkan di Firebase Console Anda. Aktifkan 1x dalam 10 detik melalui tombol di bawah ini.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setLocalError(
          'Username ini sudah terdaftar. Silakan pindah ke tab Masuk dan login dengan Username & Password tersebut.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        setLocalError(
          'Username atau password salah. Jika belum pernah membuat akun sama sekali, buka tab "Buat Akun Pemilik" di atas.'
        );
      } else {
        setLocalError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-teal-50/60 to-sky-50/70 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white border border-teal-200/80 rounded-2xl overflow-hidden shadow-sm">
        {/* Compact Brand Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-teal-800 via-teal-700 to-cyan-800 text-white flex items-center gap-3.5">
          {cachedPhoto ? (
            <img
              src={cachedPhoto}
              alt={cachedStoreName}
              className="w-11 h-11 rounded-xl object-cover border-2 border-amber-300/80 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5 text-amber-300" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-base font-bold tracking-tight text-white truncate">
              {cachedStoreName}
            </p>
            <p className="text-xs text-teal-100">
              Masuk dengan Username & Password
            </p>
          </div>
        </div>

        {/* Sign-In Area */}
        <div className="p-6 sm:p-8 flex flex-col justify-center space-y-5">
          {accessDenied && user && !terminalLocked ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 text-amber-700">
                <ShieldAlert className="w-6 h-6 shrink-0" />
                <h2 className="text-xl font-bold text-slate-900">
                  Akun Non-Aktif atau Belum Terdaftar
                </h2>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Akun ini belum aktif di daftar karyawan toko atau sedang dinonaktifkan oleh Pemilik. Silakan hubungi Pemilik atau Admin untuk mengaktifkan akun Anda.
              </p>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Kembali ke Halaman Login
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {!terminalLocked ? (
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setLocalError(null);
                      setNeedsProviderEnable(false);
                    }}
                    className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'login'
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Masuk (Username & Password)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('setup');
                      setLocalError(null);
                      setNeedsProviderEnable(false);
                    }}
                    className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'setup'
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Buat Akun Pemilik (Pertama Kali)
                  </button>
                </div>
              ) : (
                <div className="px-3.5 py-2.5 bg-teal-50 border border-teal-200 rounded-lg flex items-center gap-2 text-xs text-teal-900">
                  <Lock className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>
                    Layar kasir terkunci untuk pergantian shift. Masukkan Username & Password Anda.
                  </span>
                </div>
              )}

              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {terminalLocked
                    ? 'Ganti Karyawan / Buka Kasir'
                    : mode === 'setup'
                    ? 'Buat Akun Pemilik Pertama'
                    : 'Login Sistem Kasir'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {terminalLocked
                    ? 'Masukkan Username dan Password karyawan yang bertugas.'
                    : mode === 'setup'
                    ? 'Khusus pembukaan pertama kali: tentukan Username & Password Pemilik (Admin Utama).'
                    : 'Masukkan Username dan Password Anda untuk masuk ke aplikasi.'}
                </p>
              </div>

              {(localError || authError) && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 space-y-2.5 leading-relaxed">
                  <p className="font-medium">{localError || authError}</p>
                  {needsProviderEnable && (
                    <div className="bg-white border border-rose-200 rounded-lg p-3 space-y-2 text-slate-700">
                      <p className="font-semibold text-slate-900">
                        Cara Mengaktifkan Login Username & Password (1x saja):
                      </p>
                      <ol className="list-decimal list-inside space-y-1">
                        <li>Klik tombol di bawah untuk membuka Firebase Authentication.</li>
                        <li>Pilih <strong>Email/Password</strong> (Email/Kata Sandi).</li>
                        <li>Aktifkan tombol <strong>Enable</strong> lalu klik <strong>Save</strong>.</li>
                        <li>Kembali ke sini, buka tab <strong>Buat Akun Pemilik</strong> untuk membuat username & password pertama.</li>
                      </ol>
                      <a
                        href={firebaseProvidersUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white font-semibold rounded-lg"
                      >
                        Buka Pengaturan Email/Password Firebase
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'setup' && !terminalLocked && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Nama Pemilik / Pengelola
                    </label>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Contoh: Pemilik Telaga Mas"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                    placeholder={mode === 'setup' ? 'Contoh: admin atau pemilik' : 'Masukkan username Anda'}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'setup' ? 'Minimal 6 karakter' : 'Masukkan password'}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Lihat atau sembunyikan password"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 disabled:opacity-60 text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
                >
                  {mode === 'setup' && !terminalLocked ? (
                    <>
                      <UserPlus className="w-4 h-4" />
                      {loading ? 'Membuat Akun Pemilik...' : 'Buat Akun Pemilik & Masuk'}
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      {loading ? 'Memeriksa Akun...' : 'Masuk ke Aplikasi'}
                    </>
                  )}
                </button>
              </form>

              {terminalLocked && (
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-xs rounded-xl cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar Sesi Sepenuhnya
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
