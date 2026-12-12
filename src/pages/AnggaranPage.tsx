import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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
import type { BudgetItem, ProgramWork } from '../types/prodi';
import { DataToolbar, EmptyState, LoadingSkeleton, Modal } from '../components/ui/DataControls';

export function AnggaranPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [programs, setPrograms] = useState<ProgramWork[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetItem | null>(null);
  const [form, setForm] = useState({
    fiscalYear: new Date().getFullYear(),
    programWorkId: '',
    activityName: '',
    fundingSource: 'DIPA / BLU Poltekkes',
    ceilingAmount: 0,
    realizationAmount: 0,
    pic: '',
    notes: '',
  });

  const loadAll = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [bg, pw] = await Promise.all([
        listProdiCollection<BudgetItem>('budgets'),
        listProdiCollection<ProgramWork>('programWorks'),
      ]);
      setBudgets(bg);
      setPrograms(pw);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isActiveStaff]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return budgets.filter(
      (b) =>
        !q ||
        b.activityName.toLowerCase().includes(q) ||
        b.fundingSource.toLowerCase().includes(q) ||
        b.pic.toLowerCase().includes(q)
    );
  }, [budgets, search]);

  const summary = useMemo(() => {
    const ceiling = filtered.reduce((s, b) => s + (b.ceilingAmount || 0), 0);
    const realization = filtered.reduce((s, b) => s + (b.realizationAmount || 0), 0);
    const remaining = Math.max(0, ceiling - realization);
    const pct = ceiling > 0 ? Math.round((realization / ceiling) * 100) : 0;
    return { ceiling, realization, remaining, pct };
  }, [filtered]);

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-[#524187]">Anggaran Program Studi</h1>
        <p className="text-xs text-[#77727F]">
          Pagu, realisasi, sisa anggaran, dan persentase serapan otomatis per kegiatan
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-4">
          <p className="text-xs text-[#77727F]">Total Pagu</p>
          <p className="text-xl font-bold text-[#524187] mt-1 tabular-nums">
            Rp {summary.ceiling.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-4">
          <p className="text-xs text-[#77727F]">Total Realisasi</p>
          <p className="text-xl font-bold text-[#8E58B8] mt-1 tabular-nums">
            Rp {summary.realization.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-4">
          <p className="text-xs text-[#77727F]">Sisa Anggaran</p>
          <p className="text-xl font-bold text-[#302B3A] mt-1 tabular-nums">
            Rp {summary.remaining.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-4">
          <p className="text-xs text-[#77727F]">Serapan Anggaran</p>
          <p className="text-2xl font-bold text-[#6A8426] mt-1 tabular-nums">{summary.pct}%</p>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari kegiatan, sumber dana, atau PIC..."
        onAdd={
          canEdit
            ? () => {
                setEditing(null);
                setForm({
                  fiscalYear: new Date().getFullYear(),
                  programWorkId: '',
                  activityName: '',
                  fundingSource: 'DIPA / BLU Poltekkes',
                  ceilingAmount: 0,
                  realizationAmount: 0,
                  pic: '',
                  notes: '',
                });
                setModalOpen(true);
              }
            : undefined
        }
        addLabel="Tambah Anggaran"
        onExportExcel={() =>
          exportToExcel(
            filtered.map((b) => ({
              Tahun: b.fiscalYear,
              Kegiatan: b.activityName,
              SumberDana: b.fundingSource,
              Pagu: b.ceilingAmount,
              Realisasi: b.realizationAmount,
              Sisa: Math.max(0, b.ceilingAmount - b.realizationAmount),
              SerapanPersen: b.ceilingAmount > 0 ? Math.round((b.realizationAmount / b.ceilingAmount) * 100) : 0,
              PIC: b.pic,
            })),
            'Anggaran',
            'anggaran-d3-epidemiologi.xlsx'
          )
        }
      />

      {filtered.length > 0 && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#302B3A] mb-3">Grafik Pagu vs Realisasi (Juta Rp)</h2>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart
              data={filtered.slice(0, 8).map((b) => ({
                kegiatan: b.activityName.slice(0, 16),
                pagu: Math.round(b.ceilingAmount / 1_000_000),
                realisasi: Math.round(b.realizationAmount / 1_000_000),
              }))}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
              <XAxis dataKey="kegiatan" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="pagu" name="Pagu (Jt)" fill="#DEC5FB" radius={[4, 4, 0, 0]} />
              <Bar dataKey="realisasi" name="Realisasi (Jt)" fill="#524187" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data Anggaran"
          description="Catat pagu dan realisasi anggaran kegiatan Program Studi D3 Pengawasan Epidemiologi."
        />
      ) : (
        <div className="bg-white border border-[#EAE6F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                  <th className="py-3 px-4">Tahun & Kegiatan</th>
                  <th className="py-3 px-4">Sumber Dana · PIC</th>
                  <th className="py-3 px-4 text-right">Pagu</th>
                  <th className="py-3 px-4 text-right">Realisasi</th>
                  <th className="py-3 px-4 text-right">Sisa</th>
                  <th className="py-3 px-4 text-right">Serapan</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE6F0] tabular-nums">
                {filtered.map((b) => {
                  const rem = Math.max(0, b.ceilingAmount - b.realizationAmount);
                  const pct = b.ceilingAmount > 0 ? Math.round((b.realizationAmount / b.ceilingAmount) * 100) : 0;
                  return (
                    <tr key={b.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#302B3A]">{b.activityName}</p>
                        <p className="text-[11px] text-[#77727F]">{b.fiscalYear} {b.programWorkName ? `· ${b.programWorkName}` : ''}</p>
                      </td>
                      <td className="py-3 px-4 text-[#77727F]">{b.fundingSource} · {b.pic}</td>
                      <td className="py-3 px-4 text-right">Rp {b.ceilingAmount.toLocaleString('id-ID')}</td>
                      <td className="py-3 px-4 text-right">Rp {b.realizationAmount.toLocaleString('id-ID')}</td>
                      <td className="py-3 px-4 text-right">Rp {rem.toLocaleString('id-ID')}</td>
                      <td className="py-3 px-4 text-right font-semibold text-[#524187]">{pct}%</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(b);
                              setForm({
                                fiscalYear: b.fiscalYear,
                                programWorkId: b.programWorkId || '',
                                activityName: b.activityName,
                                fundingSource: b.fundingSource,
                                ceilingAmount: b.ceilingAmount,
                                realizationAmount: b.realizationAmount,
                                pic: b.pic,
                                notes: b.notes || '',
                              });
                              setModalOpen(true);
                            }}
                            className="p-1.5 hover:bg-[#F8F7FB] rounded cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isAdminOrLeader && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteProdiDoc('budgets', b.id);
                              await loadAll();
                            }}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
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
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit Anggaran' : 'Tambah Anggaran Kegiatan'} onClose={() => setModalOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const pw = programs.find((p) => p.id === form.programWorkId);
            const payload = {
              fiscalYear: Number(form.fiscalYear) || new Date().getFullYear(),
              programWorkId: sanitizeOptStr(form.programWorkId, 128),
              programWorkName: sanitizeOptStr(pw ? `${pw.code} — ${pw.name}` : undefined, 240),
              activityName: sanitizeStr(form.activityName, 240),
              fundingSource: sanitizeStr(form.fundingSource, 120),
              ceilingAmount: Math.max(0, Number(form.ceilingAmount) || 0),
              realizationAmount: Math.max(0, Number(form.realizationAmount) || 0),
              pic: sanitizeStr(form.pic, 120),
              notes: sanitizeOptStr(form.notes, 1000),
            };
            if (editing) {
              await updateProdiDoc('budgets', editing.id, payload, `Memperbarui anggaran ${payload.activityName}`);
            } else {
              await createProdiDoc('budgets', generateSafeId('bdg'), payload, `Menambahkan anggaran ${payload.activityName}`);
            }
            setModalOpen(false);
            showToast('Data anggaran disimpan.');
            await loadAll();
          }}
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <input required placeholder="Nama Kegiatan" value={form.activityName} onChange={(e) => setForm({ ...form, activityName: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="number" placeholder="Tahun Anggaran" value={form.fiscalYear} onChange={(e) => setForm({ ...form, fiscalYear: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Sumber Dana" value={form.fundingSource} onChange={(e) => setForm({ ...form, fundingSource: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div><label className="block mb-1">Pagu (Rp)</label><input type="number" min={0} value={form.ceilingAmount} onChange={(e) => setForm({ ...form, ceilingAmount: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Realisasi (Rp)</label><input type="number" min={0} value={form.realizationAmount} onChange={(e) => setForm({ ...form, realizationAmount: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <input required placeholder="PIC" value={form.pic} onChange={(e) => setForm({ ...form, pic: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <select value={form.programWorkId} onChange={(e) => setForm({ ...form, programWorkId: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
            <option value="">Tautan Program Kerja (Opsional)</option>
            {programs.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
          </select>
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Anggaran</button>
        </form>
      </Modal>
    </div>
  );
}
