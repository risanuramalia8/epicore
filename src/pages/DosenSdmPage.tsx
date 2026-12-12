import React, { useEffect, useMemo, useState } from 'react';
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
import type { LecturerItem } from '../types/prodi';
import {
  DataToolbar,
  EmptyState,
  ExcelImportModal,
  LoadingSkeleton,
  Modal,
  Pagination,
} from '../components/ui/DataControls';

export function DosenSdmPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [lecturers, setLecturers] = useState<LecturerItem[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<LecturerItem | null>(null);
  const [form, setForm] = useState({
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
      setLecturers(await listProdiCollection<LecturerItem>('lecturers'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isActiveStaff]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return lecturers.filter(
      (l) =>
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.nidn.toLowerCase().includes(q) ||
        l.expertise.toLowerCase().includes(q)
    );
  }, [lecturers, search]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      nidn: '',
      education: 'S2 Epidemiologi',
      academicRank: 'Lektor',
      expertise: '',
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
    setEditing(l);
    setForm({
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: sanitizeStr(form.name, 160),
      nidn: sanitizeStr(form.nidn, 40),
      education: sanitizeStr(form.education, 80),
      academicRank: sanitizeStr(form.academicRank, 80),
      expertise: sanitizeStr(form.expertise, 200),
      coursesTaught: sanitizeOptStr(form.coursesTaught, 500),
      certification: sanitizeOptStr(form.certification, 300),
      researchCount: Number(form.researchCount) || 0,
      communityServiceCount: Number(form.communityServiceCount) || 0,
      publicationCount: Number(form.publicationCount) || 0,
      competencyTraining: sanitizeOptStr(form.competencyTraining, 500),
    };
    if (editing) {
      await updateProdiDoc('lecturers', editing.id, payload, `Memperbarui data dosen ${payload.name}`);
      showToast('Data dosen diperbarui.');
    } else {
      await createProdiDoc('lecturers', generateSafeId('dsn'), payload, `Menambah data dosen ${payload.name}`);
      showToast('Data dosen ditambahkan.');
    }
    setModalOpen(false);
    await loadData();
  };

  const handleImportRows = async (rows: Record<string, unknown>[]) => {
    for (const r of rows) {
      await createProdiDoc(
        'lecturers',
        generateSafeId('dsn'),
        {
          name: sanitizeStr(String(r['Nama'] || ''), 160),
          nidn: sanitizeStr(String(r['NIDN'] || ''), 40),
          education: sanitizeStr(String(r['Pendidikan'] || 'S2'), 80),
          academicRank: sanitizeStr(String(r['JabatanAkademik'] || 'Asisten Ahli'), 80),
          expertise: sanitizeStr(String(r['BidangKeahlian'] || 'Epidemiologi'), 200),
          coursesTaught: sanitizeOptStr(String(r['MataKuliah'] || ''), 500),
          certification: sanitizeOptStr(String(r['Sertifikasi'] || ''), 300),
          researchCount: Number(r['Penelitian']) || 0,
          communityServiceCount: Number(r['Pengabdian']) || 0,
          publicationCount: Number(r['Publikasi']) || 0,
        },
        `Import dosen ${String(r['Nama'])}`
      );
    }
    showToast(`${rows.length} data dosen berhasil diimpor.`);
    await loadData();
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-[#524187]">Dosen & Sumber Daya Manusia</h1>
        <p className="text-xs text-[#77727F]">
          NIDN/NIDK, kualifikasi pendidikan, jabatan akademik, serdos, dan capaian tridharma
        </p>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama dosen, NIDN, atau bidang keahlian..."
        onAdd={canEdit ? openCreate : undefined}
        addLabel="Tambah Dosen"
        onImportExcel={canEdit ? () => setImportOpen(true) : undefined}
        onExportExcel={() =>
          exportToExcel(
            filtered.map((l) => ({
              Nama: l.name,
              NIDN: l.nidn,
              Pendidikan: l.education,
              JabatanAkademik: l.academicRank,
              BidangKeahlian: l.expertise,
              MataKuliah: l.coursesTaught || '-',
              Sertifikasi: l.certification || '-',
              Penelitian: l.researchCount || 0,
              Pengabdian: l.communityServiceCount || 0,
              Publikasi: l.publicationCount || 0,
            })),
            'Dosen SDM',
            'dosen-sdm-d3-epidemiologi.xlsx'
          )
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data Dosen & SDM"
          description="Tambahkan data dosen Program Studi D3 Pengawasan Epidemiologi atau impor melalui Excel."
          actionLabel={canEdit ? 'Tambah Dosen' : undefined}
          onAction={canEdit ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white border border-[#EAE6F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                  <th className="py-3 px-4">Nama & NIDN/NIDK</th>
                  <th className="py-3 px-4">Pendidikan & Jabatan</th>
                  <th className="py-3 px-4">Keahlian & MK</th>
                  <th className="py-3 px-4 text-right">Penelitian / PkM / Pub</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE6F0]">
                {paginated.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#302B3A]">{l.name}</p>
                      <p className="font-mono text-[11px] text-[#524187]">{l.nidn}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p>{l.education}</p>
                      <p className="text-[11px] text-[#77727F]">{l.academicRank} · {l.certification || 'Belum serdos'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p>{l.expertise}</p>
                      <p className="text-[11px] text-[#77727F]">{l.coursesTaught || '-'}</p>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {l.researchCount || 0} / {l.communityServiceCount || 0} / {l.publicationCount || 0}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canEdit && (
                        <button type="button" onClick={() => openEdit(l)} className="p-1.5 hover:bg-[#F8F7FB] rounded cursor-pointer">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isAdminOrLeader && (
                        <button type="button" onClick={async () => { await deleteProdiDoc('lecturers', l.id); await loadData(); }} className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))} totalItems={filtered.length} onPageChange={setPage} />
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit Data Dosen' : 'Tambah Data Dosen'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="grid grid-cols-2 gap-3 text-xs">
          <input required placeholder="Nama Lengkap & Gelar" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="NIDN / NIDK" value={form.nidn} onChange={(e) => setForm({ ...form, nidn: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Pendidikan Terakhir" value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Jabatan Akademik" value={form.academicRank} onChange={(e) => setForm({ ...form, academicRank: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Bidang Keahlian" value={form.expertise} onChange={(e) => setForm({ ...form, expertise: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input placeholder="Mata Kuliah Diampu" value={form.coursesTaught} onChange={(e) => setForm({ ...form, coursesTaught: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input placeholder="Sertifikasi Pendidik / Kompetensi" value={form.certification} onChange={(e) => setForm({ ...form, certification: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div><label className="block mb-1">Jml Penelitian</label><input type="number" min={0} value={form.researchCount} onChange={(e) => setForm({ ...form, researchCount: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Jml Pengabdian</label><input type="number" min={0} value={form.communityServiceCount} onChange={(e) => setForm({ ...form, communityServiceCount: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Jml Publikasi</label><input type="number" min={0} value={form.publicationCount} onChange={(e) => setForm({ ...form, publicationCount: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Pengembangan Kompetensi</label><input value={form.competencyTraining} onChange={(e) => setForm({ ...form, competencyTraining: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Data Dosen</button>
        </form>
      </Modal>

      <ExcelImportModal
        open={importOpen}
        title="Dosen & SDM"
        requiredColumns={['Nama', 'NIDN', 'Pendidikan', 'JabatanAkademik']}
        sampleRow={{
          Nama: 'Contoh Nama Dosen, SKM., M.Epid',
          NIDN: '4012345601',
          Pendidikan: 'S2 Epidemiologi',
          JabatanAkademik: 'Lektor',
          BidangKeahlian: 'Surveilans Penyakit Menular',
          MataKuliah: 'Epidemiologi Dasar',
          Sertifikasi: 'Serdos',
          Penelitian: 2,
          Pengabdian: 2,
          Publikasi: 3,
        }}
        onClose={() => setImportOpen(false)}
        onImportRows={handleImportRows}
      />
    </div>
  );
}
