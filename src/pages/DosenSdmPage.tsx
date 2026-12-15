import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Edit2, Trash2 } from 'lucide-react';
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
} from '../firebase';
import { exportToExcel } from '../utils/exportUtils';
import {
  classifySdmCategory,
  type LecturerItem,
  SDM_RANK_OPTIONS,
  type SdmCategory,
} from '../types/prodi';
import {
  DataToolbar,
  EmptyState,
  ExcelImportModal,
  LoadingSkeleton,
  Modal,
  Pagination,
} from '../components/ui/DataControls';

const CATEGORY_LABELS: Record<SdmCategory, string> = {
  Dosen: 'Dosen',
  PLP: 'PLP (Pranata Lab)',
  Tendik: 'Tendik / Staf',
};

function normalizeRankForCategory(category: SdmCategory, rawRank: string): string {
  const trimmed = rawRank.trim();
  if (category === 'PLP') {
    if (!trimmed) return 'PLP Terampil';
    return classifySdmCategory(trimmed) === 'PLP' ? trimmed : `PLP - ${trimmed}`;
  }
  if (category === 'Tendik') {
    if (!trimmed) return 'Tenaga Kependidikan (Tendik)';
    return classifySdmCategory(trimmed) === 'Tendik' ? trimmed : `Tendik - ${trimmed}`;
  }
  return trimmed || 'Lektor';
}

