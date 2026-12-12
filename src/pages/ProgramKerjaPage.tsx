import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Edit2, ListTree, Paperclip, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  createProdiDoc,
  deleteProdiDoc,
  generateSafeId,
  listProdiCollection,
  sanitizeOptStr,
  sanitizeStr,
  updateProdiDoc,
  uploadProdiFile,
} from '../firebase';
import { exportToExcel } from '../utils/exportUtils';
import type {
  ProgramSubActivity,
  ProgramWork,
  ProgramWorkStatus,
  UserDirectoryEntry,
} from '../types/prodi';
import {
  DataToolbar,
  EmptyState,
  ExcelImportModal,
  LoadingSkeleton,
  Modal,
  Pagination,
  StatusText,
  getToneForStatus,
} from '../components/ui/DataControls';

const STATUS_OPTIONS: ProgramWorkStatus[] = [
  'Belum dimulai',
  'Berjalan',
  'Selesai',
  'Tertunda',
  'Dibatalkan',
];

export function ProgramKerjaPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'daftar';

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ProgramWork[]>([]);
  const [subActivities, setSubActivities] = useState<ProgramSubActivity[]>([]);
  const [staffDir, setStaffDir] = useState<UserDirectoryEntry[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [sortField, setSortField] = useState<'code' | 'progress' | 'year'>('code');
  const [sortAsc, setSortAsc] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProgramWork | null>(null);
  const [selectedProgram, setSelectedProgram] = useState<ProgramWork | null>(null);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    code: '',
    name: '',
    year: new Date().getFullYear(),
    semester: 'Genap' as 'Ganjil' | 'Genap' | 'Tahunan',
    category: 'Akademik',
    objective: '',
    targetAudience: '',
    successIndicator: '',
    targetValue: '',
    pic: '',
    teamText: '',
    startDate: '',
    endDate: '',
    budget: 0,
    realization: 0,
    progress: 0,
    status: 'Belum dimulai' as ProgramWorkStatus,
    priority: false,
    obstacles: '',
    followUp: '',
    evidenceUrl: '',
  });

  const [subForm, setSubForm] = useState({
    programWorkId: '',
    title: '',
    pic: '',
    dueDate: '',
    status: 'Belum dimulai' as ProgramSubActivity['status'],
    notes: '',
  });

  const loadData = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [pw, subs, dir] = await Promise.all([
        listProdiCollection<ProgramWork>('programWorks'),
        listProdiCollection<ProgramSubActivity>('programSubActivities'),
        listProdiCollection<UserDirectoryEntry>('userDirectory'),
      ]);
      setItems(pw);
      setSubActivities(subs);
      setStaffDir(dir.filter((d) => d.status === 'active'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isActiveStaff]);

  const filtered = useMemo(() => {
    return items
      .filter((p) => {
        const q = search.toLowerCase();
        const matchQ =
          !q ||
          p.code.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.pic.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q);
        const matchStatus = statusFilter === 'Semua' || p.status === statusFilter;
        return matchQ && matchStatus;
      })
      .sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        if (sortField === 'progress') return (a.progress - b.progress) * dir;
        if (sortField === 'year') return (a.year - b.year) * dir;
        return a.code.localeCompare(b.code) * dir;
      });
  }, [items, search, statusFilter, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: '',
      name: '',
      year: new Date().getFullYear(),
      semester: 'Genap',
      category: 'Akademik',
      objective: '',
      targetAudience: '',
      successIndicator: '',
      targetValue: '',
      pic: staffDir[0]?.displayName || '',
      teamText: '',
      startDate: '',
      endDate: '',
      budget: 0,
      realization: 0,
      progress: 0,
      status: 'Belum dimulai',
      priority: false,
      obstacles: '',
      followUp: '',
      evidenceUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: ProgramWork) => {
    setEditing(item);
    setForm({
      code: item.code,
      name: item.name,
      year: item.year,
      semester: item.semester,
      category: item.category,
      objective: item.objective || '',
      targetAudience: item.targetAudience || '',
      successIndicator: item.successIndicator || '',
      targetValue: item.targetValue || '',
      pic: item.pic,
      teamText: (item.teamMembers || []).join(', '),
      startDate: item.startDate || '',
      endDate: item.endDate || '',
      budget: item.budget || 0,
      realization: item.realization || 0,
      progress: item.progress || 0,
      status: item.status,
      priority: Boolean(item.priority),
      obstacles: item.obstacles || '',
      followUp: item.followUp || '',
      evidenceUrl: item.evidenceUrl || '',
    });
    setModalOpen(true);
  };

  const handleEvidenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadProdiFile('program-kerja', file);
      setForm((prev) => ({ ...prev, evidenceUrl: uploaded.fileUrl }));
      showToast('Bukti dukung berhasil diunggah.');
    } catch {
      showToast('Gagal mengunggah file ke Firebase Storage.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const teamMembers = form.teamText
      .split(',')
      .map((s) => s.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 25);

    const payload = {
      code: sanitizeStr(form.code, 40),
      name: sanitizeStr(form.name, 240),
      year: Number(form.year) || new Date().getFullYear(),
      semester: form.semester,
      category: sanitizeStr(form.category, 80),
      objective: sanitizeOptStr(form.objective, 1000),
      targetAudience: sanitizeOptStr(form.targetAudience, 500),
      successIndicator: sanitizeOptStr(form.successIndicator, 500),
      targetValue: sanitizeOptStr(form.targetValue, 200),
      pic: sanitizeStr(form.pic, 120),
      teamMembers,
      startDate: sanitizeOptStr(form.startDate, 32),
      endDate: sanitizeOptStr(form.endDate, 32),
      budget: Math.max(0, Number(form.budget) || 0),
      realization: Math.max(0, Number(form.realization) || 0),
      progress: Math.min(100, Math.max(0, Number(form.progress) || 0)),
      status: form.status,
      priority: Boolean(form.priority),
      obstacles: sanitizeOptStr(form.obstacles, 2000),
      followUp: sanitizeOptStr(form.followUp, 2000),
      evidenceUrl: sanitizeOptStr(form.evidenceUrl, 512),
    };

    if (!payload.code || !payload.name || !payload.pic) {
      showToast('Kode, nama program, dan PIC wajib diisi.', 'error');
      return;
    }

    if (editing) {
      await updateProdiDoc(
        'programWorks',
        editing.id,
        payload,
        `Memperbarui program kerja ${payload.code} — ${payload.name}`
      );
      showToast('Program kerja berhasil diperbarui.');
    } else {
      const id = generateSafeId('pw');
      await createProdiDoc<ProgramWork>(
        'programWorks',
        id,
        payload,
        `Menambahkan program kerja ${payload.code} — ${payload.name}`
      );
      showToast('Program kerja berhasil ditambahkan.');
    }
    setModalOpen(false);
    await loadData();
  };

  const handleDelete = async (item: ProgramWork) => {
    await deleteProdiDoc(
      'programWorks',
      item.id,
      `Menghapus program kerja ${item.code} — ${item.name}`
    );
    showToast('Program kerja dihapus.');
    await loadData();
  };

  const handleCreateSub = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPwId = selectedProgram?.id || subForm.programWorkId;
    if (!targetPwId || !subForm.title || !subForm.pic) {
      showToast('Program induk, judul subkegiatan, dan PIC wajib diisi.', 'error');
      return;
    }
    const id = generateSafeId('sub');
    await createProdiDoc<ProgramSubActivity>(
      'programSubActivities',
      id,
      {
        programWorkId: targetPwId,
        title: sanitizeStr(subForm.title, 240),
        pic: sanitizeStr(subForm.pic, 120),
        dueDate: sanitizeOptStr(subForm.dueDate, 32),
        status: subForm.status,
        notes: sanitizeOptStr(subForm.notes, 1000),
      },
      `Menambah subkegiatan ${subForm.title}`
    );
    setSubForm({ ...subForm, title: '', notes: '' });
    showToast('Subkegiatan ditambahkan.');
    await loadData();
  };

  const handleExport = () => {
    exportToExcel(
      filtered.map((p) => ({
        Kode: p.code,
        NamaProgram: p.name,
        Tahun: p.year,
        Semester: p.semester,
        Kategori: p.category,
        PIC: p.pic,
        Target: p.targetValue || '-',
        Anggaran: p.budget,
        Realisasi: p.realization,
        ProgresPersen: p.progress,
        Status: p.status,
      })),
      'Program Kerja',
      'program-kerja-d3-epidemiologi.xlsx'
    );
  };

  const handleImportRows = async (rows: Record<string, unknown>[]) => {
    for (const r of rows) {
      const id = generateSafeId('pw');
      await createProdiDoc<ProgramWork>(
        'programWorks',
        id,
        {
          code: sanitizeStr(String(r['Kode'] || ''), 40),
          name: sanitizeStr(String(r['NamaProgram'] || ''), 240),
          year: Number(r['Tahun']) || new Date().getFullYear(),
          semester: (['Ganjil', 'Genap', 'Tahunan'].includes(String(r['Semester']))
            ? String(r['Semester'])
            : 'Genap') as ProgramWork['semester'],
          category: sanitizeStr(String(r['Kategori'] || 'Akademik'), 80),
          pic: sanitizeStr(String(r['PIC'] || ''), 120),
          budget: Number(r['Anggaran']) || 0,
          realization: Number(r['Realisasi']) || 0,
          progress: Math.min(100, Math.max(0, Number(r['ProgresPersen']) || 0)),
          status: 'Belum dimulai',
        },
        `Import program kerja ${String(r['Kode'])}`
      );
    }
    showToast(`${rows.length} program kerja berhasil diimpor.`);
    await loadData();
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Program Kerja Program Studi</h1>
          <p className="text-xs text-[#77727F]">
            Perencanaan, penugasan PIC, subkegiatan, anggaran, dan progres pelaksanaan
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'daftar' })}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'daftar' ? 'bg-[#524187] text-white' : 'text-[#77727F]'
            }`}
          >
            Daftar Program ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'subkegiatan' })}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'subkegiatan' ? 'bg-[#524187] text-white' : 'text-[#77727F]'
            }`}
          >
            Subkegiatan ({subActivities.length})
          </button>
        </div>
      </div>

      {tab === 'daftar' ? (
        <>
          <DataToolbar
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            searchPlaceholder="Cari kode, nama program, atau PIC..."
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onExportExcel={handleExport}
            onImportExcel={canEdit ? () => setImportOpen(true) : undefined}
            onAdd={canEdit ? openCreate : undefined}
            addLabel="Tambah Program Kerja"
            filterSlot={
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 text-xs bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg"
                >
                  <option value="Semua">Semua Status</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (sortField === 'code') setSortAsc((a) => !a);
                    else {
                      setSortField('code');
                      setSortAsc(true);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#77727F]" />
                  Urut: {sortField === 'code' ? 'Kode' : sortField}
                </button>
              </>
            }
          />

          {filtered.length === 0 ? (
            <EmptyState
              title="Belum ada Program Kerja"
              description="Tambahkan program kerja resmi Program Studi D3 Pengawasan Epidemiologi atau impor melalui template Excel."
              actionLabel={canEdit ? 'Tambah Program Kerja' : undefined}
              onAction={canEdit ? openCreate : undefined}
            />
          ) : viewMode === 'table' ? (
            <div className="bg-white border border-[#EAE6F0] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                      <th className="py-3 px-4">Kode</th>
                      <th className="py-3 px-4">Nama Program Kerja</th>
                      <th className="py-3 px-4">Periode</th>
                      <th className="py-3 px-4">PIC</th>
                      <th className="py-3 px-4 text-right">Progres</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE6F0]">
                    {paginated.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F8F7FB]/60">
                        <td className="py-3 px-4 font-mono text-[#524187] font-medium whitespace-nowrap">
                          {item.code}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#302B3A]">{item.name}</p>
                          <p className="text-[11px] text-[#77727F] mt-0.5">
                            {item.category}
                            {item.priority ? ' · Prioritas' : ''}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-[#77727F] whitespace-nowrap tabular-nums">
                          {item.year} · {item.semester}
                        </td>
                        <td className="py-3 px-4 text-[#302B3A]">{item.pic}</td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          <div className="inline-flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-[#EAE6F0] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#B1C96C]"
                                style={{ width: `${item.progress}%` }}
                              />
                            </div>
                            <span>{item.progress}%</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <StatusText label={item.status} tone={getToneForStatus(item.status)} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProgram(item);
                                setSubModalOpen(true);
                              }}
                              className="p-1.5 rounded hover:bg-[#DEC5FB]/40 text-[#524187] cursor-pointer"
                              title="Subkegiatan"
                            >
                              <ListTree className="w-3.5 h-3.5" />
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                className="p-1.5 rounded hover:bg-[#F8F7FB] text-[#302B3A] cursor-pointer"
                                title="Edit"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {isAdminOrLeader && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(item)}
                                className="p-1.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                                title="Hapus"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={page}
                totalPages={totalPages}
                totalItems={filtered.length}
                onPageChange={setPage}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {paginated.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[#EAE6F0] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#524187]">
                        {item.code}
                      </span>
                      <StatusText label={item.status} tone={getToneForStatus(item.status)} />
                    </div>
                    <h3 className="text-sm font-semibold text-[#302B3A] mt-2">{item.name}</h3>
                    <p className="text-xs text-[#77727F] mt-1">
                      {item.category} · {item.year} · PIC: {item.pic}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="text-[#77727F]">Progres</span>
                      <span className="font-semibold text-[#302B3A]">{item.progress}%</span>
                    </div>
                    <div className="h-2 bg-[#F8F7FB] rounded-full overflow-hidden border border-[#EAE6F0]">
                      <div
                        className="h-full bg-[#B1C96C]"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#EAE6F0] text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProgram(item);
                          setSubModalOpen(true);
                        }}
                        className="text-[#524187] font-medium hover:underline cursor-pointer"
                      >
                        Subkegiatan
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="text-[#8E58B8] font-medium hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#302B3A]">Semua Subkegiatan Program Kerja</h2>
            {canEdit && items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedProgram(null);
                  setSubForm({ ...subForm, programWorkId: items[0].id });
                  setSubModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
              >
                Tambah Subkegiatan
              </button>
            )}
          </div>
          {subActivities.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center">Belum ada subkegiatan tercatat.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0]">
              {subActivities.map((s) => {
                const parent = items.find((p) => p.id === s.programWorkId);
                return (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <p className="font-medium text-[#302B3A]">{s.title}</p>
                      <p className="text-[#77727F] mt-0.5">
                        Program: {parent ? `${parent.code} — ${parent.name}` : s.programWorkId} ·
                        PIC: {s.pic} {s.dueDate ? `· Tenggat: ${s.dueDate}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusText label={s.status} tone={getToneForStatus(s.status)} />
                      {isAdminOrLeader && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProdiDoc('programSubActivities', s.id);
                            await loadData();
                          }}
                          className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create/Edit Program Modal */}
      <Modal
        open={modalOpen}
        title={editing ? `Edit Program Kerja (${editing.code})` : 'Tambah Program Kerja'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Kode Program *</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="PK-2026-01"
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Kategori *</label>
            <input
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Akademik / Kerja Sama / Mutu / SDM"
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Nama Program Kerja *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Tahun</label>
            <input
              type="number"
              value={form.year}
              onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Semester</label>
            <select
              value={form.semester}
              onChange={(e) =>
                setForm({ ...form, semester: e.target.value as ProgramWork['semester'] })
              }
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
              <option value="Tahunan">Tahunan</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Penanggung Jawab (PIC) *</label>
            <input
              required
              list="staff-pic-list"
              value={form.pic}
              onChange={(e) => setForm({ ...form, pic: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
            <datalist id="staff-pic-list">
              {staffDir.map((s) => (
                <option key={s.uid} value={s.displayName} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block font-medium mb-1">Anggota Tim (pisahkan koma)</label>
            <input
              value={form.teamText}
              onChange={(e) => setForm({ ...form, teamText: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Tanggal Mulai</label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Tanggal Selesai</label>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Anggaran (Rp)</label>
            <input
              type="number"
              min={0}
              value={form.budget}
              onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Realisasi Anggaran (Rp)</label>
            <input
              type="number"
              min={0}
              value={form.realization}
              onChange={(e) => setForm({ ...form, realization: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Progres (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={form.progress}
              onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as ProgramWorkStatus })
              }
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2 flex items-center gap-2">
            <input
              id="pw-priority"
              type="checkbox"
              checked={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.checked })}
            />
            <label htmlFor="pw-priority" className="font-medium">
              Tandai sebagai Program Kerja Prioritas
            </label>
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Tujuan & Sasaran</label>
            <textarea
              rows={2}
              value={form.objective}
              onChange={(e) => setForm({ ...form, objective: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Indikator Keberhasilan</label>
            <input
              value={form.successIndicator}
              onChange={(e) => setForm({ ...form, successIndicator: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Target</label>
            <input
              value={form.targetValue}
              onChange={(e) => setForm({ ...form, targetValue: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Kendala</label>
            <textarea
              rows={2}
              value={form.obstacles}
              onChange={(e) => setForm({ ...form, obstacles: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Tindak Lanjut</label>
            <textarea
              rows={2}
              value={form.followUp}
              onChange={(e) => setForm({ ...form, followUp: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Bukti Dukung (Upload Storage / URL)</label>
            <div className="flex items-center gap-2">
              <input
                value={form.evidenceUrl}
                onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })}
                placeholder="https://... atau unggah berkas"
                className="flex-1 px-3 py-2 border border-[#EAE6F0] rounded-lg"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#EAE6F0] bg-[#F8F7FB] cursor-pointer hover:bg-[#DEC5FB]/30">
                <Upload className="w-3.5 h-3.5 text-[#524187]" />
                <span>{uploading ? 'Mengunggah...' : 'Upload'}</span>
                <input type="file" className="hidden" onChange={handleEvidenceUpload} />
              </label>
              {form.evidenceUrl && (
                <a
                  href={form.evidenceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 border border-[#EAE6F0] rounded-lg text-[#524187]"
                  title="Buka bukti dukung"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          <div className="md:col-span-2 flex justify-end gap-2 pt-3 border-t border-[#EAE6F0]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#EAE6F0] text-[#77727F] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer"
            >
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* Subkegiatan Modal */}
      <Modal
        open={subModalOpen}
        title={selectedProgram ? `Subkegiatan — ${selectedProgram.name}` : 'Tambah Subkegiatan'}
        onClose={() => setSubModalOpen(false)}
      >
        <div className="space-y-4 text-xs">
          {selectedProgram && (
            <div className="divide-y divide-[#EAE6F0] border border-[#EAE6F0] rounded-lg">
              {subActivities.filter((s) => s.programWorkId === selectedProgram.id).length === 0 ? (
                <p className="p-4 text-center text-[#77727F]">Belum ada subkegiatan.</p>
              ) : (
                subActivities
                  .filter((s) => s.programWorkId === selectedProgram.id)
                  .map((s) => (
                    <div key={s.id} className="p-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-[#302B3A]">{s.title}</p>
                        <p className="text-[#77727F]">
                          PIC: {s.pic} {s.dueDate ? `· ${s.dueDate}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {canEdit ? (
                          <select
                            value={s.status}
                            onChange={async (e) => {
                              await updateProdiDoc('programSubActivities', s.id, {
                                status: e.target.value,
                              });
                              await loadData();
                            }}
                            className="px-2 py-1 border border-[#EAE6F0] rounded"
                          >
                            <option value="Belum dimulai">Belum dimulai</option>
                            <option value="Berjalan">Berjalan</option>
                            <option value="Selesai">Selesai</option>
                            <option value="Tertunda">Tertunda</option>
                          </select>
                        ) : (
                          <StatusText label={s.status} tone={getToneForStatus(s.status)} />
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}

          {canEdit && (
            <form onSubmit={handleCreateSub} className="space-y-3 pt-2 border-t border-[#EAE6F0]">
              {!selectedProgram && (
                <div>
                  <label className="block font-medium mb-1">Program Kerja Induk</label>
                  <select
                    value={subForm.programWorkId}
                    onChange={(e) => setSubForm({ ...subForm, programWorkId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
                  >
                    {items.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Nama subkegiatan"
                  value={subForm.title}
                  onChange={(e) => setSubForm({ ...subForm, title: e.target.value })}
                  className="px-3 py-2 border border-[#EAE6F0] rounded-lg md:col-span-2"
                />
                <input
                  required
                  placeholder="PIC Subkegiatan"
                  value={subForm.pic}
                  onChange={(e) => setSubForm({ ...subForm, pic: e.target.value })}
                  className="px-3 py-2 border border-[#EAE6F0] rounded-lg"
                />
                <input
                  type="date"
                  value={subForm.dueDate}
                  onChange={(e) => setSubForm({ ...subForm, dueDate: e.target.value })}
                  className="px-3 py-2 border border-[#EAE6F0] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#524187] text-white font-medium cursor-pointer"
              >
                Tambah Subkegiatan
              </button>
            </form>
          )}
        </div>
      </Modal>

      <ExcelImportModal
        open={importOpen}
        title="Program Kerja"
        requiredColumns={['Kode', 'NamaProgram', 'PIC']}
        sampleRow={{
          Kode: 'PK-2026-01',
          NamaProgram: 'Lokakarya Kurikulum Epidemiologi',
          Tahun: 2026,
          Semester: 'Genap',
          Kategori: 'Akademik',
          PIC: 'Kaprodi',
          Anggaran: 5000000,
          Realisasi: 0,
          ProgresPersen: 0,
        }}
        onClose={() => setImportOpen(false)}
        onImportRows={handleImportRows}
      />
    </div>
  );
}
