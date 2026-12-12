import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { INSTITUTION_NAME, OFFICIAL_LOGO_PATH } from '../../types/prodi';

export function ProdiLogo({
  size = 'medium',
  className = '',
}: {
  size?: 'small' | 'medium' | 'large';
  className?: string;
}) {
  const heightClass =
    size === 'small' ? 'h-7' : size === 'large' ? 'h-12' : 'h-9';
  return (
    <img
      src={OFFICIAL_LOGO_PATH}
      alt={`Logo Resmi ${INSTITUTION_NAME}`}
      className={`${heightClass} w-auto object-contain shrink-0 ${className}`}
      referrerPolicy="no-referrer"
    />
  );
}

export function StatusText({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'success' | 'warning' | 'danger' | 'accent' | 'neutral';
}) {
  const styles =
    tone === 'success'
      ? 'text-[#4D6315] bg-[#B1C96C]/20 border-[#B1C96C]/60'
      : tone === 'warning'
        ? 'text-amber-800 bg-amber-50 border-amber-200'
        : tone === 'danger'
          ? 'text-red-700 bg-red-50 border-red-200'
          : tone === 'accent'
            ? 'text-[#524187] bg-[#DEC5FB]/40 border-[#8E58B8]/30'
            : 'text-[#77727F] bg-[#F8F7FB] border-[#EAE6F0]';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap ${styles}`}
    >
      {label}
    </span>
  );
}

export function getToneForStatus(status: string): 'success' | 'warning' | 'danger' | 'accent' | 'neutral' {
  const s = status.toLowerCase();
  if (
    s.includes('selesai') ||
    s.includes('aktif') ||
    s.includes('berlaku') ||
    s.includes('disetujui') ||
    s.includes('lengkap') ||
    s.includes('terverifikasi') ||
    s.includes('tercapai') ||
    s === 'final'
  ) {
    return 'success';
  }
  if (
    s.includes('berjalan') ||
    s.includes('proses') ||
    s.includes('terjadwal') ||
    s.includes('berlangsung') ||
    s.includes('menunggu')
  ) {
    return 'accent';
  }
  if (s.includes('revisi') || s.includes('tertunda') || s.includes('akan berakhir') || s === 'draft') {
    return 'warning';
  }
  if (
    s.includes('belum') ||
    s.includes('dibatalkan') ||
    s.includes('berakhir') ||
    s.includes('nonaktif')
  ) {
    return 'danger';
  }
  return 'neutral';
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#302B3A]/45 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`bg-white border border-[#EAE6F0] rounded-xl w-full ${maxWidth} max-h-[90vh] flex flex-col shadow-lg`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#EAE6F0]">
          <div>
            <h3 className="text-base font-semibold text-[#302B3A]">{title}</h3>
            {subtitle && <p className="text-xs text-[#77727F] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#77727F] hover:text-[#302B3A] hover:bg-[#F8F7FB] transition-colors cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-white border border-[#EAE6F0] rounded-xl py-12 px-6 text-center">
      <div className="w-11 h-11 rounded-xl bg-[#DEC5FB]/40 text-[#524187] flex items-center justify-center mx-auto mb-3">
        <FolderOpen className="w-5 h-5" />
      </div>
      <h4 className="text-sm font-semibold text-[#302B3A]">{title}</h4>
      <p className="text-xs text-[#77727F] max-w-md mx-auto mt-1.5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium hover:bg-[#433471] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="bg-white border border-[#EAE6F0] rounded-xl p-6 space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 rounded-lg bg-[#F8F7FB] animate-pulse" />
      ))}
    </div>
  );
}