export function DosenSdmPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'direktori';

  const [loading, setLoading] = useState(true);
  const [staffList, setStaffList] = useState<LecturerItem[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'Semua' | SdmCategory>('Semua');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<LecturerItem | null>(null);
  const [form, setForm] = useState({
    category: 'Dosen' as SdmCategory,
    name: '',
    nidn: '',
    education: 'S2 Kesehatan Masyarakat / Epidemiologi',
    academicRank: 'Lektor',
    expertise: 'Surveilans Epidemiologi',
    coursesTaught: '',
    certification: '',
    researchCount: 0,
    communityServiceCount: 0,
    publicationCount: 0,
    competencyTraining: '',
  });

  const loadData = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      setStaffList(await listProdiCollection<LecturerItem>('lecturers'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isActiveStaff]);

  const counts = useMemo(() => {
    let dosen = 0;
    let plp = 0;
    let tendik = 0;
    for (const s of staffList) {
      const cat = classifySdmCategory(s.academicRank);
      if (cat === 'Dosen') dosen += 1;
      else if (cat === 'PLP') plp += 1;
      else tendik += 1;
    }
    return { total: staffList.length, dosen, plp, tendik };
  }, [staffList]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return staffList.filter((l) => {
      const cat = classifySdmCategory(l.academicRank);
      const matchCat = catFilter === 'Semua' || cat === catFilter;
      const matchQ =
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.nidn.toLowerCase().includes(q) ||
        l.academicRank.toLowerCase().includes(q) ||
        l.expertise.toLowerCase().includes(q) ||
        (l.coursesTaught || '').toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [staffList, search, catFilter]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = (defaultCategory: SdmCategory = 'Dosen') => {
    setEditing(null);
    setForm({
      category: defaultCategory,
      name: '',
      nidn: '',
      education:
        defaultCategory === 'Dosen'
          ? 'S2 Epidemiologi'
          : defaultCategory === 'PLP'
          ? 'D4 / S1 Kesehatan Masyarakat'
          : 'D3 / S1 Administrasi',
      academicRank: SDM_RANK_OPTIONS[defaultCategory][0],
      expertise:
        defaultCategory === 'PLP'
          ? 'Laboratorium Epidemiologi & Surveilans'
          : defaultCategory === 'Tendik'
          ? 'Administrasi Akademik Program Studi'
          : '',
      coursesTaught: '',
      certification: '',
      researchCount: 0,
      communityServiceCount: 0,
      publicationCount: 0,
      competencyTraining: '',
    });
    setModalOpen(true);
  };

  const openEdit = (l: LecturerItem) => {
    const detectedCat = classifySdmCategory(l.academicRank);
    setEditing(l);
    setForm({
      category: detectedCat,
      name: l.name,
      nidn: l.nidn,
      education: l.education,
      academicRank: l.academicRank,
      expertise: l.expertise,
      coursesTaught: l.coursesTaught || '',
      certification: l.certification || '',
      researchCount: l.researchCount || 0,
      communityServiceCount: l.communityServiceCount || 0,
      publicationCount: l.publicationCount || 0,
      competencyTraining: l.competencyTraining || '',
    });
    setModalOpen(true);
  };

  const handleCategoryChange = (newCat: SdmCategory) => {
    setForm((prev) => {
      const nextRank =
        classifySdmCategory(prev.academicRank) === newCat
          ? prev.academicRank
          : SDM_RANK_OPTIONS[newCat][0];
      return { ...prev, category: newCat, academicRank: nextRank };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedRank = normalizeRankForCategory(form.category, form.academicRank);
    const payload = {
      name: sanitizeStr(form.name, 160),
      nidn: sanitizeStr(form.nidn || '-', 40),
      education: sanitizeStr(form.education, 80),
      academicRank: sanitizeStr(normalizedRank, 80),
      expertise: sanitizeStr(form.expertise || '-', 200),
      coursesTaught: sanitizeOptStr(form.coursesTaught, 500),
      certification: sanitizeOptStr(form.certification, 300),
      researchCount: Number(form.researchCount) || 0,
      communityServiceCount: Number(form.communityServiceCount) || 0,
      publicationCount: Number(form.publicationCount) || 0,
      competencyTraining: sanitizeOptStr(form.competencyTraining, 500),
    };
    const catLabel = CATEGORY_LABELS[form.category];
    if (editing) {
      await updateProdiDoc('lecturers', editing.id, payload, `Memperbarui data ${catLabel} ${payload.name}`);
      showToast(`Data ${catLabel} diperbarui.`);
    } else {
      const prefix = form.category === 'Dosen' ? 'dsn' : form.category === 'PLP' ? 'plp' : 'tdk';
      await createProdiDoc('lecturers', generateSafeId(prefix), payload, `Menambah data ${catLabel} ${payload.name}`);
      showToast(`Data ${catLabel} ditambahkan.`);
    }
    setModalOpen(false);
    await loadData();
  };

  const handleImportRows = async (rows: Record<string, unknown>[]) => {
    for (const r of rows) {
      const rawCat = String(r['Kategori'] || '').trim().toLowerCase();
      const rawRank = String(r['Jabatan'] || r['JabatanAkademik'] || '').trim();
      const cat: SdmCategory =
        rawCat === 'plp'
          ? 'PLP'
          : rawCat === 'tendik' || rawCat === 'non-dosen' || rawCat === 'staf'
          ? 'Tendik'
          : rawCat === 'dosen'
          ? 'Dosen'
          : classifySdmCategory(rawRank);

      const finalRank = normalizeRankForCategory(cat, rawRank || SDM_RANK_OPTIONS[cat][0]);
      const prefix = cat === 'Dosen' ? 'dsn' : cat === 'PLP' ? 'plp' : 'tdk';

      await createProdiDoc(
        'lecturers',
        generateSafeId(prefix),
        {
          name: sanitizeStr(String(r['Nama'] || ''), 160),
          nidn: sanitizeStr(String(r['NIDN_NIP_NITK'] || r['NIDN'] || r['NIP'] || '-'), 40),
          education: sanitizeStr(String(r['Pendidikan'] || 'S1'), 80),
          academicRank: sanitizeStr(finalRank, 80),
          expertise: sanitizeStr(String(r['Bidang_Unit'] || r['BidangKeahlian'] || 'Program Studi'), 200),
          coursesTaught: sanitizeOptStr(String(r['MK_TugasPokok'] || r['MataKuliah'] || ''), 500),
          certification: sanitizeOptStr(String(r['Sertifikasi'] || ''), 300),
          researchCount: Number(r['Penelitian']) || 0,
          communityServiceCount: Number(r['Pengabdian']) || 0,
          publicationCount: Number(r['Publikasi']) || 0,
          competencyTraining: sanitizeOptStr(String(r['PengembanganKompetensi'] || ''), 500),
        },
        `Import SDM ${String(r['Nama'])}`
      );
    }
    showToast(`${rows.length} data SDM (Dosen/Tendik/PLP) berhasil diimpor.`);
    await loadData();
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  const isLecturer = form.category === 'Dosen';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Dosen &amp; Sumber Daya Manusia (Tendik / PLP)</h1>
          <p className="text-xs text-[#77727F]">
            Pengelolaan terpadu Dosen (NIDN/NIDK, jabatan akademik, tridharma) dan SDM Non-Dosen (Tendik, PLP, staf layanan, serta pengembangan kompetensi)
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg w-fit">
          {[
            { id: 'direktori', label: `Direktori SDM (${counts.total})` },
            { id: 'tridharma', label: 'Tridharma & Kompetensi' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSearchParams({ tab: t.id })}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                tab === t.id ? 'bg-[#524187] text-white' : 'text-[#77727F]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ringkasan Komposisi SDM */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#77727F]">Total SDM Prodi</p>
          <p className="text-xl font-bold text-[#302B3A] tabular-nums mt-1">{counts.total}</p>
        </div>
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#77727F]">Dosen Pengampu</p>
          <p className="text-xl font-bold text-[#524187] tabular-nums mt-1">{counts.dosen}</p>
        </div>
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#77727F]">PLP (Pranata Lab)</p>
          <p className="text-xl font-bold text-[#8E58B8] tabular-nums mt-1">{counts.plp}</p>
        </div>
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#77727F]">Tendik &amp; Staf Lainnya</p>
          <p className="text-xl font-bold text-[#6A8426] tabular-nums mt-1">{counts.tendik}</p>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Cari nama, NIDN/NIP/NITK, jabatan, atau unit/keahlian..."
        onAdd={canEdit ? () => openCreate(catFilter === 'Semua' ? 'Dosen' : catFilter) : undefined}
        addLabel="Tambah SDM"
        filterSlot={
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value as 'Semua' | SdmCategory);
              setPage(1);
            }}
            className="px-3 py-2 text-xs bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg"
          >
            <option value="Semua">Semua SDM ({counts.total})</option>
            <option value="Dosen">Dosen ({counts.dosen})</option>
            <option value="PLP">PLP ({counts.plp})</option>
            <option value="Tendik">Tendik &amp; Staf ({counts.tendik})</option>
          </select>
        }
        onImportExcel={canEdit ? () => setImportOpen(true) : undefined}
        onExportExcel={() =>
          exportToExcel(
            filtered.map((l) => ({
              Kategori: classifySdmCategory(l.academicRank),
              Nama: l.name,
              NIDN_NIP_NITK: l.nidn,
              Pendidikan: l.education,
              Jabatan: l.academicRank,
              Bidang_Unit: l.expertise,
              MK_TugasPokok: l.coursesTaught || '-',
              Sertifikasi: l.certification || '-',
              PengembanganKompetensi: l.competencyTraining || '-',
              Penelitian: l.researchCount || 0,
              Pengabdian: l.communityServiceCount || 0,
              Publikasi: l.publicationCount || 0,
            })),
            'Dosen dan SDM',
            'dosen-tendik-plp-d3-epidemiologi.xlsx'
          )
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data Dosen, PLP, atau Tendik"
          description="Tambahkan data Dosen, Pranata Laboratorium Pendidikan (PLP), maupun Tenaga Kependidikan (Tendik) Program Studi D3 Pengawasan Epidemiologi."
          actionLabel={canEdit ? 'Tambah SDM' : undefined}
          onAction={canEdit ? () => openCreate(catFilter === 'Semua' ? 'Dosen' : catFilter) : undefined}
        />
      ) : tab === 'direktori' ? (
        <div className="bg-white border border-[#EAE6F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                  <th className="py-3 px-4">Nama &amp; Identitas</th>
                  <th className="py-3 px-4">Kategori, Pendidikan &amp; Jabatan</th>
                  <th className="py-3 px-4">Bidang / Unit &amp; Tugas</th>
                  <th className="py-3 px-4">Sertifikasi &amp; Kompetensi</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE6F0]">
                {paginated.map((l) => {
                  const cat = classifySdmCategory(l.academicRank);
                  return (
                    <tr key={l.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#302B3A]">{l.name}</p>
                        <p className="font-mono text-[11px] text-[#524187]">
                          {cat === 'Dosen' ? 'NIDN/NIDK: ' : 'NIP/NITK: '}
                          {l.nidn}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#302B3A]">
                          {CATEGORY_LABELS[cat]} · {l.education}
                        </p>
                        <p className="text-[11px] text-[#77727F]">{l.academicRank}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p>{l.expertise}</p>
                        <p className="text-[11px] text-[#77727F]">{l.coursesTaught || '-'}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p>{l.certification || 'Belum tercatat'}</p>
                        <p className="text-[11px] text-[#77727F]">
                          {l.competencyTraining || 'Belum ada catatan pelatihan'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {canEdit && (
                          <button type="button" onClick={() => openEdit(l)} className="p-1.5 hover:bg-[#F8F7FB] rounded cursor-pointer" title="Edit">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isAdminOrLeader && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteProdiDoc('lecturers', l.id, `Menghapus data SDM ${l.name}`);
                              await loadData();
                            }}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </div>
      ) : (
        <div className="bg-white border border-[#EAE6F0] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#EAE6F0] bg-[#F8F7FB]">
            <h2 className="text-sm font-semibold text-[#302B3A]">
              Rekapitulasi Tridharma Dosen &amp; Pengembangan Kompetensi Berkelanjutan (Dosen, PLP, Tendik)
            </h2>
            <p className="text-[11px] text-[#77727F] mt-0.5">
              Mendukung Kriteria 5 APS Kualitatif LAM-PTKes serta Subkriteria 4 &amp; 5 Peraturan BAN-PT No. 5 Tahun 2025
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                  <th className="py-3 px-4">Nama SDM</th>
                  <th className="py-3 px-4">Kategori &amp; Jabatan</th>
                  <th className="py-3 px-4">Sertifikasi</th>
                  <th className="py-3 px-4">Pengembangan Kompetensi / Diklat</th>
                  <th className="py-3 px-4 text-right">Penelitian / PkM / Pub</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE6F0]">
                {paginated.map((l) => {
                  const cat = classifySdmCategory(l.academicRank);
                  return (
                    <tr key={l.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#302B3A]">{l.name}</p>
                        <p className="font-mono text-[11px] text-[#524187]">{l.nidn}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#302B3A]">{CATEGORY_LABELS[cat]}</p>
                        <p className="text-[11px] text-[#77727F]">{l.academicRank}</p>
                      </td>
                      <td className="py-3 px-4 text-[#302B3A]">{l.certification || '-'}</td>
                      <td className="py-3 px-4 text-[#77727F]">
                        {l.competencyTraining || 'Belum tercatat'}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {cat === 'Dosen' || (l.researchCount || 0) + (l.communityServiceCount || 0) + (l.publicationCount || 0) > 0
                          ? `${l.researchCount || 0} / ${l.communityServiceCount || 0} / ${l.publicationCount || 0}`
                          : '-'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {canEdit && (
                          <button type="button" onClick={() => openEdit(l)} className="p-1.5 hover:bg-[#F8F7FB] rounded cursor-pointer">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? `Edit Data ${CATEGORY_LABELS[form.category]}` : 'Tambah Data Dosen & SDM (Tendik / PLP)'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="grid grid-cols-2 gap-3 text-xs">
          <div className="col-span-2">
            <label className="block font-medium text-[#302B3A] mb-1">Kategori SDM *</label>
            <select
              value={form.category}
              onChange={(e) => handleCategoryChange(e.target.value as SdmCategory)}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg bg-[#F8F7FB]"
            >
              <option value="Dosen">Dosen (Tetap / Pengampu Mata Kuliah)</option>
              <option value="PLP">PLP (Pranata Laboratorium Pendidikan)</option>
              <option value="Tendik">Tendik / Staf Non-Dosen (Administrasi, Pustakawan, IT, Teknisi)</option>
            </select>
          </div>

          <div className="col-span-2">
            <label className="block font-medium text-[#302B3A] mb-1">Nama Lengkap &amp; Gelar *</label>
            <input
              required
              placeholder={isLecturer ? 'Contoh: Ns. Budi Santoso, M.Epid' : 'Contoh: Rina Marlina, A.Md.Kes / S.K.M.'}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>

          <div>
            <label className="block font-medium text-[#302B3A] mb-1">
              {isLecturer ? 'NIDN / NIDK *' : 'NIP / NITK / No. Pegawai *'}
            </label>
            <input
              required
              placeholder={isLecturer ? 'Nomor NIDN / NIDK' : 'Nomor NIP / NITK'}
              value={form.nidn}
              onChange={(e) => setForm({ ...form, nidn: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>

          <div>
            <label className="block font-medium text-[#302B3A] mb-1">Pendidikan Terakhir *</label>
            <input
              required
              placeholder="Contoh: D3 / D4 / S1 / S2 / S3"
              value={form.education}
              onChange={(e) => setForm({ ...form, education: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>

          <div>
            <label className="block font-medium text-[#302B3A] mb-1">
              {isLecturer ? 'Jabatan Akademik *' : 'Jabatan Fungsional / Peran *'}
            </label>
            <input
              required
              list={`rank-options-${form.category}`}
              placeholder={SDM_RANK_OPTIONS[form.category][0]}
              value={form.academicRank}
              onChange={(e) => setForm({ ...form, academicRank: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
            <datalist id={`rank-options-${form.category}`}>
              {SDM_RANK_OPTIONS[form.category].map((opt) => (
                <option key={opt} value={opt} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block font-medium text-[#302B3A] mb-1">
              {isLecturer ? 'Bidang Keahlian *' : 'Unit Kerja / Bidang Layanan *'}
            </label>
            <input
              required
              placeholder={
                isLecturer
                  ? 'Contoh: Surveilans Epidemiologi'
                  : form.category === 'PLP'
                  ? 'Contoh: Laboratorium Epidemiologi & Biostatistik'
                  : 'Contoh: Tata Usaha / Administrasi Akademik'
              }
              value={form.expertise}
              onChange={(e) => setForm({ ...form, expertise: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>

          <div className="col-span-2">
            <label className="block font-medium text-[#302B3A] mb-1">
              {isLecturer ? 'Mata Kuliah Diampu' : 'Tugas Pokok / Laboratorium / Ruang Lingkup Layanan'}
            </label>
            <input
              placeholder={
                isLecturer
                  ? 'Daftar mata kuliah yang diampu'
                  : 'Contoh: Penyiapan alat praktikum, kalibrasi, pengelolaan administrasi akademik'
              }
              value={form.coursesTaught}
              onChange={(e) => setForm({ ...form, coursesTaught: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>

          <div className="col-span-2">
            <label className="block font-medium text-[#302B3A] mb-1">
              {isLecturer ? 'Sertifikasi Pendidik (Serdos) / Kompetensi' : 'Sertifikat Kompetensi / Uji Teknis / K3 Lab'}
            </label>
            <input
              placeholder={
                isLecturer
                  ? 'Contoh: Serdos, Sertifikat Kompetensi Epidemiolog'
                  : 'Contoh: Sertifikat Kompetensi PLP, Pelatihan K3 Laboratorium, Kearsipan'
              }
              value={form.certification}
              onChange={(e) => setForm({ ...form, certification: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>

          {isLecturer && (
            <>
              <div>
                <label className="block mb-1">Jml Penelitian</label>
                <input
                  type="number"
                  min={0}
                  value={form.researchCount}
                  onChange={(e) => setForm({ ...form, researchCount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
                />
              </div>
              <div>
                <label className="block mb-1">Jml Pengabdian</label>
                <input
                  type="number"
                  min={0}
                  value={form.communityServiceCount}
                  onChange={(e) => setForm({ ...form, communityServiceCount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
                />
              </div>
              <div>
                <label className="block mb-1">Jml Publikasi</label>
                <input
                  type="number"
                  min={0}
                  value={form.publicationCount}
                  onChange={(e) => setForm({ ...form, publicationCount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
                />
              </div>
            </>
          )}

          <div className={isLecturer ? '' : 'col-span-2'}>
            <label className="block font-medium text-[#302B3A] mb-1">
              Pengembangan Kompetensi / Diklat Berkelanjutan
            </label>
            <input
              placeholder="Contoh: Pelatihan Teknis Laboratorium / Workshop Kurikulum 2025"
              value={form.competencyTraining}
              onChange={(e) => setForm({ ...form, competencyTraining: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>

          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">
            Simpan Data {CATEGORY_LABELS[form.category]}
          </button>
        </form>
      </Modal>

      <ExcelImportModal
        open={importOpen}
        title="Dosen, PLP & Tendik (SDM)"
        requiredColumns={['Nama', 'Pendidikan']}
        sampleRow={{
          Kategori: 'PLP',
          Nama: 'Contoh Nama PLP, A.Md.Kes',
          NIDN_NIP_NITK: '199205142020122001',
          Pendidikan: 'D4 Analis Kesehatan',
          Jabatan: 'PLP Ahli Pertama',
          Bidang_Unit: 'Laboratorium Epidemiologi',
          MK_TugasPokok: 'Pengelolaan alat & bahan praktikum surveilans',
          Sertifikasi: 'Sertifikat Kompetensi PLP & K3 Lab',
          PengembanganKompetensi: 'Pelatihan Kalibrasi Alat Lab 2025',
          Penelitian: 0,
          Pengabdian: 1,
          Publikasi: 0,
        }}
        onClose={() => setImportOpen(false)}
        onImportRows={handleImportRows}
      />
    </div>
  );
}
