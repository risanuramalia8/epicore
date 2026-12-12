/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { ProfilProdiPage } from './pages/ProfilProdiPage';
import { ProgramKerjaPage } from './pages/ProgramKerjaPage';
import { KinerjaPage } from './pages/KinerjaPage';
import { AgendaPage } from './pages/AgendaPage';
import { AkademikPage } from './pages/AkademikPage';
import { KerjaSamaPage } from './pages/KerjaSamaPage';
import { AkreditasiPage } from './pages/AkreditasiPage';
import { PenjaminanMutuPage } from './pages/PenjaminanMutuPage';
import { DosenSdmPage } from './pages/DosenSdmPage';
import { MahasiswaPage } from './pages/MahasiswaPage';
import { AnggaranPage } from './pages/AnggaranPage';
import { DokumenPage } from './pages/DokumenPage';
import { LaporanPage } from './pages/LaporanPage';
import { PengaturanPage } from './pages/PengaturanPage';

function AppRoutes() {
  const { authReady, isActiveStaff } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F7FB] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 rounded-full border-2 border-[#524187] border-t-transparent animate-spin mx-auto" />
          <p className="text-xs text-[#77727F]">Memuat sistem program studi...</p>
        </div>
      </div>
    );
  }

  if (!isActiveStaff) {
    return <LoginScreen />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/profil" element={<ProfilProdiPage />} />
        <Route path="/program-kerja" element={<ProgramKerjaPage />} />
        <Route path="/kinerja" element={<KinerjaPage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/akademik" element={<AkademikPage />} />
        <Route path="/kerja-sama" element={<KerjaSamaPage />} />
        <Route path="/akreditasi" element={<AkreditasiPage />} />
        <Route path="/penjaminan-mutu" element={<PenjaminanMutuPage />} />
        <Route path="/dosen-sdm" element={<DosenSdmPage />} />
        <Route path="/mahasiswa" element={<MahasiswaPage />} />
        <Route path="/anggaran" element={<AnggaranPage />} />
        <Route path="/dokumen" element={<DokumenPage />} />
        <Route path="/laporan" element={<LaporanPage />} />
        <Route path="/pengaturan" element={<PengaturanPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
