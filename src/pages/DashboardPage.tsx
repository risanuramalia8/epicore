import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { listProdiCollection, listRecentActivityLogs } from '../firebase';
import {
  type AccreditationElement,
  type ActivityLog,
  type AgendaItem,
  type ArchiveDocument,
  type BudgetItem,
  type CooperationDocument,
  type CooperationImplementation,
  type FollowUpItem,
  INSTITUTION_NAME,
  type PerformanceIndicator,
  PROGRAM_NAME,
  type ProgramWork,
  type RpsItem,
} from '../types/prodi';
import { LoadingSkeleton, ProdiLogo, StatusText, getToneForStatus } from '../components/ui/DataControls';

function computeIndicatorAchievement(ind: PerformanceIndicator): number | null {
  if (!ind.hasRealizationData || typeof ind.realization !== 'number') return null;
  if (ind.annualTarget === 0) return null;
  if (ind.polarity === 'positif') {
    return Math.min(150, Math.round((ind.realization / ind.annualTarget) * 100));
  }
  if (ind.realization <= 0) return 100;
  return Math.min(150, Math.round((ind.annualTarget / ind.realization) * 100));
}

export function DashboardPage() {
  const { isActiveStaff, profile, settings, activeAcademicYear, activeReportingPeriod } = useAuth();
  const [loading, setLoading] = useState(true);

  const [programWorks, setProgramWorks] = useState<ProgramWork[]>([]);
  const [indicators, setIndicators] = useState<PerformanceIndicator[]>([]);
  const [agendas, setAgendas] = useState<AgendaItem[]>([]);
  const [rpsList, setRpsList] = useState<RpsItem[]>([]);
  const [accElements, setAccElements] = useState<AccreditationElement[]>([]);
  const [coopDocs, setCoopDocs] = useState<CooperationDocument[]>([]);
  const [coopImpls, setCoopImpls] = useState<CooperationImplementation[]>([]);
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [documents, setDocuments] = useState<ArchiveDocument[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpItem[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const loadAll = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [
        pw,
        ind,
        ag,
        rps,
        acc,
        cd,
        ci,
        bg,
        docs,
        fu,
        actLogs,
      ] = await Promise.all([
        listProdiCollection<ProgramWork>('programWorks'),
        listProdiCollection<PerformanceIndicator>('performanceIndicators'),
        listProdiCollection<AgendaItem>('agendas'),
        listProdiCollection<RpsItem>('rps'),
        listProdiCollection<AccreditationElement>('accreditationElements'),
        listProdiCollection<CooperationDocument>('cooperationDocuments'),
        listProdiCollection<CooperationImplementation>('cooperationImplementations'),
        listProdiCollection<BudgetItem>('budgets'),
        listProdiCollection<ArchiveDocument>('documents'),
        listProdiCollection<FollowUpItem>('followUps'),
        listRecentActivityLogs(10),
      ]);
      setProgramWorks(pw);
      setIndicators(ind);
      setAgendas(ag);
      setRpsList(rps);
      setAccElements(acc);
      setCoopDocs(cd);
      setCoopImpls(ci);
      setBudgets(bg);
      setDocuments(docs);
      setFollowUps(fu);
      setLogs(actLogs as ActivityLog[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isActiveStaff]);

  const stats = useMemo(() => {
    const totalPw = programWorks.length;
    const donePw = programWorks.filter((p) => p.status === 'Selesai').length;
    const activePw = programWorks.filter((p) => p.status === 'Berjalan').length;
    const avgProgress = totalPw
      ? Math.round(programWorks.reduce((acc, p) => acc + (p.progress || 0), 0) / totalPw)
      : 0;

    const totalInd = indicators.length;
    const achievedScores = indicators
      .map(computeIndicatorAchievement)
      .filter((v): v is number => v !== null);
    const avgIndPct = achievedScores.length
      ? Math.round(achievedScores.reduce((a, b) => a + b, 0) / achievedScores.length)
      : null;

    const activeAgendas = agendas.filter(
      (a) => a.status === 'Terjadwal' || a.status === 'Berlangsung'
    ).length;

    const rpsReady = rpsList.filter((r) => r.status === 'Berlaku' || r.status === 'Disetujui').length;
    const academicDocPct = rpsList.length ? Math.round((rpsReady / rpsList.length) * 100) : null;

    const accReady = accElements.filter(
      (e) => e.status === 'Lengkap' || e.status === 'Terverifikasi'
    ).length;
    const accPct = accElements.length ? Math.round((accReady / accElements.length) * 100) : null;

    const activeCoop = coopDocs.filter(
      (d) => d.status === 'Aktif' || d.status === 'Akan Berakhir'
    ).length;

    const totalCeiling = budgets.reduce((s, b) => s + (b.ceilingAmount || 0), 0);
    const totalRealization = budgets.reduce((s, b) => s + (b.realizationAmount || 0), 0);
    const budgetPct = totalCeiling > 0 ? Math.round((totalRealization / totalCeiling) * 100) : null;

    return {
      totalPw,
      donePw,
      activePw,
      avgProgress,
      totalInd,
      avgIndPct,
      activeAgendas,
      academicDocPct,
      accPct,
      activeCoop,
      implCoop: coopImpls.length,
      budgetPct,
      totalCeiling,
      totalRealization,
    };
  }, [programWorks, indicators, agendas, rpsList, accElements, coopDocs, coopImpls, budgets]);

  // Chart data computed directly from Firestore records
  const chartProgramStatus = useMemo(() => {
    const statuses = ['Belum dimulai', 'Berjalan', 'Selesai', 'Tertunda', 'Dibatalkan'];
    return statuses.map((s) => ({
      name: s,
      jumlah: programWorks.filter((p) => p.status === s).length,
    }));
  }, [programWorks]);

  const chartIndicatorVsTarget = useMemo(() => {
    return indicators.slice(0, 6).map((ind) => ({
      kode: ind.code,
      target: ind.annualTarget,
      realisasi: ind.hasRealizationData ? ind.realization ?? 0 : 0,
    }));
  }, [indicators]);

  const chartIndCategory = useMemo(() => {
    const map = new Map<string, number[]>();
    indicators.forEach((ind) => {
      const score = computeIndicatorAchievement(ind);
      if (score === null) return;
      const list = map.get(ind.category) || [];
      list.push(score);
      map.set(ind.category, list);
    });
    return Array.from(map.entries()).map(([kategori, scores]) => ({
      kategori,
      capaian: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    }));
  }, [indicators]);

  const chartAccreditation = useMemo(() => {
    return Array.from({ length: 9 }, (_, i) => i + 1).map((num) => {
      const items = accElements.filter((e) => e.criterionNumber === num);
      const ready = items.filter(
        (e) => e.status === 'Lengkap' || e.status === 'Terverifikasi'
      ).length;
      return {
        kriteria: `K${num}`,
        kesiapan: items.length ? Math.round((ready / items.length) * 100) : 0,
      };
    });
  }, [accElements]);

  const chartRpsStatus = useMemo(() => {
    const groups = [
      { name: 'Berlaku/Disetujui', value: rpsList.filter((r) => r.status === 'Berlaku' || r.status === 'Disetujui').length, color: '#B1C96C' },
      { name: 'Verifikasi/Draft', value: rpsList.filter((r) => r.status === 'Menunggu Verifikasi' || r.status === 'Draft').length, color: '#8E58B8' },
      { name: 'Revisi/Belum Ada', value: rpsList.filter((r) => r.status === 'Perlu Revisi' || r.status === 'Belum tersedia').length, color: '#DEC5FB' },
    ];
    return groups.filter((g) => g.value > 0);
  }, [rpsList]);

  const chartCoopImpl = useMemo(() => {
    const map = new Map<string, number>();
    coopImpls.forEach((c) => {
      map.set(c.activityType, (map.get(c.activityType) || 0) + 1);
    });
    return Array.from(map.entries())
      .slice(0, 6)
      .map(([jenis, jumlah]) => ({ jenis, jumlah }));
  }, [coopImpls]);

  const chartBudget = useMemo(() => {
    return budgets.slice(0, 6).map((b) => ({
      kegiatan: b.activityName.slice(0, 18),
      pagu: Math.round(b.ceilingAmount / 1_000_000),
      realisasi: Math.round(b.realizationAmount / 1_000_000),
    }));
  }, [budgets]);

  // Actionable operational panels
  const nearestAgendas = agendas
    .filter((a) => a.status !== 'Selesai' && a.status !== 'Dibatalkan')
    .slice(0, 5);
  const priorityPrograms = programWorks.filter((p) => p.priority && p.status !== 'Selesai').slice(0, 5);
  const unachievedIndicators = indicators
    .filter((ind) => {
      const pct = computeIndicatorAchievement(ind);
      return pct === null || pct < 100;
    })
    .slice(0, 5);
  const incompleteAccDocs = accElements
    .filter((e) => e.status === 'Belum Siap' || e.status === 'Proses')
    .slice(0, 5);
  const missingRps = rpsList
    .filter((r) => r.status === 'Belum tersedia' || r.status === 'Perlu Revisi')
    .slice(0, 5);
  const expiringCoop = coopDocs.filter((d) => d.status === 'Akan Berakhir').slice(0, 5);
  const pendingFollowUps = followUps.filter((f) => f.status !== 'Selesai').slice(0, 5);

  if (loading) {
    return <LoadingSkeleton rows={6} />;
  }

  const statCards = [
    { label: 'Total Program Kerja', value: String(stats.totalPw), sub: 'Terdaftar di database' },
    { label: 'Program Kerja Selesai', value: String(stats.donePw), sub: 'Status selesai' },
    { label: 'Program Kerja Berjalan', value: String(stats.activePw), sub: 'Sedang dieksekusi' },
    { label: 'Rata-Rata Progres Program', value: `${stats.avgProgress}%`, sub: 'Akumulasi progres' },
    { label: 'Total Indikator Kinerja', value: String(stats.totalInd), sub: 'IKU & IKT Prodi' },
    {
      label: 'Persentase Capaian Indikator',
      value: stats.avgIndPct !== null ? `${stats.avgIndPct}%` : 'Belum ada data',
      sub: 'Hanya indikator terisi',
    },
    { label: 'Jumlah Agenda Aktif', value: String(stats.activeAgendas), sub: 'Terjadwal & berlangsung' },
    {
      label: 'Kelengkapan Dokumen Akademik',
      value: stats.academicDocPct !== null ? `${stats.academicDocPct}%` : 'Belum ada data',
      sub: `${rpsList.length} mata kuliah RPS · ${documents.length} arsip`,
    },
    {
      label: 'Kesiapan Akreditasi',
      value: stats.accPct !== null ? `${stats.accPct}%` : 'Belum ada data',
      sub: `${accElements.length} elemen penilaian`,
    },
    { label: 'Jumlah Kerja Sama Aktif', value: String(stats.activeCoop), sub: 'MoU, MoA & IA aktif' },
    { label: 'Implementasi Kerja Sama', value: String(stats.implCoop), sub: 'Kegiatan terlaksana' },
    {
      label: 'Realisasi Anggaran',
      value: stats.budgetPct !== null ? `${stats.budgetPct}%` : 'Belum ada data',
      sub: `Rp ${(stats.totalRealization / 1_000_000).toFixed(1)} Jt dari Rp ${(stats.totalCeiling / 1_000_000).toFixed(1)} Jt`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="bg-white border border-[#EAE6F0] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ProdiLogo size={settings?.logoSize || 'medium'} />
          <div>
            <h1 className="text-lg lg:text-xl font-bold text-[#524187]">
              Dashboard Program Studi {PROGRAM_NAME}
            </h1>
            <p className="text-xs text-[#77727F] mt-0.5">
              {INSTITUTION_NAME} · Kaprodi: {profile?.kaprodiName || 'Belum dilengkapi'} · T.A{' '}
              {activeAcademicYear} · {activeReportingPeriod}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium text-[#302B3A] hover:bg-[#F8F7FB] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#8E58B8]" />
            Segarkan Data
          </button>
          <Link
            to="/laporan"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium hover:bg-[#433471]"
          >
            Buat Laporan
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* 12 Statistic Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-white border border-[#EAE6F0] rounded-xl p-4 flex flex-col justify-between"
          >
            <p className="text-xs font-medium text-[#77727F]">{card.label}</p>
            <p className="text-2xl font-bold text-[#524187] mt-2 tabular-nums">{card.value}</p>
            <p className="text-[11px] text-[#77727F] mt-1">{card.sub}</p>
          </div>
        ))}
      </section>

      {/* 7 Charts Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Progres Program Kerja">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={chartProgramStatus}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#77727F' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#77727F' }} />
              <Tooltip />
              <Bar dataKey="jumlah" name="Program" fill="#524187" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Target dan Realisasi Indikator Kinerja">
          {chartIndicatorVsTarget.length === 0 ? (
            <EmptyChartMessage />
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={chartIndicatorVsTarget}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
                <XAxis dataKey="kode" tick={{ fontSize: 11, fill: '#77727F' }} />
                <YAxis tick={{ fontSize: 11, fill: '#77727F' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="target" name="Target" fill="#B3B6F8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="realisasi" name="Realisasi" fill="#8E58B8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Capaian Kinerja per Kategori (%)">
          {chartIndCategory.length === 0 ? (
            <EmptyChartMessage />
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={chartIndCategory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
                <XAxis dataKey="kategori" tick={{ fontSize: 11, fill: '#77727F' }} />
                <YAxis domain={[0, 120]} tick={{ fontSize: 11, fill: '#77727F' }} />
                <Tooltip />
                <Bar dataKey="capaian" name="Capaian (%)" fill="#B1C96C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Kesiapan Akreditasi per Kriteria (%)">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={chartAccreditation}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
              <XAxis dataKey="kriteria" tick={{ fontSize: 11, fill: '#77727F' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#77727F' }} />
              <Tooltip />
              <Bar dataKey="kesiapan" name="Kesiapan (%)" fill="#8E58B8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Kelengkapan Dokumen Akademik (RPS)">
          {chartRpsStatus.length === 0 ? (
            <EmptyChartMessage />
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <PieChart>
                <Pie
                  data={chartRpsStatus}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {chartRpsStatus.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Implementasi Kerja Sama">
          {chartCoopImpl.length === 0 ? (
            <EmptyChartMessage />
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={chartCoopImpl}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
                <XAxis dataKey="jenis" tick={{ fontSize: 10, fill: '#77727F' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#77727F' }} />
                <Tooltip />
                <Bar dataKey="jumlah" name="Kegiatan" fill="#B3B6F8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Realisasi Anggaran (Juta Rp)" className="lg:col-span-2">
          {chartBudget.length === 0 ? (
            <EmptyChartMessage />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartBudget}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
                <XAxis dataKey="kegiatan" tick={{ fontSize: 11, fill: '#77727F' }} />
                <YAxis tick={{ fontSize: 11, fill: '#77727F' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="pagu" name="Pagu (Jt)" fill="#DEC5FB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="realisasi" name="Realisasi (Jt)" fill="#524187" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </section>

      {/* 8 Operational Monitoring Panels */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <OperationalListCard
          title="Agenda Terdekat"
          linkTo="/agenda"
          emptyText="Belum ada agenda terjadwal."
          items={nearestAgendas.map((a) => ({
            id: a.id,
            title: a.title,
            meta: `${a.date} · ${a.time} · PIC: ${a.pic}`,
            status: a.status,
          }))}
        />
        <OperationalListCard
          title="Program Kerja Prioritas"
          linkTo="/program-kerja"
          emptyText="Belum ada program kerja prioritas aktif."
          items={priorityPrograms.map((p) => ({
            id: p.id,
            title: `${p.code} — ${p.name}`,
            meta: `Progres ${p.progress}% · PIC: ${p.pic}`,
            status: p.status,
          }))}
        />
        <OperationalListCard
          title="Indikator Belum Tercapai"
          linkTo="/kinerja"
          emptyText="Semua indikator yang terisi telah mencapai target."
          items={unachievedIndicators.map((ind) => {
            const pct = computeIndicatorAchievement(ind);
            return {
              id: ind.id,
              title: `${ind.code} — ${ind.name}`,
              meta:
                pct === null
                  ? `Realisasi belum diisi · Target ${ind.annualTarget} ${ind.unit}`
                  : `Capaian ${pct}% · Target ${ind.annualTarget} ${ind.unit}`,
              status: pct === null ? 'Belum diisi' : 'Belum tercapai',
            };
          })}
        />
        <OperationalListCard
          title="Dokumen Akreditasi Belum Lengkap"
          linkTo="/akreditasi"
          emptyText="Belum ada elemen akreditasi berstatus belum siap."
          items={incompleteAccDocs.map((el) => ({
            id: el.id,
            title: `Kriteria ${el.criterionNumber}: ${el.elementName}`,
            meta: `PIC: ${el.pic}`,
            status: el.status,
          }))}
        />
        <OperationalListCard
          title="RPS Belum Tersedia / Perlu Revisi"
          linkTo="/akademik?tab=rps"
          emptyText="Seluruh RPS mata kuliah tercatat lengkap."
          items={missingRps.map((r) => ({
            id: r.id,
            title: `${r.courseCode} — ${r.courseName}`,
            meta: `Semester ${r.semester} · Dosen: ${r.lecturer}`,
            status: r.status,
          }))}
        />
        <OperationalListCard
          title="Kerja Sama Akan Berakhir"
          linkTo="/kerja-sama?tab=dokumen"
          emptyText="Tidak ada MoU/MoA/IA yang berstatus akan berakhir."
          items={expiringCoop.map((d) => ({
            id: d.id,
            title: `${d.docType} ${d.docNumber} — ${d.partnerName}`,
            meta: `Berlaku s.d. ${d.validUntil}`,
            status: d.status,
          }))}
        />
        <OperationalListCard
          title="Tindak Lanjut Evaluasi Belum Selesai"
          linkTo="/penjaminan-mutu?tab=temuan"
          emptyText="Tidak ada tindak lanjut terbuka."
          items={pendingFollowUps.map((f) => ({
            id: f.id,
            title: f.title,
            meta: `Modul: ${f.sourceModule} · PIC: ${f.pic}`,
            status: f.status,
          }))}
        />
        <OperationalListCard
          title="Aktivitas Terbaru"
          linkTo="/pengaturan?tab=audit"
          emptyText="Belum ada aktivitas tercatat."
          items={logs.slice(0, 5).map((l) => ({
            id: l.id,
            title: l.summary,
            meta: `${l.actorName} · ${l.action} · ${l.collectionName}`,
            status: l.action,
          }))}
        />
      </section>
    </div>
  );
}

function ChartCard({
  title,
  children,
  className = '',
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-[#EAE6F0] rounded-xl p-5 ${className}`}>
      <h2 className="text-sm font-semibold text-[#302B3A] mb-4">{title}</h2>
      {children}
    </div>
  );
}

function EmptyChartMessage() {
  return (
    <div className="h-[230px] flex items-center justify-center text-xs text-[#77727F] bg-[#F8F7FB] rounded-lg">
      DATA BELUM TERSEDIA — Tambahkan data pada modul terkait untuk menampilkan grafik.
    </div>
  );
}

function OperationalListCard({
  title,
  linkTo,
  emptyText,
  items,
}: {
  title: string;
  linkTo: string;
  emptyText: string;
  items: { id: string; title: string; meta: string; status: string }[];
}) {
  return (
    <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-semibold text-[#302B3A]">{title}</h3>
        <Link
          to={linkTo}
          className="text-xs font-medium text-[#8E58B8] hover:text-[#524187] whitespace-nowrap"
        >
          Kelola
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-[#77727F] py-6 text-center bg-[#F8F7FB] rounded-lg">
          {emptyText}
        </p>
      ) : (
        <div className="divide-y divide-[#EAE6F0]">
          {items.map((it) => (
            <div key={it.id} className="py-2.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#302B3A] truncate">{it.title}</p>
                <p className="text-[11px] text-[#77727F] mt-0.5 truncate">{it.meta}</p>
              </div>
              <StatusText label={it.status} tone={getToneForStatus(it.status)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
