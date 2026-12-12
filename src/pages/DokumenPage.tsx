import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Eye, FileText, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  createProdiDoc,
  deleteProdiDoc,
  deleteProdiFile,
  generateSafeId,
  listProdiCollection,
  sanitizeOptStr,
  sanitizeStr,
  updateProdiDoc,
  uploadProdiFile,
} from '../firebase';
import { type ArchiveDocument, DOCUMENT_CATEGORIES } from '../types/prodi';
import { DataToolbar, EmptyState, LoadingSkeleton, Modal } from '../components/ui/DataControls';

export function DokumenPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'semua';

  const [loading, setLoading] = useState(true);
  const [docs, setDocs] = useState<ArchiveDocument[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('Semua');
  const [previewDoc, setPreviewDoc] = useState<ArchiveDocument | null>(null);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    category: DOCUMENT_CATEGORIES[0] as string,
    classification: 'Internal Prodi',
    tagsText: '',
    linkedModulesText: 'Akreditasi',
    description: '',
    file: null as File | null,
  });

  const loadData = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      setDocs(await listProdiCollection<ArchiveDocument>('documents'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isActiveStaff]);

  const filtered = useMemo(() => {
    return docs.filter((d) => {
      const q = search.toLowerCase();
      const matchQ =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.fileName.toLowerCase().includes(q) ||
        (d.tags || []).some((t) => t.toLowerCase().includes(q));
      const matchCat = catFilter === 'Semua' || d.category === catFilter;
      return matchQ && matchCat;
    });
  }, [docs, search, catFilter]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.file) {
      showToast('Pilih berkas terlebih dahulu untuk diunggah ke Firebase Storage.', 'error');
      return;
    }
    setUploading(true);
    try {
      const up = await uploadProdiFile('arsip', form.file);
      const tags = form.tagsText.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 15);
      const linkedModules = form.linkedModulesText.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 15);
      await createProdiDoc<ArchiveDocument>(
        'documents',
        generateSafeId('doc'),
        {
          title: sanitizeStr(form.title, 240),
          category: sanitizeStr(form.category, 80),
          classification: sanitizeOptStr(form.classification, 80),
          tags,
          linkedModules,
          description: sanitizeOptStr(form.description, 1500),
          fileName: up.fileName,
          fileUrl: up.fileUrl,
          storagePath: up.storagePath,
          fileSize: up.fileSize,
          mimeType: up.mimeType,
          version: 1,
        },
        `Mengunggah dokumen arsip ${form.title}`
      );
      setForm({ title: '', category: DOCUMENT_CATEGORIES[0], classification: 'Internal Prodi', tagsText: '', linkedModulesText: 'Akreditasi', description: '', file: null });
      showToast('Dokumen berhasil diunggah ke Pusat Arsip.');
      setSearchParams({ tab: 'semua' });
      await loadData();
    } catch {
      showToast('Gagal mengunggah berkas ke Firebase Storage.', 'error');
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Dokumen & Arsip Terintegrasi</h1>
          <p className="text-xs text-[#77727F]">
            Penyimpanan terpusat Firebase Storage dengan referensi tunggal lintas modul (Akademik, Kerja Sama, Akreditasi, Mutu)
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg w-fit">
          <button type="button" onClick={() => setSearchParams({ tab: 'semua' })} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'semua' ? 'bg-[#524187] text-white' : 'text-[#77727F]'}`}>
            Pusat Dokumen ({docs.length})
          </button>
          {canEdit && (
            <button type="button" onClick={() => setSearchParams({ tab: 'unggah' })} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'unggah' ? 'bg-[#524187] text-white' : 'text-[#77727F]'}`}>
              Unggah Dokumen
            </button>
          )}
        </div>
      </div>

      {tab === 'semua' ? (
        <>
          <DataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Cari judul, nama berkas, atau tag..."
            onAdd={canEdit ? () => setSearchParams({ tab: 'unggah' }) : undefined}
            addLabel="Unggah Dokumen"
            filterSlot={
              <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-3 py-2 text-xs bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg">
                <option value="Semua">Semua Kategori</option>
                {DOCUMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            }
          />

          {filtered.length === 0 ? (
            <EmptyState
              title="Belum ada Dokumen di Pusat Arsip"
              description="Unggah dokumen resmi program studi sekali untuk ditautkan ke berbagai modul tanpa duplikasi."
              actionLabel={canEdit ? 'Unggah Dokumen' : undefined}
              onAction={canEdit ? () => setSearchParams({ tab: 'unggah' }) : undefined}
            />
          ) : (
            <div className="bg-white border border-[#EAE6F0] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                      <th className="py-3 px-4">Judul & Berkas</th>
                      <th className="py-3 px-4">Kategori & Klasifikasi</th>
                      <th className="py-3 px-4">Modul Tertaut</th>
                      <th className="py-3 px-4 text-right">Versi · Ukuran</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE6F0]">
                    {filtered.map((d) => (
                      <tr key={d.id}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#8E58B8] shrink-0" />
                            <div>
                              <p className="font-semibold text-[#302B3A]">{d.title}</p>
                              <p className="text-[11px] text-[#77727F]">{d.fileName}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#77727F]">
                          {d.category} · {d.classification || 'Internal'}
                        </td>
                        <td className="py-3 px-4 text-[#77727F]">
                          {(d.linkedModules || []).join(', ') || '-'}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-[#77727F]">
                          v{d.version} · {Math.round(d.fileSize / 1024)} KB
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button type="button" onClick={() => setPreviewDoc(d)} className="p-1.5 hover:bg-[#F8F7FB] rounded cursor-pointer" title="Preview">
                            <Eye className="w-3.5 h-3.5 text-[#524187]" />
                          </button>
                          <a href={d.fileUrl} target="_blank" rel="noreferrer" download={d.fileName} className="inline-flex p-1.5 hover:bg-[#F8F7FB] rounded" title="Download">
                            <Download className="w-3.5 h-3.5 text-[#6A8426]" />
                          </a>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={async () => {
                                await updateProdiDoc('documents', d.id, { version: (d.version || 1) + 1 }, `Mencatat revisi versi dokumen ${d.title}`);
                                showToast('Riwayat versi dokumen diperbarui.');
                                await loadData();
                              }}
                              className="px-2 py-1 text-[11px] text-[#8E58B8] hover:underline cursor-pointer"
                            >
                              +Versi
                            </button>
                          )}
                          {isAdminOrLeader && (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteProdiFile(d.storagePath);
                                await deleteProdiDoc('documents', d.id, `Menghapus dokumen ${d.title}`);
                                await loadData();
                              }}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <form onSubmit={handleUploadSubmit} className="bg-white border border-[#EAE6F0] rounded-xl p-6 max-w-2xl space-y-4 text-xs">
          <h2 className="text-sm font-semibold text-[#302B3A]">Unggah Dokumen ke Firebase Storage</h2>
          <div>
            <label className="block font-medium mb-1">Judul Dokumen *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Kategori</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg">
                {DOCUMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Klasifikasi</label>
              <input value={form.classification} onChange={(e) => setForm({ ...form, classification: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Tag (pisahkan koma)</label>
              <input value={form.tagsText} onChange={(e) => setForm({ ...form, tagsText: e.target.value })} placeholder="kurikulum, sk, 2026" className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            </div>
            <div>
              <label className="block font-medium mb-1">Tautkan ke Modul (pisahkan koma)</label>
              <input value={form.linkedModulesText} onChange={(e) => setForm({ ...form, linkedModulesText: e.target.value })} placeholder="Akademik, Akreditasi" className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Deskripsi</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <div>
            <label className="block font-medium mb-1">Pilih Berkas *</label>
            <input type="file" required onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })} className="block w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border file:border-[#EAE6F0] file:bg-[#F8F7FB] file:text-[#524187]" />
          </div>
          <button type="submit" disabled={uploading} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer disabled:opacity-50">
            <Upload className="w-4 h-4" />
            {uploading ? 'Mengunggah...' : 'Unggah & Simpan Arsip'}
          </button>
        </form>
      )}

      <Modal open={Boolean(previewDoc)} title={previewDoc?.title || 'Preview Dokumen'} onClose={() => setPreviewDoc(null)} maxWidth="max-w-3xl">
        {previewDoc && (
          <div className="space-y-4 text-xs">
            <p className="text-[#77727F]">
              {previewDoc.category} · {previewDoc.fileName} · Versi {previewDoc.version}
            </p>
            {previewDoc.mimeType.startsWith('image/') ? (
              <img src={previewDoc.fileUrl} alt={previewDoc.title} className="max-h-[60vh] mx-auto rounded-lg border border-[#EAE6F0]" referrerPolicy="no-referrer" />
            ) : previewDoc.mimeType === 'application/pdf' ? (
              <iframe src={previewDoc.fileUrl} title={previewDoc.title} className="w-full h-[60vh] rounded-lg border border-[#EAE6F0]" />
            ) : (
              <div className="p-6 bg-[#F8F7FB] rounded-lg text-center space-y-3">
                <p>Pratinjau langsung tidak tersedia untuk tipe berkas {previewDoc.mimeType}.</p>
                <a href={previewDoc.fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#524187] text-white font-medium">
                  <Download className="w-3.5 h-3.5" /> Unduh / Buka Berkas
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
