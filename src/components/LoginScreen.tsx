import { LogIn, ShieldAlert, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  INSTITUTION_NAME,
  PROGRAM_NAME,
} from '../types/prodi';

export function LoginScreen() {
  const { firebaseUser, userAccount, signInWithGoogle, signOut, authError, isActiveStaff } =
    useAuth();

  const isPendingOrBlocked = Boolean(firebaseUser && !isActiveStaff);

  return (
    <div className="min-h-screen bg-[#b790e5] flex items-center justify-center p-4 lg:p-8">
      <div className="max-w-5xl w-full bg-white border border-[#EAE6F0] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm">
        {/* Left: Soft Botanical Academic Welcome Panel */}
        <div className="lg:col-span-6 bg-[#524187] text-white p-8 lg:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <div className="inline-flex items-center mb-8">
              <img
                src="/assets/aistudio/logo_polkesbang_transparent.png"
                alt={`Logo Resmi ${INSTITUTION_NAME}`}
                className="h-16 sm:h-20 w-auto object-contain bg-transparent"
                referrerPolicy="no-referrer"
              />
            </div>
            <p className="text-xs font-medium tracking-wide text-[#DEC5FB] mb-2">
              {INSTITUTION_NAME}
            </p>
            <h1 className="text-2xl lg:text-3xl font-bold leading-tight text-balance mb-3">
              PRODI MANAGEMENT SYSTEM
            </h1>
            <p className="text-sm text-[#DEC5FB] font-medium mb-4">
              Integrated Study Program Management System
            </p>
            <p className="text-sm text-white/85 leading-relaxed max-w-md">
              Sistem informasi manajemen terintegrasi{' '}
              <strong className="font-semibold text-white">
                Program Studi {PROGRAM_NAME}
              </strong>{' '}
              untuk pengelolaan program kerja, kinerja, akademik, kerja sama, akreditasi,
              penjaminan mutu PPEPP, SDM, anggaran, arsip, dan pelaporan.
            </p>
          </div>

          <div className="relative z-10 mt-8 pt-6 border-t border-white/15 flex items-center gap-4">
            <div className="text-xs text-white/80 leading-relaxed">
              <p>Diploma Tiga (D3) Pengawasan Epidemiologi · Palembang</p>
            </div>
          </div>
        </div>

        {/* Right: Authentication Panel */}
        <div className="lg:col-span-6 p-8 lg:p-12 flex flex-col justify-center">
          {!isPendingOrBlocked ? (
            <div className="max-w-sm mx-auto w-full">
              <h2 className="text-xl font-bold text-[#302B3A]">Masuk ke Sistem Prodi</h2>
              <p className="text-sm text-[#77727F] mt-2 leading-relaxed">
                Gunakan akun Google resmi yang terdaftar atau ajukan akses staf Program Studi{' '}
                {PROGRAM_NAME}.
              </p>

              {authError && (
                <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={signInWithGoogle}
                className="mt-6 w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[#524187] text-white text-sm font-semibold hover:bg-[#433471] transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Masuk dengan Akun Google
              </button>

              <div className="mt-6 pt-5 border-t border-[#EAE6F0] text-xs text-[#77727F] space-y-1.5">
                <p>Hak akses dikelola berbasis peran (RBAC):</p>
                <p className="text-[#302B3A]">
                  Super Admin · Admin Program Studi · Kaprodi · Sekretaris Prodi · Penanggung Jawab
                  Modul · Dosen/Tim · Reviewer/Pimpinan
                </p>
              </div>
            </div>
          ) : (
            <div className="max-w-sm mx-auto w-full space-y-4">
              <div className="w-11 h-11 rounded-xl bg-[#DEC5FB]/50 text-[#524187] flex items-center justify-center">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-bold text-[#302B3A]">Menunggu Persetujuan Akses</h2>
              <p className="text-sm text-[#77727F] leading-relaxed">
                Akun <strong>{firebaseUser?.email}</strong> telah tercatat dengan status{' '}
                <strong>{userAccount?.status || 'pending'}</strong>. Hubungi Super Admin atau
                Admin Program Studi untuk mengaktifkan akun dan menetapkan peran Anda.
              </p>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium text-[#302B3A] hover:bg-[#F8F7FB] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Keluar dan Ganti Akun
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
