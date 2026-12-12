import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  createProdiDoc,
  deleteProdiDoc,
  generateSafeId,
  listProdiCollection,
  sanitizeOptStr,
  sanitizeStr,
} from '../firebase';
import { exportToExcel } from '../utils/exportUtils';
import type { StudentStatistic } from '../types/prodi';
import { EmptyState, LoadingSkeleton, Modal } from '../components/ui/DataControls';

export function MahasiswaPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<StudentStatistic[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    cohortYear: '2025',
    newStudents: 0,
    activeStudents: 0,
    onLeaveStudents: 0,
    graduatedStudents: 0,
    onTimeGraduationCount: 0,
    averageStudyYears: 3.0,
    achievementsCount: 0,
    notes: '',
  });

  const loadData = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const list = await listProdiCollection<StudentStatistic>('studentStatistics');
      setStats(list.sort((a, b) => a.cohortYear.localeCompare(b.cohortYear)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isActiveStaff]);

  const totals = useMemo(() => {
    return stats.reduce(
      (acc, s) => ({
        newStudents: acc.newStudents + (s.newStudents || 0),
        activeStudents: acc.activeStudents + (s.activeStudents || 0),
        onLeaveStudents: acc.onLeaveStudents + (s.onLeaveStudents || 0),
        graduatedStudents: acc.graduatedStudents + (s.graduatedStudents || 0),
        achievementsCount: acc.achievementsCount + (s.achievementsCount || 0),
      }),
      { newStudents: 0, activeStudents: 0, onLeaveStudents: 0, graduatedStudents: 0, achievementsCount: 0 }
    );
  }, [stats]);

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Data Mahasiswa & Statistik Akademik</h1>
          <p className="text-xs text-[#77727F]">
            Statistik agregat per angkatan, mahasiswa aktif, cuti, lulusan tepat waktu, dan prestasi
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                stats.map((s) => ({
                  Angkatan: s.cohortYear,
                  MahasiswaBaru: s.newStudents,
                  MahasiswaAktif: s.activeStudents,
                  Cuti: s.onLeaveStudents,
                  Lulus: s.graduatedStudents,
                  LulusTepatWaktu: s.onTimeGraduationCount || 0,
                  RataMasaStudi: s.averageStudyYears || '-',
                  Prestasi: s.achievementsCount || 0,
                })),
                'Statistik Mahasiswa',
                'statistik-mahasiswa-d3-epidemiologi.xlsx'
              )
            }
            className="px-3 py-2 rounded-lg border border-[#EAE6F0] bg-white text-xs font-medium cursor-pointer"
          >
            Export Excel
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Data Angkatan
            </button>
          )}
        </div>
      </div>

      {/* Summary KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Mahasiswa Baru', val: totals.newStudents },
          { label: 'Mahasiswa Aktif', val: totals.activeStudents },
          { label: 'Mahasiswa Cuti', val: totals.onLeaveStudents },
          { label: 'Total Lulusan', val: totals.graduatedStudents },
          { label: 'Prestasi Mahasiswa', val: totals.achievementsCount },
        ].map((c) => (
          <div key={c.label} className="bg-white border border-[#EAE6F0] rounded-xl p-4">
            <p className="text-xs text-[#77727F]">{c.label}</p>
            <p className="text-2xl font-bold text-[#524187] mt-1 tabular-nums">{c.val}</p>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="bg-white border border-[#EAE6F0] rounded-xl p-5">
        <h2 className="text-sm font-semibold text-[#302B3A] mb-4">Statistik Mahasiswa per Angkatan</h2>
        {stats.length === 0 ? (
          <p className="text-xs text-[#77727F] py-10 text-center bg-[#F8F7FB] rounded-lg">DATA BELUM TERSEDIA</p>
        ) : (
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={stats}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
              <XAxis dataKey="cohortYear" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="newStudents" name="Baru" fill="#B3B6F8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="activeStudents" name="Aktif" fill="#524187" radius={[4, 4, 0, 0]} />
              <Bar dataKey="graduatedStudents" name="Lulus" fill="#B1C96C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {stats.length === 0 ? (
        <EmptyState
          title="Belum ada data Statistik Mahasiswa"
          description="Masukkan data agregat mahasiswa per angkatan untuk memantau kelulusan dan prestasi."
          actionLabel={canEdit ? 'Tambah Data Angkatan' : undefined}
          onAction={canEdit ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-[#EAE6F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                  <th className="py-3 px-4">Angkatan</th>
                  <th className="py-3 px-4 text-right">Baru</th>
                  <th className="py-3 px-4 text-right">Aktif</th>
                  <th className="py-3 px-4 text-right">Cuti</th>
                  <th className="py-3 px-4 text-right">Lulus (Tepat Waktu)</th>
                  <th className="py-3 px-4 text-right">Masa Studi</th>
                  <th className="py-3 px-4 text-right">Prestasi</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE6F0] tabular-nums">
                {stats.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-semibold text-[#524187]">{s.cohortYear}</td>
                    <td className="py-3 px-4 text-right">{s.newStudents}</td>
                    <td className="py-3 px-4 text-right">{s.activeStudents}</td>
                    <td className="py-3 px-4 text-right">{s.onLeaveStudents}</td>
                    <td className="py-3 px-4 text-right">{s.graduatedStudents} ({s.onTimeGraduationCount || 0})</td>
                    <td className="py-3 px-4 text-right">{s.averageStudyYears || '-'} th</td>
                    <td className="py-3 px-4 text-right">{s.achievementsCount || 0}</td>
                    <td className="py-3 px-4 text-right">
                      {isAdminOrLeader && (
                        <button type="button" onClick={async () => { await deleteProdiDoc('studentStatistics', s.id); await loadData(); }} className="p-1 text-red-600 cursor-pointer">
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

      <Modal open={modalOpen} title="Tambah Statistik Mahasiswa per Angkatan" onClose={() => setModalOpen(false)}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          await createProdiDoc('studentStatistics', generateSafeId('mhs'), {
            cohortYear: sanitizeStr(form.cohortYear, 20),
            newStudents: Number(form.newStudents) || 0,
            activeStudents: Number(form.activeStudents) || 0,
            onLeaveStudents: Number(form.onLeaveStudents) || 0,
            graduatedStudents: Number(form.graduatedStudents) || 0,
            onTimeGraduationCount: Number(form.onTimeGraduationCount) || 0,
            averageStudyYears: Number(form.averageStudyYears) || 0,
            achievementsCount: Number(form.achievementsCount) || 0,
            notes: sanitizeOptStr(form.notes, 1000),
          }, `Menambahkan statistik mahasiswa angkatan ${form.cohortYear}`);
          setModalOpen(false); showToast('Data statistik mahasiswa disimpan.'); await loadData();
        }} className="grid grid-cols-2 gap-3 text-xs">
          <div><label className="block mb-1">Tahun Angkatan *</label><input required value={form.cohortYear} onChange={(e) => setForm({ ...form, cohortYear: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Mahasiswa Baru</label><input type="number" min={0} value={form.newStudents} onChange={(e) => setForm({ ...form, newStudents: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Mahasiswa Aktif</label><input type="number" min={0} value={form.activeStudents} onChange={(e) => setForm({ ...form, activeStudents: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Mahasiswa Cuti</label><input type="number" min={0} value={form.onLeaveStudents} onChange={(e) => setForm({ ...form, onLeaveStudents: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Total Lulus</label><input type="number" min={0} value={form.graduatedStudents} onChange={(e) => setForm({ ...form, graduatedStudents: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Lulus Tepat Waktu</label><input type="number" min={0} value={form.onTimeGraduationCount} onChange={(e) => setForm({ ...form, onTimeGraduationCount: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Rata-Rata Masa Studi (Th)</label><input type="number" step="0.1" value={form.averageStudyYears} onChange={(e) => setForm({ ...form, averageStudyYears: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <div><label className="block mb-1">Jumlah Prestasi</label><input type="number" min={0} value={form.achievementsCount} onChange={(e) => setForm({ ...form, achievementsCount: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Statistik</button>
        </form>
      </Modal>
    </div>
  );
}
