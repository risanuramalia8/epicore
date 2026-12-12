import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FileDown, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  createProdiDoc,
  deleteProdiDoc,
  generateSafeId,
  listProdiCollection,
  sanitizeOptStr,
  sanitizeStr,
  uploadProdiFile,
} from '../firebase';
import { exportSurveyToPdf, exportToExcel } from '../utils/exportUtils';
import {
  COOPERATION_IMPL_TYPES,
  type CooperationDocument,
  type CooperationEvaluation,
  type CooperationImplementation,
  type CooperationReport,
  PARTNER_CATEGORIES,
  type PartnerItem,
  SURVEY_ASPECTS,
  type SatisfactionSurvey,
  type SurveyResponse,
} from '../types/prodi';
import {
  LoadingSkeleton,
  Modal,
  StatusText,
  getToneForStatus,
} from '../components/ui/DataControls';

type CoopTab = 'mitra' | 'dokumen' | 'implementasi' | 'laporan-pelaksanaan' | 'survei' | 'evaluasi';

export function KerjaSamaPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader, profile } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = (searchParams.get('tab') as CoopTab) || 'mitra';

  const [loading, setLoading] = useState(true);
  const [partners, setPartners] = useState<PartnerItem[]>([]);
  const [docs, setDocs] = useState<CooperationDocument[]>([]);
  const [impls, setImpls] = useState<CooperationImplementation[]>([]);
  const [coopReports, setCoopReports] = useState<CooperationReport[]>([]);
  const [surveys, setSurveys] = useState<SatisfactionSurvey[]>([]);
  const [responses, setResponses] = useState<SurveyResponse[]>([]);
  const [evaluations, setEvaluations] = useState<CooperationEvaluation[]>([]);

  const [modalKind, setModalKind] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [partnerForm, setPartnerForm] = useState({ name: '', category: PARTNER_CATEGORIES[0] as string, address: '', contactPerson: '', contactRole: '', email: '', phone: '', cooperationField: '' });
  const [docForm, setDocForm] = useState({ docNumber: '', docType: 'MoU' as CooperationDocument['docType'], partnerId: '', partnerName: '', parentMouId: '', scope: '', signedDate: '', validUntil: '', pic: '', fileUrl: '', status: 'Aktif' as CooperationDocument['status'] });
  const [implForm, setImplForm] = useState({ activityName: '', activityType: COOPERATION_IMPL_TYPES[0] as string, partnerName: '', cooperationDocId: '', date: '', participants: '', pic: '', result: '', benefits: '', obstacles: '', documentationUrl: '', followUp: '' });
  const [surveyForm, setSurveyForm] = useState({ title: 'Survei Kepuasan Mitra Kerja Sama', year: new Date().getFullYear(), likertScaleMax: 5, isActive: true, description: '' });
  const [respForm, setRespForm] = useState<{ surveyId: string; respondentName: string; partnerName: string; scores: Record<string, number>; feedback: string }>({
    surveyId: '',
    respondentName: '',
    partnerName: '',
    scores: Object.fromEntries(SURVEY_ASPECTS.map((a) => [a.key, 4])),
    feedback: '',
  });
  const [evalForm, setEvalForm] = useState({ partnerName: '', effectiveness: 'Sangat Efektif', benefits: '', issues: '', surveyScore: 0, recommendation: '', renewalStatus: 'Layak Diperpanjang', followUp: '' });

  const loadAll = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [pt, dc, im, rp, sv, rs, ev] = await Promise.all([
        listProdiCollection<PartnerItem>('partners'),
        listProdiCollection<CooperationDocument>('cooperationDocuments'),
        listProdiCollection<CooperationImplementation>('cooperationImplementations'),
        listProdiCollection<CooperationReport>('cooperationReports'),
        listProdiCollection<SatisfactionSurvey>('satisfactionSurveys'),
        listProdiCollection<SurveyResponse>('surveyResponses'),
        listProdiCollection<CooperationEvaluation>('cooperationEvaluations'),
      ]);
      setPartners(pt);
      setDocs(dc);
      setImpls(im);
      setCoopReports(rp);
      setSurveys(sv);
      setResponses(rs);
      setEvaluations(ev);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isActiveStaff]);

  const activeSurvey = surveys[0] || null;
  const activeResponses = useMemo(() => {
    if (!activeSurvey) return [];
    return responses.filter((r) => r.surveyId === activeSurvey.id);
  }, [activeSurvey, responses]);

  const surveyChartData = useMemo(() => {
    if (activeResponses.length === 0) return [];
    return SURVEY_ASPECTS.map((asp) => {
      const vals = activeResponses
        .map((r) => r.scores?.[asp.key])
        .filter((v): v is number => typeof v === 'number');
      const avg = vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : 0;
      return { aspek: asp.label.slice(0, 18), skor: avg };
    });
  }, [activeResponses]);

  const generateCoopReportFromImpl = async (impl: CooperationImplementation) => {
    const id = generateSafeId('crep');
    await createProdiDoc<CooperationReport>(
      'cooperationReports',
      id,
      {
        title: `Laporan Pelaksanaan: ${impl.activityName}`,
        implementationId: impl.id,
        partnerName: impl.partnerName,
        period: impl.date,
        legalBasis: impl.cooperationDocId || 'Dokumen kerja sama terkait',
        purpose: `Pelaksanaan kegiatan ${impl.activityType} bersama ${impl.partnerName}`,
        locationTime: impl.date,
        partiesInvolved: `Program Studi D3 Pengawasan Epidemiologi & ${impl.partnerName}`,
        activityForm: impl.activityType,
        narrative: impl.result || 'Pelaksanaan kegiatan sesuai kesepakatan.',
        achievements: impl.result || '-',
        benefits: impl.benefits || '-',
        obstacles: impl.obstacles || '-',
        evaluation: 'Dievaluasi oleh tim kerja sama program studi.',
        followUp: impl.followUp || '-',
        conclusion: `Kegiatan ${impl.activityName} terlaksana dengan baik.`,
      },
      `Membuat laporan otomatis pelaksanaan kerja sama ${impl.activityName}`
    );
    showToast('Laporan pelaksanaan kerja sama dibuat otomatis.');
    await loadAll();
    setSearchParams({ tab: 'laporan-pelaksanaan' });
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Manajemen Kerja Sama</h1>
          <p className="text-xs text-[#77727F]">
            Mitra, MoU/MoA/IA, Implementasi, Laporan Pelaksanaan, Survei Kepuasan Mitra & Evaluasi
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg">
          {[
            { id: 'mitra', label: `Mitra (${partners.length})` },
            { id: 'dokumen', label: `MoU/MoA/IA (${docs.length})` },
            { id: 'implementasi', label: `Implementasi (${impls.length})` },
            { id: 'laporan-pelaksanaan', label: `Laporan (${coopReports.length})` },
            { id: 'survei', label: 'Survei Kepuasan' },
            { id: 'evaluasi', label: 'Evaluasi' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSearchParams({ tab: t.id })}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                tab === t.id ? 'bg-[#524187] text-white' : 'text-[#77727F]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: MITRA */}
      {tab === 'mitra' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-[#302B3A]">Database Mitra Kerja Sama</h2>
            {canEdit && (
              <button
                type="button"
                onClick={() => setModalKind('partner')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Mitra
              </button>
            )}
          </div>
          {partners.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada mitra terdaftar.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {partners.map((p) => (
                <div key={p.id} className="py-3 flex justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#302B3A]">{p.name}</p>
                    <p className="text-[#77727F] mt-0.5">
                      {p.category} · Bidang: {p.cooperationField} · Kontak: {p.contactPerson || '-'} ({p.phone || '-'})
                    </p>
                  </div>
                  {isAdminOrLeader && (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteProdiDoc('partners', p.id);
                        await loadAll();
                      }}
                      className="p-1 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DOKUMEN MoU/MoA/IA */}
      {tab === 'dokumen' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-[#302B3A]">Dokumen MoU, MoA, dan IA</h2>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setDocForm({ docNumber: '', docType: 'MoU', partnerId: partners[0]?.id || '', partnerName: partners[0]?.name || '', parentMouId: '', scope: '', signedDate: '', validUntil: '', pic: '', fileUrl: '', status: 'Aktif' });
                  setModalKind('coopDoc');
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Dokumen
              </button>
            )}
          </div>
          {docs.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada dokumen MoU/MoA/IA.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                    <th className="py-2.5 px-3">Jenis & Nomor</th>
                    <th className="py-2.5 px-3">Mitra</th>
                    <th className="py-2.5 px-3">Berlaku</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6F0]">
                  {docs.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 px-3 font-medium">
                        {d.docType} · <span className="font-mono text-[#524187]">{d.docNumber}</span>
                      </td>
                      <td className="py-2.5 px-3">{d.partnerName}</td>
                      <td className="py-2.5 px-3 tabular-nums">{d.signedDate} s.d. {d.validUntil}</td>
                      <td className="py-2.5 px-3">
                        <StatusText label={d.status} tone={getToneForStatus(d.status)} />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {d.fileUrl && (
                          <a href={d.fileUrl} target="_blank" rel="noreferrer" className="text-[#8E58B8] mr-2 hover:underline">
                            Dokumen
                          </a>
                        )}
                        {isAdminOrLeader && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteProdiDoc('cooperationDocuments', d.id);
                              await loadAll();
                            }}
                            className="p-1 text-red-600 cursor-pointer"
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
          )}
        </div>
      )}

      {/* TAB 3: IMPLEMENTASI */}
      {tab === 'implementasi' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-[#302B3A]">Implementasi Kegiatan Kerja Sama</h2>
            {canEdit && (
              <button
                type="button"
                onClick={() => setModalKind('impl')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Catat Implementasi
              </button>
            )}
          </div>
          {impls.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada implementasi kerja sama tercatat.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {impls.map((im) => (
                <div key={im.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#302B3A]">{im.activityName}</p>
                    <p className="text-[#77727F] mt-0.5">
                      {im.activityType} · Mitra: {im.partnerName} · {im.date} · PIC: {im.pic}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => void generateCoopReportFromImpl(im)}
                        className="px-3 py-1.5 rounded-lg border border-[#EAE6F0] text-[#524187] font-medium hover:bg-[#DEC5FB]/30 cursor-pointer"
                      >
                        Buat Laporan Otomatis
                      </button>
                    )}
                    {isAdminOrLeader && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteProdiDoc('cooperationImplementations', im.id);
                          await loadAll();
                        }}
                        className="p-1 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: LAPORAN PELAKSANAAN */}
      {tab === 'laporan-pelaksanaan' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-[#302B3A]">Laporan Pelaksanaan Kerja Sama ({coopReports.length})</h2>
            <button
              type="button"
              onClick={() =>
                exportToExcel(
                  coopReports.map((r) => ({
                    Judul: r.title,
                    Mitra: r.partnerName,
                    Periode: r.period,
                    BentukKegiatan: r.activityForm || '-',
                    Capaian: r.achievements || '-',
                    Manfaat: r.benefits || '-',
                    Kendala: r.obstacles || '-',
                    Kesimpulan: r.conclusion || '-',
                  })),
                  'Laporan Kerja Sama',
                  'laporan-pelaksanaan-kerjasama.xlsx'
                )
              }
              className="px-3 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium cursor-pointer"
            >
              Export Excel
            </button>
          </div>
          {coopReports.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">
              Klik "Buat Laporan Otomatis" pada tab Implementasi untuk menghasilkan laporan terstruktur.
            </p>
          ) : (
            <div className="space-y-3">
              {coopReports.map((r) => (
                <div key={r.id} className="p-4 rounded-lg border border-[#EAE6F0] bg-[#F8F7FB]/60 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <h3 className="font-semibold text-[#524187]">{r.title}</h3>
                    <span className="text-[#77727F]">{r.period}</span>
                  </div>
                  <p><strong>Mitra:</strong> {r.partnerName} · <strong>Bentuk:</strong> {r.activityForm}</p>
                  <p><strong>Capaian & Manfaat:</strong> {r.achievements} / {r.benefits}</p>
                  <p><strong>Kesimpulan:</strong> {r.conclusion}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: SURVEI KEPUASAN MITRA */}
      {tab === 'survei' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#302B3A]">
                {activeSurvey ? activeSurvey.title : 'Survei Kepuasan Mitra Belum Dikonfigurasi'}
              </h2>
              <p className="text-xs text-[#77727F] mt-0.5">
                {activeSurvey
                  ? `Tahun ${activeSurvey.year} · Skala Likert 1–${activeSurvey.likertScaleMax} · Total Responden Masuk: ${activeResponses.length}`
                  : 'Buat kuesioner survei kepuasan mitra untuk mulai mengumpulkan jawaban.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canEdit && !activeSurvey && (
                <button
                  type="button"
                  onClick={() => setModalKind('surveyConfig')}
                  className="px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                >
                  Buat Survei Baru
                </button>
              )}
              {activeSurvey && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRespForm({
                        surveyId: activeSurvey.id,
                        respondentName: '',
                        partnerName: partners[0]?.name || '',
                        scores: Object.fromEntries(SURVEY_ASPECTS.map((a) => [a.key, activeSurvey.likertScaleMax])),
                        feedback: '',
                      });
                      setModalKind('surveyFill');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                  >
                    Isi Formulir Responden
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportSurveyToPdf(activeSurvey, activeResponses, profile)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[#524187]" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportToExcel(
                        activeResponses.map((r) => ({
                          Mitra: r.partnerName,
                          Responden: r.respondentName,
                          RataRata: r.averageScore,
                          KritikSaran: r.feedback || '-',
                        })),
                        'Survei Kepuasan',
                        'rekap-survei-mitra.xlsx'
                      )
                    }
                    className="px-3 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium cursor-pointer"
                  >
                    Excel
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#302B3A] mb-3">
              Grafik Rata-Rata Kepuasan Mitra (Berdasarkan Jawaban Masuk)
            </h3>
            {activeResponses.length === 0 ? (
              <p className="text-xs text-[#77727F] py-10 text-center bg-[#F8F7FB] rounded-lg">
                DATA BELUM TERSEDIA — Belum ada responden yang mengisi survei.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={surveyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
                  <XAxis dataKey="aspek" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, activeSurvey?.likertScaleMax || 5]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="skor" name="Skor Rata-Rata" fill="#B1C96C" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: EVALUASI */}
      {tab === 'evaluasi' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-[#302B3A]">Evaluasi Efektivitas & Perpanjangan Kerja Sama</h2>
            {canEdit && (
              <button
                type="button"
                onClick={() => setModalKind('coopEval')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Evaluasi
              </button>
            )}
          </div>
          {evaluations.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada evaluasi kerja sama.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {evaluations.map((ev) => (
                <div key={ev.id} className="py-3 flex justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#302B3A]">{ev.partnerName}</p>
                    <p className="text-[#77727F] mt-0.5">
                      Efektivitas: {ev.effectiveness} · Rekomendasi: {ev.recommendation || '-'}
                    </p>
                  </div>
                  <StatusText label={ev.renewalStatus} tone="accent" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <Modal open={modalKind === 'partner'} title="Tambah Mitra Kerja Sama" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('partners', generateSafeId('pt'), {
              name: sanitizeStr(partnerForm.name, 200),
              category: sanitizeStr(partnerForm.category, 80),
              address: sanitizeOptStr(partnerForm.address, 500),
              contactPerson: sanitizeOptStr(partnerForm.contactPerson, 120),
              contactRole: sanitizeOptStr(partnerForm.contactRole, 120),
              email: sanitizeOptStr(partnerForm.email, 160),
              phone: sanitizeOptStr(partnerForm.phone, 40),
              cooperationField: sanitizeStr(partnerForm.cooperationField, 240),
            }, `Menambahkan mitra ${partnerForm.name}`);
            setModalKind(null);
            showToast('Mitra ditambahkan.');
            await loadAll();
          }}
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <input required placeholder="Nama Mitra" value={partnerForm.name} onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <select value={partnerForm.category} onChange={(e) => setPartnerForm({ ...partnerForm, category: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
            {PARTNER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input required placeholder="Bidang Kerja Sama" value={partnerForm.cooperationField} onChange={(e) => setPartnerForm({ ...partnerForm, cooperationField: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input placeholder="Kontak Person" value={partnerForm.contactPerson} onChange={(e) => setPartnerForm({ ...partnerForm, contactPerson: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input placeholder="Nomor Telepon" value={partnerForm.phone} onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input placeholder="Email" value={partnerForm.email} onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Mitra</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'coopDoc'} title="Tambah Dokumen MoU / MoA / IA" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('cooperationDocuments', generateSafeId('cdoc'), {
              docNumber: sanitizeStr(docForm.docNumber, 100),
              docType: docForm.docType,
              partnerId: sanitizeStr(docForm.partnerId || 'manual', 128),
              partnerName: sanitizeStr(docForm.partnerName, 200),
              parentMouId: sanitizeOptStr(docForm.parentMouId, 128),
              scope: sanitizeOptStr(docForm.scope, 1000),
              signedDate: sanitizeStr(docForm.signedDate, 32),
              validUntil: sanitizeStr(docForm.validUntil, 32),
              pic: sanitizeOptStr(docForm.pic, 120),
              fileUrl: sanitizeOptStr(docForm.fileUrl, 512),
              status: docForm.status,
            }, `Menambahkan ${docForm.docType} ${docForm.docNumber}`);
            setModalKind(null);
            showToast('Dokumen kerja sama ditambahkan.');
            await loadAll();
          }}
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value as CooperationDocument['docType'] })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
            <option value="MoU">MoU</option>
            <option value="MoA">MoA</option>
            <option value="IA">IA</option>
          </select>
          <input required placeholder="Nomor Dokumen" value={docForm.docNumber} onChange={(e) => setDocForm({ ...docForm, docNumber: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Nama Mitra" value={docForm.partnerName} onChange={(e) => setDocForm({ ...docForm, partnerName: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="date" required value={docForm.signedDate} onChange={(e) => setDocForm({ ...docForm, signedDate: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="date" required value={docForm.validUntil} onChange={(e) => setDocForm({ ...docForm, validUntil: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <select value={docForm.status} onChange={(e) => setDocForm({ ...docForm, status: e.target.value as CooperationDocument['status'] })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
            <option value="Aktif">Aktif</option>
            <option value="Akan Berakhir">Akan Berakhir</option>
            <option value="Berakhir">Berakhir</option>
            <option value="Draft">Draft</option>
          </select>
          <input placeholder="PIC" value={docForm.pic} onChange={(e) => setDocForm({ ...docForm, pic: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="col-span-2 flex items-center gap-2">
            <input placeholder="URL File Dokumen" value={docForm.fileUrl} onChange={(e) => setDocForm({ ...docForm, fileUrl: e.target.value })} className="flex-1 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#EAE6F0] bg-[#F8F7FB] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? '...' : 'Upload'}</span>
              <input type="file" className="hidden" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setUploading(true);
                try {
                  const up = await uploadProdiFile('kerjasama', f);
                  setDocForm((p) => ({ ...p, fileUrl: up.fileUrl }));
                } finally {
                  setUploading(false);
                }
              }} />
            </label>
          </div>
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Dokumen</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'impl'} title="Catat Implementasi Kerja Sama" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('cooperationImplementations', generateSafeId('impl'), {
              activityName: sanitizeStr(implForm.activityName, 240),
              activityType: sanitizeStr(implForm.activityType, 80),
              partnerName: sanitizeStr(implForm.partnerName, 200),
              cooperationDocId: sanitizeOptStr(implForm.cooperationDocId, 128),
              date: sanitizeStr(implForm.date, 32),
              participants: sanitizeOptStr(implForm.participants, 300),
              pic: sanitizeStr(implForm.pic, 120),
              result: sanitizeOptStr(implForm.result, 2000),
              benefits: sanitizeOptStr(implForm.benefits, 2000),
              obstacles: sanitizeOptStr(implForm.obstacles, 1500),
              followUp: sanitizeOptStr(implForm.followUp, 1500),
            }, `Mencatat implementasi kerja sama ${implForm.activityName}`);
            setModalKind(null);
            showToast('Implementasi dicatat.');
            await loadAll();
          }}
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <input required placeholder="Nama Kegiatan" value={implForm.activityName} onChange={(e) => setImplForm({ ...implForm, activityName: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <select value={implForm.activityType} onChange={(e) => setImplForm({ ...implForm, activityType: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
            {COOPERATION_IMPL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <input required placeholder="Nama Mitra" value={implForm.partnerName} onChange={(e) => setImplForm({ ...implForm, partnerName: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="date" required value={implForm.date} onChange={(e) => setImplForm({ ...implForm, date: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="PIC" value={implForm.pic} onChange={(e) => setImplForm({ ...implForm, pic: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <textarea rows={2} placeholder="Hasil & Manfaat" value={implForm.result} onChange={(e) => setImplForm({ ...implForm, result: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Implementasi</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'surveyConfig'} title="Buat Konfigurasi Survei Kepuasan Mitra" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('satisfactionSurveys', generateSafeId('srv'), {
              title: sanitizeStr(surveyForm.title, 200),
              year: Number(surveyForm.year) || new Date().getFullYear(),
              likertScaleMax: Number(surveyForm.likertScaleMax) || 5,
              isActive: Boolean(surveyForm.isActive),
              description: sanitizeOptStr(surveyForm.description, 1000),
            }, `Membuat survei kepuasan mitra ${surveyForm.title}`);
            setModalKind(null);
            showToast('Survei dibuat.');
            await loadAll();
          }}
          className="space-y-3 text-xs"
        >
          <input required value={surveyForm.title} onChange={(e) => setSurveyForm({ ...surveyForm, title: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" value={surveyForm.year} onChange={(e) => setSurveyForm({ ...surveyForm, year: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <select value={surveyForm.likertScaleMax} onChange={(e) => setSurveyForm({ ...surveyForm, likertScaleMax: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value={4}>Skala Likert 1–4</option>
              <option value={5}>Skala Likert 1–5</option>
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Aktifkan Survei</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'surveyFill'} title="Formulir Responden Survei Kepuasan Mitra" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const vals = Object.values(respForm.scores);
            const avg = vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : 0;
            await createProdiDoc('surveyResponses', generateSafeId('sresp'), {
              surveyId: respForm.surveyId,
              respondentName: sanitizeStr(respForm.respondentName, 120),
              partnerName: sanitizeStr(respForm.partnerName, 200),
              scores: respForm.scores,
              averageScore: avg,
              feedback: sanitizeOptStr(respForm.feedback, 2000),
            }, `Menginput jawaban survei kepuasan dari ${respForm.partnerName}`);
            setModalKind(null);
            showToast('Jawaban responden tersimpan.');
            await loadAll();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Nama Responden" value={respForm.respondentName} onChange={(e) => setRespForm({ ...respForm, respondentName: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <input required placeholder="Instansi Mitra" value={respForm.partnerName} onChange={(e) => setRespForm({ ...respForm, partnerName: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto border border-[#EAE6F0] rounded-lg p-3">
            {SURVEY_ASPECTS.map((asp) => (
              <div key={asp.key} className="flex items-center justify-between gap-2">
                <span>{asp.label}</span>
                <select
                  value={respForm.scores[asp.key] || 4}
                  onChange={(e) =>
                    setRespForm({
                      ...respForm,
                      scores: { ...respForm.scores, [asp.key]: Number(e.target.value) },
                    })
                  }
                  className="px-2 py-1 border border-[#EAE6F0] rounded"
                >
                  {Array.from({ length: activeSurvey?.likertScaleMax || 5 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <textarea rows={2} placeholder="Kritik & Saran Mitra" value={respForm.feedback} onChange={(e) => setRespForm({ ...respForm, feedback: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Kirim Jawaban Survei</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'coopEval'} title="Evaluasi Kerja Sama" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('cooperationEvaluations', generateSafeId('ceval'), {
              partnerName: sanitizeStr(evalForm.partnerName, 200),
              effectiveness: sanitizeStr(evalForm.effectiveness, 80),
              benefits: sanitizeOptStr(evalForm.benefits, 1500),
              issues: sanitizeOptStr(evalForm.issues, 1500),
              surveyScore: Number(evalForm.surveyScore) || 0,
              recommendation: sanitizeOptStr(evalForm.recommendation, 1500),
              renewalStatus: sanitizeStr(evalForm.renewalStatus, 64),
              followUp: sanitizeOptStr(evalForm.followUp, 1500),
            }, `Menambahkan evaluasi kerja sama ${evalForm.partnerName}`);
            setModalKind(null);
            showToast('Evaluasi disimpan.');
            await loadAll();
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Nama Mitra" value={evalForm.partnerName} onChange={(e) => setEvalForm({ ...evalForm, partnerName: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Efektivitas" value={evalForm.effectiveness} onChange={(e) => setEvalForm({ ...evalForm, effectiveness: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <select value={evalForm.renewalStatus} onChange={(e) => setEvalForm({ ...evalForm, renewalStatus: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value="Layak Diperpanjang">Layak Diperpanjang</option>
              <option value="Perlu Penyesuaian">Perlu Penyesuaian</option>
              <option value="Tidak Diperpanjang">Tidak Diperpanjang</option>
            </select>
          </div>
          <textarea rows={2} placeholder="Rekomendasi & Tindak Lanjut" value={evalForm.recommendation} onChange={(e) => setEvalForm({ ...evalForm, recommendation: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Evaluasi</button>
        </form>
      </Modal>
    </div>
  );
}
