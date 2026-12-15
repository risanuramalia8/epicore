import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileDown, FileSpreadsheet, Sparkles, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  createProdiDoc,
  generateSafeId,
  listProdiCollection,
  sanitizeOptStr,
  sanitizeStr,
  updateProdiDoc,
} from '../firebase';
import { exportReportToPdf, exportToExcel } from '../utils/exportUtils';
import {
  type AccreditationElement,
  type BudgetItem,
  classifySdmCategory,
  type CooperationDocument,
  type CooperationImplementation,
  INSTITUTION_NAME,
  type LecturerItem,
  type PblActivity,
  PROGRAM_NAME,
  type PerformanceIndicator,
  type ProdiReport,
  type ProgramWork,
  type QualityStandard,
  REPORT_TYPES,
  type ReportHistoryItem,
  type RpsItem,
  type StudentStatistic,
  type SurveyResponse,
} from '../types/prodi';
import { LoadingSkeleton, ProdiLogo, StatusText, getToneForStatus } from '../components/ui/DataControls';

export function LaporanPage() {
  const { isActiveStaff, canEdit, profile, settings, activeAcademicYear, activeReportingPeriod } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'generator';

  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<ProdiReport[]>([]);
  const [history, setHistory] = useState<ReportHistoryItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    reportType: REPORT_TYPES[0] as string,
    title: 'Laporan Program Kerja Program Studi D3 Pengawasan Epidemiologi',
    period: 'Semester Genap 2025/2026',
    introduction: '',
    execution: '',
    achievements: '',
    evaluation: '',
    obstacles: '',
    followUp: '',
    conclusion: '',
    appendix: '',
    status: 'Draft' as 'Draft' | 'Final',
  });

  const loadAll = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [rp, hs] = await Promise.all([
        listProdiCollection<ProdiReport>('reports'),
        listProdiCollection<ReportHistoryItem>('reportHistory'),
      ]);
      setReports(rp);
      setHistory(hs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isActiveStaff]);

  const handleGenerateAuto = async () => {
    setLoading(true);
    try {
      const [pw, ind, rps, pbl, coopDocs, coopImpls, survResp, acc, qual, lecturers, students, budgets] =
        await Promise.all([
          listProdiCollection<ProgramWork>('programWorks'),
          listProdiCollection<PerformanceIndicator>('performanceIndicators'),
          listProdiCollection<RpsItem>('rps'),
          listProdiCollection<PblActivity>('pblActivities'),
          listProdiCollection<CooperationDocument>('cooperationDocuments'),
          listProdiCollection<CooperationImplementation>('cooperationImplementations'),
          listProdiCollection<SurveyResponse>('surveyResponses'),
          listProdiCollection<AccreditationElement>('accreditationElements'),
          listProdiCollection<QualityStandard>('qualityStandards'),
          listProdiCollection<LecturerItem>('lecturers'),
          listProdiCollection<StudentStatistic>('studentStatistics'),
          listProdiCollection<BudgetItem>('budgets'),
        ]);

      const t = form.reportType;
      let execution = 'DATA BELUM TERSEDIA';
      let achievements = 'DATA BELUM TERSEDIA';
      let obstacles = 'Belum ada kendala tercatat.';
      let followUp = 'Melanjutkan monitoring berkala.';

      if (t === 'Laporan Program Kerja') {
        if (pw.length > 0) {
          execution = `Tercatat ${pw.length} program kerja (${pw.filter((p) => p.status === 'Selesai').length} selesai, ${pw.filter((p) => p.status === 'Berjalan').length} berjalan).`;
          const avg = Math.round(pw.reduce((s, p) => s + p.progress, 0) / pw.length);
          achievements = `Rata-rata progres pelaksanaan program kerja mencapai ${avg}%.`;
          obstacles = pw.map((p) => p.obstacles).filter(Boolean).join('; ') || 'Tidak ada kendala tercatat.';
          followUp = pw.map((p) => p.followUp).filter(Boolean).join('; ') || followUp;
        }
      } else if (t === 'Laporan Kinerja' || t === 'Laporan Monitoring Triwulan') {
        if (ind.length > 0) {
          const filled = ind.filter((i) => i.hasRealizationData);
          execution = `Terdapat ${ind.length} indikator kinerja terdaftar, dengan ${filled.length} indikator telah memiliki data realisasi aktual.`;
          achievements = filled.length > 0
            ? filled.map((i) => `${i.code} (${i.name}): Realisasi ${i.realization} ${i.unit} dari target ${i.annualTarget} ${i.unit}`).join('\n')
            : 'DATA BELUM TERSEDIA';
        }
      } else if (t === 'Laporan RPS') {
        if (rps.length > 0) {
          const ready = rps.filter((r) => r.status === 'Berlaku' || r.status === 'Disetujui').length;
          execution = `Total ${rps.length} mata kuliah memiliki catatan RPS (${ready} berlaku/disetujui).`;
          achievements = `Kelengkapan RPS siap pakai sebesar ${Math.round((ready / rps.length) * 100)}%.`;
        }
      } else if (t === 'Laporan PBL') {
        if (pbl.length > 0) {
          execution = `Tercatat ${pbl.length} kegiatan Problem Based Learning.`;
          achievements = pbl.map((p) => `${p.theme} (${p.courseName}): ${p.resultSummary || p.status}`).join('\n');
        }
      } else if (t === 'Laporan Kerja Sama' || t === 'Laporan Pelaksanaan MoU/MoA/IA') {
        if (coopDocs.length > 0 || coopImpls.length > 0) {
          execution = `Terdapat ${coopDocs.length} dokumen MoU/MoA/IA dan ${coopImpls.length} kegiatan implementasi kerja sama.`;
          achievements = coopImpls.length > 0
            ? coopImpls.map((c) => `${c.activityName} (${c.partnerName}): ${c.result || 'Terlaksana'}`).join('\n')
            : 'DATA BELUM TERSEDIA';
        }
      } else if (t === 'Laporan Survei Kepuasan Mitra') {
        if (survResp.length > 0) {
          const avg = (survResp.reduce((s, r) => s + r.averageScore, 0) / survResp.length).toFixed(2);
          execution = `Survei kepuasan mitra telah diisi oleh ${survResp.length} responden resmi.`;
          achievements = `Skor kepuasan rata-rata mitra adalah ${avg}.`;
        }
      } else if (t === 'Laporan Akreditasi') {
        if (acc.length > 0) {
          const ready = acc.filter((e) => e.status === 'Lengkap' || e.status === 'Terverifikasi').length;
          execution = `Monitoring ${acc.length} elemen penilaian akreditasi pada 8 kriteria kualitatif LAM-PTKes.`;
          achievements = `Kesiapan dokumen elemen akreditasi mencapai ${Math.round((ready / acc.length) * 100)}%.`;
        }
      } else if (t === 'Laporan Penjaminan Mutu') {
        if (qual.length > 0) {
          execution = `Terdapat ${qual.length} standar mutu PPEPP dalam pemantauan program studi.`;
          achievements = qual.map((q) => `${q.code} (${q.ppeppStage}): ${q.title} — ${q.status}`).join('\n');
        }
      } else if (t === 'Laporan Dosen dan SDM') {
        if (lecturers.length > 0) {
          const dosenCount = lecturers.filter((l) => classifySdmCategory(l.academicRank) === 'Dosen').length;
          const plpCount = lecturers.filter((l) => classifySdmCategory(l.academicRank) === 'PLP').length;
          const tendikCount = lecturers.filter((l) => classifySdmCategory(l.academicRank) === 'Tendik').length;
          const trainedCount = lecturers.filter((l) => Boolean(l.competencyTraining?.trim())).length;
          execution = `Tercatat ${lecturers.length} SDM aktif di Program Studi ${PROGRAM_NAME}, terdiri atas ${dosenCount} Dosen, ${plpCount} PLP, dan ${tendikCount} Tenaga Kependidikan (Tendik/Staf).`;
          achievements = `Total penelitian: ${lecturers.reduce((s, l) => s + (l.researchCount || 0), 0)}, pengabdian: ${lecturers.reduce((s, l) => s + (l.communityServiceCount || 0), 0)}, publikasi: ${lecturers.reduce((s, l) => s + (l.publicationCount || 0), 0)}. Pengembangan kompetensi berkelanjutan tercatat pada ${trainedCount} SDM.`;
        }
      } else if (t === 'Laporan Mahasiswa') {
        if (students.length > 0) {
          const active = students.reduce((s, st) => s + st.activeStudents, 0);
          const grad = students.reduce((s, st) => s + st.graduatedStudents, 0);
          execution = `Rekap statistik mencakup ${students.length} angkatan mahasiswa.`;
          achievements = `Total mahasiswa aktif: ${active}, total lulusan: ${grad}.`;
        }
      } else if (t === 'Laporan Anggaran') {
        if (budgets.length > 0) {
          const ceil = budgets.reduce((s, b) => s + b.ceilingAmount, 0);
          const real = budgets.reduce((s, b) => s + b.realizationAmount, 0);
          const pct = ceil > 0 ? Math.round((real / ceil) * 100) : 0;
          execution = `Terdapat ${budgets.length} pos anggaran kegiatan program studi.`;
          achievements = `Total pagu Rp ${ceil.toLocaleString('id-ID')}, realisasi Rp ${real.toLocaleString('id-ID')} (serapan ${pct}%).`;
        }
      } else {
        // Laporan Akademik, Kurikulum, Tahunan Program Studi
        execution = `Laporan terintegrasi Program Studi ${PROGRAM_NAME}: ${pw.length} program kerja, ${ind.length} indikator kinerja, ${rps.length} RPS, ${coopDocs.length} dokumen kerja sama, ${lecturers.length} dosen.`;
        achievements =
          pw.length || ind.length || rps.length
            ? `Program kerja selesai: ${pw.filter((p) => p.status === 'Selesai').length}/${pw.length}; RPS berlaku: ${rps.filter((r) => r.status === 'Berlaku').length}/${rps.length}; Kerja sama aktif: ${coopDocs.filter((d) => d.status === 'Aktif').length}.`
            : 'DATA BELUM TERSEDIA';
      }

      setForm((prev) => ({
        ...prev,
        title: `${t} — ${PROGRAM_NAME}`,
        period: `${activeReportingPeriod} ${activeAcademicYear}`.trim(),
        introduction: `Laporan ini disusun secara resmi untuk ${t} pada Program Studi ${PROGRAM_NAME}, ${INSTITUTION_NAME}.`,
        execution,
        achievements,
        evaluation: 'Evaluasi dilakukan berdasarkan capaian data aktual di sistem informasi program studi.',
        obstacles,
        followUp,
        conclusion: `Demikian ${t} Program Studi ${PROGRAM_NAME} untuk periode ${prev.period}.`,
        appendix: 'Lampiran dokumen tersedia pada modul Dokumen & Arsip.',
      }));
      showToast('Narasi dan angka laporan berhasil digenerate dari data aktual database.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (targetStatus: 'Draft' | 'Final') => {
    const payload = {
      reportType: sanitizeStr(form.reportType, 100),
      title: sanitizeStr(form.title, 240),
      period: sanitizeStr(form.period, 64),
      introduction: sanitizeOptStr(form.introduction, 4000),
      execution: sanitizeOptStr(form.execution, 6000),
      achievements: sanitizeOptStr(form.achievements, 6000),
      evaluation: sanitizeOptStr(form.evaluation, 4000),
      obstacles: sanitizeOptStr(form.obstacles, 3000),
      followUp: sanitizeOptStr(form.followUp, 3000),
      conclusion: sanitizeOptStr(form.conclusion, 3000),
      appendix: sanitizeOptStr(form.appendix, 3000),
      status: targetStatus,
      version: 1,
    };

    const reportId = editingId || generateSafeId('rep');
    if (editingId) {
      await updateProdiDoc('reports', editingId, payload, `Memperbarui laporan ${payload.title} (${targetStatus})`);
    } else {
      await createProdiDoc('reports', reportId, payload, `Menyimpan laporan ${payload.title} (${targetStatus})`);
    }
    await createProdiDoc(
      'reportHistory',
      generateSafeId('rhist'),
      {
        reportId,
        title: payload.title,
        version: 1,
        status: targetStatus,
        snapshotSummary: sanitizeStr(payload.achievements || payload.execution || 'Tersimpan', 2000),
      }
    );
    showToast(targetStatus === 'Final' ? 'Laporan difinalisasi.' : 'Draft laporan disimpan.');
    await loadAll();
    setSearchParams({ tab: 'riwayat' });
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Laporan Otomatis Program Studi</h1>
          <p className="text-xs text-[#77727F]">
            16 jenis laporan resmi berbasis data aktual database (menampilkan DATA BELUM TERSEDIA jika data kosong)
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg w-fit">
          <button type="button" onClick={() => setSearchParams({ tab: 'generator' })} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'generator' ? 'bg-[#524187] text-white' : 'text-[#77727F]'}`}>
            Penyusunan & Preview
          </button>
          <button type="button" onClick={() => setSearchParams({ tab: 'riwayat' })} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'riwayat' ? 'bg-[#524187] text-white' : 'text-[#77727F]'}`}>
            Daftar & Riwayat ({reports.length})
          </button>
        </div>
      </div>

      {tab === 'generator' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Editor */}
          <div className="lg:col-span-7 bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-end gap-3 pb-3 border-b border-[#EAE6F0]">
              <div className="flex-1 min-w-[200px]">
                <label className="block font-medium mb-1">Jenis Laporan</label>
                <select value={form.reportType} onChange={(e) => setForm({ ...form, reportType: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg">
                  {REPORT_TYPES.map((rt) => <option key={rt} value={rt}>{rt}</option>)}
                </select>
              </div>
              <button type="button" onClick={() => void handleGenerateAuto()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8E58B8] text-white font-medium cursor-pointer">
                <Sparkles className="w-3.5 h-3.5" /> Generate Otomatis
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div><label className="block font-medium mb-1">Judul Laporan</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
              <div><label className="block font-medium mb-1">Periode</label><input value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" /></div>
            </div>

            {[
              { k: 'introduction', label: 'Pendahuluan' },
              { k: 'execution', label: 'Pelaksanaan' },
              { k: 'achievements', label: 'Capaian' },
              { k: 'evaluation', label: 'Evaluasi' },
              { k: 'obstacles', label: 'Kendala' },
              { k: 'followUp', label: 'Tindak Lanjut' },
              { k: 'conclusion', label: 'Kesimpulan' },
              { k: 'appendix', label: 'Lampiran' },
            ].map((fld) => (
              <div key={fld.k}>
                <label className="block font-medium mb-1">{fld.label}</label>
                <textarea
                  rows={2}
                  value={form[fld.k as keyof typeof form] as string}
                  onChange={(e) => setForm({ ...form, [fld.k]: e.target.value })}
                  placeholder="DATA BELUM TERSEDIA"
                  className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
                />
              </div>
            ))}

            {canEdit && (
              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#EAE6F0]">
                <button type="button" onClick={() => void handleSave('Draft')} className="px-4 py-2 rounded-lg border border-[#EAE6F0] font-medium cursor-pointer">
                  Simpan Draft
                </button>
                <button type="button" onClick={() => void handleSave('Final')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Finalisasi Laporan
                </button>
              </div>
            )}
          </div>

          {/* Official Preview & Export */}
          <div className="lg:col-span-5 bg-white border border-[#EAE6F0] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EAE6F0] pb-4">
              <ProdiLogo size={settings?.logoSize || 'medium'} />
              <div className="text-right text-[11px] text-[#77727F]">
                <p className="font-bold text-[#524187]">{INSTITUTION_NAME}</p>
                <p>Program Studi {PROGRAM_NAME}</p>
              </div>
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#302B3A]">{form.title}</h2>
              <p className="text-xs text-[#77727F] mt-0.5">{form.reportType} · Periode: {form.period}</p>
            </div>
            <div className="space-y-2.5 text-xs text-[#302B3A] max-h-[380px] overflow-y-auto pr-1">
              <PreviewBlock title="Pendahuluan" text={form.introduction} />
              <PreviewBlock title="Pelaksanaan" text={form.execution} />
              <PreviewBlock title="Capaian" text={form.achievements} />
              <PreviewBlock title="Evaluasi" text={form.evaluation} />
              <PreviewBlock title="Kendala" text={form.obstacles} />
              <PreviewBlock title="Tindak Lanjut" text={form.followUp} />
              <PreviewBlock title="Kesimpulan" text={form.conclusion} />
            </div>
            <div className="flex gap-2 pt-3 border-t border-[#EAE6F0]">
              <button
                type="button"
                onClick={() =>
                  void exportReportToPdf(
                    {
                      id: editingId || 'preview',
                      prodiId: 'd3-pengawasan-epidemiologi',
                      createdBy: '',
                      updatedBy: '',
                      ...form,
                    },
                    profile
                  )
                }
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" /> Export PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToExcel(
                    [
                      { Bagian: 'Judul', Isi: form.title },
                      { Bagian: 'Jenis', Isi: form.reportType },
                      { Bagian: 'Periode', Isi: form.period },
                      { Bagian: 'Pendahuluan', Isi: form.introduction || 'DATA BELUM TERSEDIA' },
                      { Bagian: 'Pelaksanaan', Isi: form.execution || 'DATA BELUM TERSEDIA' },
                      { Bagian: 'Capaian', Isi: form.achievements || 'DATA BELUM TERSEDIA' },
                      { Bagian: 'Evaluasi', Isi: form.evaluation || 'DATA BELUM TERSEDIA' },
                      { Bagian: 'Kendala', Isi: form.obstacles || 'DATA BELUM TERSEDIA' },
                      { Bagian: 'Tindak Lanjut', Isi: form.followUp || 'DATA BELUM TERSEDIA' },
                      { Bagian: 'Kesimpulan', Isi: form.conclusion || 'DATA BELUM TERSEDIA' },
                    ],
                    'Laporan Prodi',
                    'laporan-prodi-d3-epidemiologi.xlsx'
                  )
                }
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#6A8426]" /> Export Excel
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#302B3A]">Daftar Laporan Tersimpan</h2>
            {reports.length === 0 ? (
              <p className="text-xs text-[#77727F] py-6 text-center">Belum ada laporan tersimpan.</p>
            ) : (
              <div className="divide-y divide-[#EAE6F0] text-xs">
                {reports.map((r) => (
                  <div key={r.id} className="py-3 flex justify-between items-center gap-2">
                    <div>
                      <p className="font-semibold text-[#302B3A]">{r.title}</p>
                      <p className="text-[#77727F]">{r.reportType} · {r.period}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusText label={r.status} tone={getToneForStatus(r.status)} />
                      <button
                        type="button"
                        onClick={() => void exportReportToPdf(r, profile)}
                        className="px-2.5 py-1 rounded border border-[#EAE6F0] text-[#524187] cursor-pointer"
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(r.id);
                          setForm({
                            reportType: r.reportType,
                            title: r.title,
                            period: r.period,
                            introduction: r.introduction || '',
                            execution: r.execution || '',
                            achievements: r.achievements || '',
                            evaluation: r.evaluation || '',
                            obstacles: r.obstacles || '',
                            followUp: r.followUp || '',
                            conclusion: r.conclusion || '',
                            appendix: r.appendix || '',
                            status: r.status,
                          });
                          setSearchParams({ tab: 'generator' });
                        }}
                        className="px-2.5 py-1 rounded border border-[#EAE6F0] cursor-pointer"
                      >
                        Buka
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#302B3A]">Riwayat Versi Laporan ({history.length})</h2>
            {history.length === 0 ? (
              <p className="text-xs text-[#77727F] py-6 text-center">Belum ada riwayat versi.</p>
            ) : (
              <div className="divide-y divide-[#EAE6F0] text-xs">
                {history.map((h) => (
                  <div key={h.id} className="py-2.5">
                    <div className="flex justify-between">
                      <p className="font-semibold text-[#302B3A]">{h.title}</p>
                      <StatusText label={h.status} tone={getToneForStatus(h.status)} />
                    </div>
                    <p className="text-[#77727F] mt-0.5 line-clamp-2">{h.snapshotSummary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PreviewBlock({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="font-semibold text-[#524187]">{title}</p>
      <p className="text-[#302B3A] whitespace-pre-line mt-0.5">{text || 'DATA BELUM TERSEDIA'}</p>
    </div>
  );
}
