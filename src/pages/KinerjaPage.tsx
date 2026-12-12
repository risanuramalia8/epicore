import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import type { PerformanceIndicator } from '../types/prodi';
import {
  DataToolbar,
  EmptyState,
  LoadingSkeleton,
  Modal,
  Pagination,
  StatusText,
} from '../components/ui/DataControls';

function calcAchievement(ind: PerformanceIndicator): number | null {
  if (!ind.hasRealizationData || typeof ind.realization !== 'number') return null;
  if (ind.annualTarget === 0) return null;
  if (ind.polarity === 'positif') {
    return Math.round((ind.realization / ind.annualTarget) * 100);
  }
  if (ind.realization <= 0) return 100;
  return Math.round((ind.annualTarget / ind.realization) * 100);
}

export function KinerjaPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'indikator';

  const [loading, setLoading] = useState(true);
  const [indicators, setIndicators] = useState<PerformanceIndicator[]>([]);
  const [search, setSearch] = useState('');
  const [periodFilter, setPeriodFilter] = useState('Semua');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PerformanceIndicator | null>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    operationalDefinition: '',
    category: 'Akademik',
    polarity: 'positif' as 'positif' | 'negatif',
    periodType: 'Tahunan' as PerformanceIndicator['periodType'],
    year: new Date().getFullYear(),
    annualTarget: 100,
    quarterlyTarget: 25,
    hasRealizationData: false,
    realization: 0,
    unit: '%',
    pic: '',
    dataSource: '',
    evidenceUrl: '',
    evaluation: '',
    followUp: '',
    followUpCompleted: false,
  });

  const loadData = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const list = await listProdiCollection<PerformanceIndicator>('performanceIndicators');
      setIndicators(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isActiveStaff]);

  const filtered = useMemo(() => {
    return indicators.filter((i) => {
      const q = search.toLowerCase();
      const matchQ =
        !q ||
        i.code.toLowerCase().includes(q) ||
        i.name.toLowerCase().includes(q) ||
        i.pic.toLowerCase().includes(q);
      const matchPeriod = periodFilter === 'Semua' || i.periodType === periodFilter;
      return matchQ && matchPeriod;
    });
  }, [indicators, search, periodFilter]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const unachieved = indicators.filter((ind) => {
    const pct = calcAchievement(ind);
    return pct !== null && pct < 100;
  });

  const missingData = indicators.filter(
    (ind) => !ind.hasRealizationData || !ind.evidenceUrl
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: '',
      name: '',
      operationalDefinition: '',
      category: 'Akademik',
      polarity: 'positif',
      periodType: 'Tahunan',
      year: new Date().getFullYear(),
      annualTarget: 100,
      quarterlyTarget: 25,
      hasRealizationData: false,
      realization: 0,
      unit: '%',
      pic: '',
      dataSource: '',
      evidenceUrl: '',
      evaluation: '',
      followUp: '',
      followUpCompleted: false,
    });
    setModalOpen(true);
  };

  const openEdit = (ind: PerformanceIndicator) => {
    setEditing(ind);
    setForm({
      code: ind.code,
      name: ind.name,
      operationalDefinition: ind.operationalDefinition || '',
      category: ind.category,
      polarity: ind.polarity,
      periodType: ind.periodType,
      year: ind.year,
      annualTarget: ind.annualTarget,
      quarterlyTarget: ind.quarterlyTarget ?? 0,
      hasRealizationData: ind.hasRealizationData,
      realization: ind.realization ?? 0,
      unit: ind.unit,
      pic: ind.pic,
      dataSource: ind.dataSource || '',
      evidenceUrl: ind.evidenceUrl || '',
      evaluation: ind.evaluation || '',
      followUp: ind.followUp || '',
      followUpCompleted: Boolean(ind.followUpCompleted),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      code: sanitizeStr(form.code, 40),
      name: sanitizeStr(form.name, 240),
      operationalDefinition: sanitizeOptStr(form.operationalDefinition, 2000),
      category: sanitizeStr(form.category, 80),
      polarity: form.polarity,
      periodType: form.periodType,
      year: Number(form.year) || new Date().getFullYear(),
      annualTarget: Number(form.annualTarget) || 0,
      quarterlyTarget: Number(form.quarterlyTarget) || 0,
      hasRealizationData: Boolean(form.hasRealizationData),
      realization: form.hasRealizationData ? Number(form.realization) || 0 : undefined,
      unit: sanitizeStr(form.unit, 40),
      pic: sanitizeStr(form.pic, 120),
      dataSource: sanitizeOptStr(form.dataSource, 240),
      evidenceUrl: sanitizeOptStr(form.evidenceUrl, 512),
      evaluation: sanitizeOptStr(form.evaluation, 2000),
      followUp: sanitizeOptStr(form.followUp, 2000),
      followUpCompleted: Boolean(form.followUpCompleted),
    };

    if (!payload.code || !payload.name || !payload.pic) {
      showToast('Kode, nama indikator, dan PIC wajib diisi.', 'error');
      return;
    }

    if (editing) {
      await updateProdiDoc(
        'performanceIndicators',
        editing.id,
        payload,
        `Memperbarui indikator kinerja ${payload.code}`
      );
      showToast('Indikator kinerja diperbarui.');
    } else {
      const id = generateSafeId('ind');
      await createProdiDoc<PerformanceIndicator>(
        'performanceIndicators',
        id,
        payload,
        `Menambahkan indikator kinerja ${payload.code}`
      );
      showToast('Indikator kinerja ditambahkan.');
    }
    setModalOpen(false);
    await loadData();
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Kinerja & Evaluasi Program Studi</h1>
          <p className="text-xs text-[#77727F]">
            Monitoring IKU/IKT polaritas positif & negatif (data kosong tidak dianggap nol/berhasil)
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg w-fit">
          {[
            { id: 'indikator', label: 'Indikator Kinerja' },
            { id: 'monitoring', label: `Belum Tercapai (${unachieved.length + missingData.length})` },
            { id: 'evaluasi', label: 'Grafik Perkembangan' },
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

      {tab === 'indikator' && (
        <>
          <DataToolbar
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            searchPlaceholder="Cari kode, indikator, atau PIC..."
            onAdd={canEdit ? openCreate : undefined}
            addLabel="Tambah Indikator"
            onExportExcel={() =>
              exportToExcel(
                filtered.map((i) => ({
                  Kode: i.code,
                  Indikator: i.name,
                  Kategori: i.category,
                  Polaritas: i.polarity,
                  Periode: i.periodType,
                  TargetTahunan: i.annualTarget,
                  Realisasi: i.hasRealizationData ? i.realization : 'DATA BELUM TERSEDIA',
                  CapaianPersen: calcAchievement(i) ?? 'DATA BELUM TERSEDIA',
                  Satuan: i.unit,
                  PIC: i.pic,
                })),
                'Kinerja',
                'kinerja-d3-epidemiologi.xlsx'
              )
            }
            filterSlot={
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg"
              >
                <option value="Semua">Semua Periode</option>
                <option value="Bulanan">Bulanan</option>
                <option value="Triwulanan">Triwulanan</option>
                <option value="Semesteran">Semesteran</option>
                <option value="Tahunan">Tahunan</option>
              </select>
            }
          />

          {filtered.length === 0 ? (
            <EmptyState
              title="Belum ada Indikator Kinerja"
              description="Tambahkan indikator kinerja utama (IKU) atau indikator kinerja tambahan (IKT) program studi."
              actionLabel={canEdit ? 'Tambah Indikator' : undefined}
              onAction={canEdit ? openCreate : undefined}
            />
          ) : (
            <div className="bg-white border border-[#EAE6F0] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                      <th className="py-3 px-4">Kode</th>
                      <th className="py-3 px-4">Nama Indikator</th>
                      <th className="py-3 px-4">Periode · Polaritas</th>
                      <th className="py-3 px-4 text-right">Target</th>
                      <th className="py-3 px-4 text-right">Realisasi</th>
                      <th className="py-3 px-4 text-right">Capaian</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE6F0]">
                    {paginated.map((ind) => {
                      const pct = calcAchievement(ind);
                      const statusLabel =
                        pct === null
                          ? 'Data Kosong'
                          : pct >= 100
                            ? 'Tercapai'
                            : 'Belum Tercapai';
                      const tone =
                        pct === null ? 'warning' : pct >= 100 ? 'success' : 'danger';
                      return (
                        <tr key={ind.id} className="hover:bg-[#F8F7FB]/60">
                          <td className="py-3 px-4 font-mono text-[#524187] font-medium">
                            {ind.code}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#302B3A]">{ind.name}</p>
                            <p className="text-[11px] text-[#77727F] mt-0.5">
                              {ind.category} · PIC: {ind.pic}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-[#77727F]">
                            {ind.periodType} · {ind.polarity}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {ind.annualTarget} {ind.unit}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {ind.hasRealizationData
                              ? `${ind.realization} ${ind.unit}`
                              : 'Belum diisi'}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums">
                            {pct !== null ? `${pct}%` : '-'}
                          </td>
                          <td className="py-3 px-4">
                            <StatusText label={statusLabel} tone={tone} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(ind)}
                                className="p-1.5 rounded hover:bg-[#F8F7FB] text-[#302B3A] cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {isAdminOrLeader && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteProdiDoc('performanceIndicators', ind.id);
                                  await loadData();
                                }}
                                className="p-1.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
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
          )}
        </>
      )}

      {tab === 'monitoring' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#302B3A]">
              Daftar Indikator Belum Tercapai ({unachieved.length})
            </h2>
            {unachieved.length === 0 ? (
              <p className="text-xs text-[#77727F] py-6 text-center bg-[#F8F7FB] rounded-lg">
                Tidak ada indikator yang berada di bawah target.
              </p>
            ) : (
              <div className="divide-y divide-[#EAE6F0] text-xs">
                {unachieved.map((i) => (
                  <div key={i.id} className="py-2.5 flex justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#302B3A]">
                        {i.code} — {i.name}
                      </p>
                      <p className="text-[#77727F]">
                        Target: {i.annualTarget} {i.unit} · Realisasi: {i.realization} {i.unit}
                      </p>
                    </div>
                    <StatusText label={`${calcAchievement(i)}%`} tone="danger" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#302B3A]">
              Indikator Belum Memiliki Data / Bukti Dukung ({missingData.length})
            </h2>
            {missingData.length === 0 ? (
              <p className="text-xs text-[#77727F] py-6 text-center bg-[#F8F7FB] rounded-lg">
                Seluruh indikator telah dilengkapi data realisasi dan bukti dukung.
              </p>
            ) : (
              <div className="divide-y divide-[#EAE6F0] text-xs">
                {missingData.map((i) => (
                  <div key={i.id} className="py-2.5 flex justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#302B3A]">
                        {i.code} — {i.name}
                      </p>
                      <p className="text-[#77727F]">PIC: {i.pic}</p>
                    </div>
                    <StatusText
                      label={!i.hasRealizationData ? 'Realisasi Kosong' : 'Bukti Dukung Kosong'}
                      tone="warning"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'evaluasi' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#302B3A] mb-4">
            Grafik Perbandingan Target dan Realisasi Indikator
          </h2>
          {indicators.length === 0 ? (
            <p className="text-xs text-[#77727F] py-12 text-center">DATA BELUM TERSEDIA</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={indicators.map((i) => ({
                  kode: i.code,
                  target: i.annualTarget,
                  realisasi: i.hasRealizationData ? i.realization ?? 0 : 0,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
                <XAxis dataKey="kode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="target" name="Target Tahunan" fill="#B3B6F8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="realisasi" name="Realisasi" fill="#8E58B8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? `Edit Indikator (${editing.code})` : 'Tambah Indikator Kinerja'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Kode Indikator *</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="IKU-01"
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Kategori *</label>
            <input
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Nama Indikator *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Jenis Polaritas</label>
            <select
              value={form.polarity}
              onChange={(e) =>
                setForm({ ...form, polarity: e.target.value as 'positif' | 'negatif' })
              }
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            >
              <option value="positif">Positif (semakin tinggi semakin baik)</option>
              <option value="negatif">Negatif (semakin rendah semakin baik)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Periode Pengukuran</label>
            <select
              value={form.periodType}
              onChange={(e) =>
                setForm({
                  ...form,
                  periodType: e.target.value as PerformanceIndicator['periodType'],
                })
              }
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            >
              <option value="Bulanan">Bulanan</option>
              <option value="Triwulanan">Triwulanan</option>
              <option value="Semesteran">Semesteran</option>
              <option value="Tahunan">Tahunan</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Target Tahunan</label>
            <input
              type="number"
              step="any"
              value={form.annualTarget}
              onChange={(e) => setForm({ ...form, annualTarget: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Satuan</label>
            <input
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              placeholder="% / Dokumen / Kegiatan"
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div className="md:col-span-2 flex items-center gap-2 pt-1">
            <input
              id="has-real"
              type="checkbox"
              checked={form.hasRealizationData}
              onChange={(e) => setForm({ ...form, hasRealizationData: e.target.checked })}
            />
            <label htmlFor="has-real" className="font-medium">
              Data realisasi sudah tersedia (centang untuk menginput nilai realisasi aktual)
            </label>
          </div>
          {form.hasRealizationData && (
            <div>
              <label className="block font-medium mb-1">Nilai Realisasi Aktual</label>
              <input
                type="number"
                step="any"
                value={form.realization}
                onChange={(e) => setForm({ ...form, realization: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
              />
            </div>
          )}
          <div>
            <label className="block font-medium mb-1">PIC *</label>
            <input
              required
              value={form.pic}
              onChange={(e) => setForm({ ...form, pic: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Definisi Operasional</label>
            <textarea
              rows={2}
              value={form.operationalDefinition}
              onChange={(e) => setForm({ ...form, operationalDefinition: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Sumber Data</label>
            <input
              value={form.dataSource}
              onChange={(e) => setForm({ ...form, dataSource: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Tautan Bukti Dukung</label>
            <input
              value={form.evidenceUrl}
              onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Evaluasi & Tindak Lanjut</label>
            <textarea
              rows={2}
              value={form.evaluation}
              onChange={(e) => setForm({ ...form, evaluation: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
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
    </div>
  );
}
