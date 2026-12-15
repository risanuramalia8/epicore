import type { LucideIcon } from 'lucide-react';
import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  FileBarChart2,
  FolderArchive,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';

export interface SubMenuItem {
  label: string;
  path: string;
}

export interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  subMenus?: SubMenuItem[];
}

export const SIDEBAR_MENU: NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
  },
  {
    key: 'profil',
    label: 'Profil Program Studi',
    path: '/profil',
    icon: Building2,
    subMenus: [
      { label: 'Identitas & Akreditasi', path: '/profil?tab=identitas' },
      { label: 'Visi, Misi & Strategi', path: '/profil?tab=visi' },
      { label: 'Pimpinan & Kontak', path: '/profil?tab=kontak' },
    ],
  },
  {
    key: 'program-kerja',
    label: 'Program Kerja',
    path: '/program-kerja',
    icon: ClipboardList,
    subMenus: [
      { label: 'Daftar Program Kerja', path: '/program-kerja?tab=daftar' },
      { label: 'Subkegiatan', path: '/program-kerja?tab=subkegiatan' },
    ],
  },
  {
    key: 'kinerja',
    label: 'Kinerja & Evaluasi',
    path: '/kinerja',
    icon: BarChart3,
    subMenus: [
      { label: 'Indikator Kinerja', path: '/kinerja?tab=indikator' },
      { label: 'Belum Tercapai & Dukung', path: '/kinerja?tab=monitoring' },
      { label: 'Riwayat Evaluasi', path: '/kinerja?tab=evaluasi' },
    ],
  },
  {
    key: 'agenda',
    label: 'Agenda & Kegiatan',
    path: '/agenda',
    icon: CalendarDays,
    subMenus: [
      { label: 'Kalender Interaktif', path: '/agenda?tab=kalender' },
      { label: 'Daftar Agenda', path: '/agenda?tab=daftar' },
    ],
  },
  {
    key: 'akademik',
    label: 'Akademik',
    path: '/akademik',
    icon: BookOpen,
    subMenus: [
      { label: 'Kurikulum & Matriks CPL', path: '/akademik?tab=kurikulum' },
      { label: 'RPS Mata Kuliah', path: '/akademik?tab=rps' },
      { label: 'Kalender Akademik', path: '/akademik?tab=kalender' },
      { label: 'PBL', path: '/akademik?tab=pbl' },
      { label: 'Monitoring Perkuliahan', path: '/akademik?tab=perkuliahan' },
      { label: 'Evaluasi & Laporan', path: '/akademik?tab=evaluasi' },
    ],
  },
  {
    key: 'kerja-sama',
    label: 'Kerja Sama',
    path: '/kerja-sama',
    icon: Handshake,
    subMenus: [
      { label: 'Database Mitra', path: '/kerja-sama?tab=mitra' },
      { label: 'MoU, MoA & IA', path: '/kerja-sama?tab=dokumen' },
      { label: 'Implementasi', path: '/kerja-sama?tab=implementasi' },
      { label: 'Laporan Pelaksanaan', path: '/kerja-sama?tab=laporan-pelaksanaan' },
      { label: 'Survei Kepuasan Mitra', path: '/kerja-sama?tab=survei' },
      { label: 'Evaluasi & Laporan', path: '/kerja-sama?tab=evaluasi' },
    ],
  },
  {
    key: 'akreditasi',
    label: 'Akreditasi',
    path: '/akreditasi',
    icon: Award,
    subMenus: [
      { label: 'Ringkasan 8 Kriteria', path: '/akreditasi?tab=ringkasan' },
      { label: 'Elemen & Bukti Dukung', path: '/akreditasi?tab=elemen' },
      { label: 'Pengaturan Kriteria', path: '/akreditasi?tab=kriteria' },
    ],
  },
  {
    key: 'penjaminan-mutu',
    label: 'Penjaminan Mutu',
    path: '/penjaminan-mutu',
    icon: ShieldCheck,
    subMenus: [
      { label: 'Siklus PPEPP & Standar', path: '/penjaminan-mutu?tab=standar' },
      { label: 'Audit Mutu & RTM', path: '/penjaminan-mutu?tab=audit' },
      { label: 'Temuan & Tindak Lanjut', path: '/penjaminan-mutu?tab=temuan' },
    ],
  },
  {
    key: 'dosen-sdm',
    label: 'Dosen & SDM',
    path: '/dosen-sdm',
    icon: Users,
    subMenus: [
      { label: 'Direktori Dosen & Tendik/PLP', path: '/dosen-sdm?tab=direktori' },
      { label: 'Tridharma & Kompetensi', path: '/dosen-sdm?tab=tridharma' },
    ],
  },
  {
    key: 'mahasiswa',
    label: 'Data Mahasiswa & Statistik Akademik',
    path: '/mahasiswa',
    icon: GraduationCap,
    subMenus: [
      { label: 'Statistik per Angkatan', path: '/mahasiswa?tab=angkatan' },
      { label: 'Grafik & Kelulusan', path: '/mahasiswa?tab=grafik' },
    ],
  },
  {
    key: 'anggaran',
    label: 'Anggaran',
    path: '/anggaran',
    icon: Wallet,
    subMenus: [
      { label: 'Pagu & Realisasi', path: '/anggaran?tab=daftar' },
      { label: 'Analisis Serapan', path: '/anggaran?tab=grafik' },
    ],
  },
  {
    key: 'dokumen',
    label: 'Dokumen & Arsip',
    path: '/dokumen',
    icon: FolderArchive,
    subMenus: [
      { label: 'Pusat Dokumen', path: '/dokumen?tab=semua' },
      { label: 'Unggah Dokumen', path: '/dokumen?tab=unggah' },
    ],
  },
  {
    key: 'laporan',
    label: 'Laporan',
    path: '/laporan',
    icon: FileBarChart2,
    subMenus: [
      { label: 'Generate Laporan', path: '/laporan?tab=generator' },
      { label: 'Daftar & Riwayat', path: '/laporan?tab=riwayat' },
    ],
  },
  {
    key: 'pengaturan',
    label: 'Pengaturan',
    path: '/pengaturan',
    icon: Settings,
    subMenus: [
      { label: 'Pengguna & Hak Akses', path: '/pengaturan?tab=pengguna' },
      { label: 'Logo & Periode Aktif', path: '/pengaturan?tab=tampilan' },
      { label: 'Audit Trail Sistem', path: '/pengaturan?tab=audit' },
    ],
  },
];