export function DataToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Cari data...',
  filterSlot,
  onAdd,
  addLabel = 'Tambah Data',
  onExportExcel,
  onImportExcel,
  viewMode,
  onViewModeChange,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  filterSlot?: React.ReactNode;
  onAdd?: () => void;
  addLabel?: string;
  onExportExcel?: () => void;
  onImportExcel?: () => void;
  viewMode?: 'table' | 'card';
  onViewModeChange?: (mode: 'table' | 'card') => void;
}) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-[#EAE6F0] rounded-xl p-4">
      <div className="flex flex-wrap items-center gap-2.5 flex-1">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-[#77727F] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg focus:outline-none focus:border-[#8E58B8]"
          />
        </div>
        {filterSlot}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {viewMode && onViewModeChange && (
          <div className="flex items-center p-0.5 bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg">
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-[#524187] shadow-xs' : 'text-[#77727F]'
              }`}
            >
              Tabel
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('card')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'card' ? 'bg-white text-[#524187] shadow-xs' : 'text-[#77727F]'
              }`}
            >
              Kartu
            </button>
          </div>
        )}
        {onImportExcel && (
          <button
            type="button"
            onClick={onImportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#EAE6F0] bg-white text-xs font-medium text-[#302B3A] hover:bg-[#F8F7FB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-[#8E58B8]" />
            Import Excel
          </button>
        )}
        {onExportExcel && (
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#EAE6F0] bg-white text-xs font-medium text-[#302B3A] hover:bg-[#F8F7FB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#6A8426]" />
            Export Excel
          </button>
        )}
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium hover:bg-[#433471] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {addLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (next: number) => void;
}) {
  if (totalItems === 0) return null;
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-[#EAE6F0] bg-white rounded-b-xl text-xs text-[#77727F]">
      <span className="tabular-nums">
        Halaman {page} dari {Math.max(1, totalPages)} · Total {totalItems} data
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="p-1.5 rounded border border-[#EAE6F0] disabled:opacity-40 hover:bg-[#F8F7FB] cursor-pointer disabled:cursor-not-allowed"
          aria-label="Halaman sebelumnya"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="p-1.5 rounded border border-[#EAE6F0] disabled:opacity-40 hover:bg-[#F8F7FB] cursor-pointer disabled:cursor-not-allowed"
          aria-label="Halaman berikutnya"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function ExcelImportModal({
  open,
  title,
  requiredColumns,
  sampleRow,
  onClose,
  onImportRows,
}: {
  open: boolean;
  title: string;
  requiredColumns: string[];
  sampleRow: Record<string, unknown>;
  onClose: () => void;
  onImportRows: (rows: Record<string, unknown>[]) => Promise<void>;
}) {
  const [errors, setErrors] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [importing, setImporting] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { parseExcelFile, downloadExcelTemplate: _d } = await import('../../utils/exportUtils');
    void _d;
    const res = await parseExcelFile(file, requiredColumns);
    setErrors(res.errors);
    setPreviewRows(res.rows);
  };

  const handleDownloadTemplate = async () => {
    const { downloadExcelTemplate } = await import('../../utils/exportUtils');
    downloadExcelTemplate(
      Object.keys(sampleRow),
      sampleRow,
      'Template',
      `template-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.xlsx`
    );
  };

  const handleSave = async () => {
    if (previewRows.length === 0 || errors.length > 0) return;
    setImporting(true);
    try {
      await onImportRows(previewRows);
      setPreviewRows([]);
      setErrors([]);
      onClose();
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal open={open} title={`Import Excel — ${title}`} onClose={onClose} maxWidth="max-w-xl">
      <div className="space-y-4 text-sm">
        <div className="p-4 rounded-lg bg-[#F8F7FB] border border-[#EAE6F0]">
          <p className="font-medium text-[#302B3A]">Langkah Import Data</p>
          <p className="text-xs text-[#77727F] mt-1">
            Unduh template terlebih dahulu, isi data sesuai kolom wajib ({requiredColumns.join(', ')}),
            lalu unggah untuk divalidasi sebelum disimpan ke database.
          </p>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#EAE6F0] text-xs font-medium text-[#524187] hover:bg-[#DEC5FB]/20 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Template Excel
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#302B3A] mb-1.5">
            Pilih Berkas Excel (.xlsx / .xls)
          </label>
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFile}
            className="block w-full text-xs text-[#77727F] file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-[#EAE6F0] file:text-xs file:font-medium file:bg-[#F8F7FB] file:text-[#524187] hover:file:bg-[#DEC5FB]/30"
          />
        </div>

        {errors.length > 0 && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 space-y-1 max-h-36 overflow-y-auto">
            {errors.map((err, i) => (
              <p key={i}>• {err}</p>
            ))}
          </div>
        )}

        {previewRows.length > 0 && errors.length === 0 && (
          <div className="p-3 rounded-lg bg-[#B1C96C]/15 border border-[#B1C96C] text-xs text-[#302B3A]">
            Validasi berhasil: <strong>{previewRows.length} baris</strong> siap disimpan ke database.
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium text-[#77727F] hover:bg-[#F8F7FB] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={previewRows.length === 0 || errors.length > 0 || importing}
            onClick={handleSave}
            className="px-4 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
          >
            {importing ? 'Menyimpan...' : 'Simpan ke Database'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
