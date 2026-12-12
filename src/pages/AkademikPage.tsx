import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Edit2, Plus, Trash2, Upload } from 'lucide-react';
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
import {
  ACADEMIC_CALENDAR_TYPES,
  type AcademicCalendarItem,
  type AcademicEvaluationItem,
  type CourseItem,
  type CplItem,
  type CpmkItem,
  type CurriculumItem,
  type LectureMonitoringItem,
  type PblActivity,
  RPS_STATUSES,
  type RpsItem,
  type RpsStatus,
} from '../types/prodi';
import {
  LoadingSkeleton,
  Modal,
  StatusText,
  getToneForStatus,
} from '../components/ui/DataControls';

type AcademicTab = 'kurikulum' | 'rps' | 'kalender' | 'pbl' | 'perkuliahan' | 'evaluasi';

export function AkademikPage() {
  const {
    isActiveStaff,
    canEdit,
    isAdminOrLeader,
    activeAcademicYear,
    activeReportingPeriod,
    periodSource,
    refreshCoreData,
  } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = (searchParams.get('tab') as AcademicTab) || 'kurikulum';

  const [loading, setLoading] = useState(true);
  const [curricula, setCurricula] = useState<CurriculumItem[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [cpls, setCpls] = useState<CplItem[]>([]);
  const [cpmks, setCpmks] = useState<CpmkItem[]>([]);
  const [rpsList, setRpsList] = useState<RpsItem[]>([]);
  const [calendars, setCalendars] = useState<AcademicCalendarItem[]>([]);
  const [pbls, setPbls] = useState<PblActivity[]>([]);
  const [monitorings, setMonitorings] = useState<LectureMonitoringItem[]>([]);
  const [evaluations, setEvaluations] = useState<AcademicEvaluationItem[]>([]);

  const [modalKind, setModalKind] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Forms
  const [currForm, setCurrForm] = useState({ name: '', year: '2025', status: 'Aktif' as CurriculumItem['status'], totalCredits: 108, graduateProfile: '', notes: '' });
  const [courseForm, setCourseForm] = useState({ curriculumId: '', code: '', name: '', credits: 2, theoryCredits: 1, practiceCredits: 1, semester: 1, lecturerName: '', cplCodesText: '' });
  const [cplForm, setCplForm] = useState({ code: '', category: 'Keterampilan Khusus', description: '' });
  const [cpmkForm, setCpmkForm] = useState({ courseCode: '', cplCode: '', code: '', description: '', subCpmk: '' });
  const [rpsForm, setRpsForm] = useState({ courseCode: '', courseName: '', credits: 2, semester: 1, lecturer: '', cpl: '', cpmk: '', learningMethod: '', materials: '', assessment: '', references: '', fileUrl: '', status: 'Draft' as RpsStatus });
  const [calForm, setCalForm] = useState({ academicYear: '2025/2026', semester: 'Genap', activityType: ACADEMIC_CALENDAR_TYPES[0] as string, title: '', startDate: '', endDate: '', notes: '' });
  const [pblForm, setPblForm] = useState({ theme: '', caseTitle: '', learningObjective: '', courseName: '', semester: 2, scheduleDate: '', facilitator: '', studentGroup: '', participantsCount: 20, resultSummary: '', evaluation: '', obstacles: '', documentationUrl: '', status: 'Terjadwal' });
  const [monForm, setMonForm] = useState({ courseName: '', lecturerName: '', semester: 2, plannedMeetings: 16, completedMeetings: 0, topicSummary: '', obstacles: '', evaluation: '' });
  const [evalForm, setEvalForm] = useState({ aspect: 'Kurikulum', period: 'Semester Genap 2025/2026', resultSummary: '', recommendation: '', pic: '', followUp: '', status: 'Proses' });

  const loadAll = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [cu, co, cp, cm, rp, ca, pb, mo, ev] = await Promise.all([
        listProdiCollection<CurriculumItem>('curricula'),
        listProdiCollection<CourseItem>('courses'),
        listProdiCollection<CplItem>('cpl'),
        listProdiCollection<CpmkItem>('cpmk'),
        listProdiCollection<RpsItem>('rps'),
        listProdiCollection<AcademicCalendarItem>('academicCalendars'),
        listProdiCollection<PblActivity>('pblActivities'),
        listProdiCollection<LectureMonitoringItem>('lectureMonitoring'),
        listProdiCollection<AcademicEvaluationItem>('academicEvaluations'),
      ]);
      setCurricula(cu);
      setCourses(co);
      setCpls(cp);
      setCpmks(cm);
      setRpsList(rp);
      setCalendars(ca);
      setPbls(pb);
      setMonitorings(mo);
      setEvaluations(ev);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isActiveStaff]);

  const rpsSummary = useMemo(() => {
    return RPS_STATUSES.map((st) => ({
      status: st,
      jumlah: rpsList.filter((r) => r.status === st).length,
    }));
  }, [rpsList]);

  const sksDistribution = useMemo(() => {
    return [1, 2, 3, 4, 5, 6].map((sem) => ({
      semester: `Sem ${sem}`,
      sks: courses.filter((c) => c.semester === sem).reduce((s, c) => s + (c.credits || 0), 0),
    }));
  }, [courses]);

  const toggleCourseCpl = async (course: CourseItem, cplCode: string) => {
    if (!canEdit) return;
    const current = course.cplCodes || [];
    const next = current.includes(cplCode)
      ? current.filter((c) => c !== cplCode)
      : [...current, cplCode].slice(0, 20);
    await updateProdiDoc('courses', course.id, { cplCodes: next }, `Memperbarui pemetaan CPL mata kuliah ${course.code}`);
    await loadAll();
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Manajemen Akademik</h1>
          <p className="text-xs text-[#77727F]">
            Kurikulum, RPS, Kalender Akademik, PBL, Monitoring Perkuliahan & Evaluasi D3 Pengawasan Epidemiologi
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg">
          {[
            { id: 'kurikulum', label: 'Kurikulum & CPL' },
            { id: 'rps', label: 'RPS' },
            { id: 'kalender', label: 'Kalender Akademik' },
            { id: 'pbl', label: 'PBL' },
            { id: 'perkuliahan', label: 'Monitoring Perkuliahan' },
            { id: 'evaluasi', label: 'Evaluasi & Laporan' },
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

      {/* TAB 1: KURIKULUM & CPL */}
      {tab === 'kurikulum' && (
        <div className="space-y-5">
          {/* Curricula & SKS Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#302B3A]">Daftar Kurikulum ({curricula.length})</h2>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setCurrForm({ name: '', year: '2025', status: 'Aktif', totalCredits: 108, graduateProfile: '', notes: '' });
                      setModalKind('curriculum');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Kurikulum
                  </button>
                )}
              </div>
              {curricula.length === 0 ? (
                <p className="text-xs text-[#77727F] py-6 text-center bg-[#F8F7FB] rounded-lg">Belum ada data kurikulum.</p>
              ) : (
                <div className="divide-y divide-[#EAE6F0] text-xs">
                  {curricula.map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#302B3A]">{c.name} ({c.year})</p>
                        <p className="text-[#77727F]">Total SKS: {c.totalCredits} SKS</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusText label={c.status} tone={getToneForStatus(c.status)} />
                        {isAdminOrLeader && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteProdiDoc('curricula', c.id);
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

            <div className="bg-white border border-[#EAE6F0] rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[#302B3A] mb-3">Distribusi SKS per Semester</h2>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={sksDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
                  <XAxis dataKey="semester" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="sks" fill="#8E58B8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Mata Kuliah & CPL */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#302B3A]">Mata Kuliah ({courses.length})</h2>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setCourseForm({ curriculumId: curricula[0]?.id || 'kurikulum-aktif', code: '', name: '', credits: 2, theoryCredits: 1, practiceCredits: 1, semester: 1, lecturerName: '', cplCodesText: '' });
                      setModalKind('course');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Mata Kuliah
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#EAE6F0] text-xs">
                {courses.length === 0 ? (
                  <p className="text-center text-[#77727F] py-6">Belum ada mata kuliah.</p>
                ) : (
                  courses.map((mk) => (
                    <div key={mk.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#302B3A]">
                          <span className="font-mono text-[#524187]">{mk.code}</span> — {mk.name}
                        </p>
                        <p className="text-[#77727F]">
                          Sem {mk.semester} · {mk.credits} SKS · {mk.lecturerName || 'Dosen belum diatur'}
                        </p>
                      </div>
                      {isAdminOrLeader && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProdiDoc('courses', mk.id);
                            await loadAll();
                          }}
                          className="p-1 text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#302B3A]">Capaian Pembelajaran Lulusan (CPL: {cpls.length})</h2>
                {canEdit && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCplForm({ code: '', category: 'Keterampilan Khusus', description: '' });
                        setModalKind('cpl');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> CPL
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCpmkForm({ courseCode: courses[0]?.code || '', cplCode: cpls[0]?.code || '', code: '', description: '', subCpmk: '' });
                        setModalKind('cpmk');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#EAE6F0] text-xs font-medium text-[#524187] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> CPMK
                    </button>
                  </div>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#EAE6F0] text-xs">
                {cpls.length === 0 ? (
                  <p className="text-center text-[#77727F] py-6">Belum ada CPL.</p>
                ) : (
                  cpls.map((cp) => (
                    <div key={cp.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#524187]">
                          {cp.code} · <span className="font-normal text-[#77727F]">{cp.category}</span>
                        </p>
                        <p className="text-[#302B3A] mt-0.5">{cp.description}</p>
                      </div>
                      {isAdminOrLeader && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProdiDoc('cpl', cp.id);
                            await loadAll();
                          }}
                          className="p-1 text-red-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Matriks Pemetaan CPL x Mata Kuliah */}
          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#302B3A]">
              Matriks Pemetaan CPL terhadap Mata Kuliah
            </h2>
            {courses.length === 0 || cpls.length === 0 ? (
              <p className="text-xs text-[#77727F] py-6 text-center bg-[#F8F7FB] rounded-lg">
                Tambahkan Mata Kuliah dan CPL terlebih dahulu untuk mengaktifkan matriks pemetaan interaktif.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0]">
                      <th className="py-2.5 px-3 text-left font-semibold text-[#77727F]">Mata Kuliah</th>
                      {cpls.map((cp) => (
                        <th key={cp.id} className="py-2.5 px-2 text-center font-mono text-[#524187]">
                          {cp.code}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE6F0]">
                    {courses.map((mk) => (
                      <tr key={mk.id}>
                        <td className="py-2 px-3 font-medium text-[#302B3A]">
                          {mk.code} — {mk.name}
                        </td>
                        {cpls.map((cp) => {
                          const checked = (mk.cplCodes || []).includes(cp.code);
                          return (
                            <td key={cp.id} className="py-2 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!canEdit}
                                onChange={() => void toggleCourseCpl(mk, cp.code)}
                                className="accent-[#524187] cursor-pointer"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* CPMK List */}
          {cpmks.length > 0 && (
            <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-2">
              <h2 className="text-sm font-semibold text-[#302B3A]">Daftar CPMK & Sub-CPMK ({cpmks.length})</h2>
              <div className="divide-y divide-[#EAE6F0] text-xs">
                {cpmks.map((m) => (
                  <div key={m.id} className="py-2 flex justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#302B3A]">
                        {m.code} ({m.courseCode} · {m.cplCode})
                      </p>
                      <p className="text-[#77727F]">{m.description}</p>
                      {m.subCpmk && <p className="text-[11px] text-[#524187] mt-0.5">Sub-CPMK: {m.subCpmk}</p>}
                    </div>
                    {isAdminOrLeader && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteProdiDoc('cpmk', m.id);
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
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RPS */}
      {tab === 'rps' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {rpsSummary.map((s) => (
              <div key={s.status} className="bg-white border border-[#EAE6F0] rounded-xl p-3.5">
                <p className="text-[11px] text-[#77727F]">{s.status}</p>
                <p className="text-xl font-bold text-[#524187] mt-1 tabular-nums">{s.jumlah}</p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#302B3A]">Daftar RPS Mata Kuliah ({rpsList.length})</h2>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setRpsForm({ courseCode: '', courseName: '', credits: 2, semester: 1, lecturer: '', cpl: '', cpmk: '', learningMethod: '', materials: '', assessment: '', references: '', fileUrl: '', status: 'Draft' });
                    setModalKind('rps');
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah RPS
                </button>
              )}
            </div>

            {rpsList.length === 0 ? (
              <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada RPS terdaftar.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                      <th className="py-2.5 px-3">Kode</th>
                      <th className="py-2.5 px-3">Mata Kuliah</th>
                      <th className="py-2.5 px-3">Sem / SKS</th>
                      <th className="py-2.5 px-3">Dosen Pengampu</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE6F0]">
                    {rpsList.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 px-3 font-mono text-[#524187]">{r.courseCode}</td>
                        <td className="py-2.5 px-3 font-medium">{r.courseName}</td>
                        <td className="py-2.5 px-3 tabular-nums">Sem {r.semester} · {r.credits} SKS</td>
                        <td className="py-2.5 px-3">{r.lecturer}</td>
                        <td className="py-2.5 px-3">
                          <StatusText label={r.status} tone={getToneForStatus(r.status)} />
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {r.fileUrl && (
                            <a href={r.fileUrl} target="_blank" rel="noreferrer" className="text-[#8E58B8] mr-2 hover:underline">
                              File
                            </a>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(r.id);
                                setRpsForm({
                                  courseCode: r.courseCode,
                                  courseName: r.courseName,
                                  credits: r.credits,
                                  semester: r.semester,
                                  lecturer: r.lecturer,
                                  cpl: r.cpl || '',
                                  cpmk: r.cpmk || '',
                                  learningMethod: r.learningMethod || '',
                                  materials: r.materials || '',
                                  assessment: r.assessment || '',
                                  references: r.references || '',
                                  fileUrl: r.fileUrl || '',
                                  status: r.status,
                                });
                                setModalKind('rps');
                              }}
                              className="p-1 text-[#302B3A] cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isAdminOrLeader && (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteProdiDoc('rps', r.id);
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
        </div>
      )}

      {/* TAB 3: KALENDER AKADEMIK */}
      {tab === 'kalender' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#302B3A]">Kalender Akademik ({calendars.length})</h2>
              <p className="text-[11px] text-[#77727F] mt-0.5">
                T.A &amp; Semester aktif saat ini:{' '}
                <strong className="text-[#524187]">
                  T.A {activeAcademicYear} · {activeReportingPeriod}
                </strong>{' '}
                ({periodSource === 'kalender' ? 'otomatis dari jadwal aktif hari ini' : 'pengaturan manual'})
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setCalForm({
                    academicYear: activeAcademicYear || '2025/2026',
                    semester: activeReportingPeriod.toLowerCase().includes('ganjil') ? 'Ganjil' : 'Genap',
                    activityType: ACADEMIC_CALENDAR_TYPES[0],
                    title: '',
                    startDate: '',
                    endDate: '',
                    notes: '',
                  });
                  setModalKind('calendar');
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer w-fit"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Jadwal Akademik
              </button>
            )}
          </div>
          {calendars.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada jadwal kalender akademik.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {calendars.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#302B3A]">{c.title}</p>
                    <p className="text-[#77727F] mt-0.5">
                      {c.activityType} · T.A {c.academicYear} ({c.semester}) · {c.startDate} s.d. {c.endDate}
                    </p>
                  </div>
                  {isAdminOrLeader && (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteProdiDoc('academicCalendars', c.id);
                        await Promise.all([loadAll(), refreshCoreData()]);
                      }}
                      className="p-1.5 text-red-600 cursor-pointer"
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

      {/* TAB 4: PBL */}
      {tab === 'pbl' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#302B3A]">Pelaksanaan Problem Based Learning (PBL: {pbls.length})</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  exportToExcel(
                    pbls.map((p) => ({
                      Tema: p.theme,
                      Kasus: p.caseTitle || '-',
                      MataKuliah: p.courseName,
                      Semester: p.semester,
                      Jadwal: p.scheduleDate,
                      Fasilitator: p.facilitator,
                      Kelompok: p.studentGroup || '-',
                      Peserta: p.participantsCount ?? 0,
                      Status: p.status,
                    })),
                    'Laporan PBL',
                    'laporan-pbl-d3-epidemiologi.xlsx'
                  )
                }
                className="px-3 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium cursor-pointer"
              >
                Export Laporan PBL
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setPblForm({ theme: '', caseTitle: '', learningObjective: '', courseName: '', semester: 2, scheduleDate: '', facilitator: '', studentGroup: '', participantsCount: 20, resultSummary: '', evaluation: '', obstacles: '', documentationUrl: '', status: 'Terjadwal' });
                    setModalKind('pbl');
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah PBL
                </button>
              )}
            </div>
          </div>
          {pbls.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada kegiatan PBL tercatat.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {pbls.map((p) => (
                <div key={p.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#302B3A]">{p.theme}</p>
                    <p className="text-[#77727F] mt-0.5">
                      {p.courseName} (Sem {p.semester}) · Jadwal: {p.scheduleDate} · Fasilitator: {p.facilitator}
                    </p>
                    {p.resultSummary && <p className="text-[#302B3A] mt-1">Hasil: {p.resultSummary}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText label={p.status} tone={getToneForStatus(p.status)} />
                    {isAdminOrLeader && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteProdiDoc('pblActivities', p.id);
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

      {/* TAB 5: MONITORING PERKULIAHAN */}
      {tab === 'perkuliahan' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#302B3A]">Monitoring Keterlaksanaan Perkuliahan ({monitorings.length})</h2>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setMonForm({ courseName: '', lecturerName: '', semester: 2, plannedMeetings: 16, completedMeetings: 0, topicSummary: '', obstacles: '', evaluation: '' });
                  setModalKind('monitoring');
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Catat Monitoring
              </button>
            )}
          </div>
          {monitorings.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada data monitoring perkuliahan.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                    <th className="py-2.5 px-3">Mata Kuliah</th>
                    <th className="py-2.5 px-3">Dosen</th>
                    <th className="py-2.5 px-3 text-right">Rencana</th>
                    <th className="py-2.5 px-3 text-right">Terlaksana</th>
                    <th className="py-2.5 px-3 text-right">Persentase</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6F0]">
                  {monitorings.map((m) => {
                    const pct = m.plannedMeetings > 0 ? Math.round((m.completedMeetings / m.plannedMeetings) * 100) : 0;
                    return (
                      <tr key={m.id}>
                        <td className="py-2.5 px-3 font-medium">{m.courseName}</td>
                        <td className="py-2.5 px-3">{m.lecturerName}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">{m.plannedMeetings}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">{m.completedMeetings}</td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{pct}%</td>
                        <td className="py-2.5 px-3 text-right">
                          {isAdminOrLeader && (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteProdiDoc('lectureMonitoring', m.id);
                                await loadAll();
                              }}
                              className="p-1 text-red-600 cursor-pointer"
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
          )}
        </div>
      )}

      {/* TAB 6: EVALUASI & LAPORAN AKADEMIK */}
      {tab === 'evaluasi' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#302B3A]">Evaluasi Akademik ({evaluations.length})</h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportToExcel(
                      [
                        { Ringkasan: 'Kurikulum', Jumlah: curricula.length },
                        { Ringkasan: 'Mata Kuliah', Jumlah: courses.length },
                        { Ringkasan: 'RPS Terdaftar', Jumlah: rpsList.length },
                        { Ringkasan: 'RPS Berlaku/Disetujui', Jumlah: rpsList.filter((r) => r.status === 'Berlaku' || r.status === 'Disetujui').length },
                        { Ringkasan: 'Kalender Akademik', Jumlah: calendars.length },
                        { Ringkasan: 'Kegiatan PBL', Jumlah: pbls.length },
                        { Ringkasan: 'Monitoring Perkuliahan', Jumlah: monitorings.length },
                        { Ringkasan: 'Evaluasi Akademik', Jumlah: evaluations.length },
                      ],
                      'Rekap Akademik',
                      'laporan-akademik-d3-epidemiologi.xlsx'
                    )
                  }
                  className="px-3 py-2 rounded-lg border border-[#EAE6F0] text-xs font-medium cursor-pointer"
                >
                  Export Laporan Akademik Excel
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEvalForm({ aspect: 'Kurikulum', period: 'Semester Genap 2025/2026', resultSummary: '', recommendation: '', pic: '', followUp: '', status: 'Proses' });
                      setModalKind('evaluation');
                    }}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Evaluasi
                  </button>
                )}
              </div>
            </div>

            {evaluations.length === 0 ? (
              <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada catatan evaluasi akademik.</p>
            ) : (
              <div className="divide-y divide-[#EAE6F0] text-xs">
                {evaluations.map((ev) => (
                  <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#302B3A]">{ev.aspect} · {ev.period}</p>
                      <p className="text-[#302B3A] mt-0.5">{ev.resultSummary}</p>
                      {ev.recommendation && <p className="text-[#77727F] mt-0.5">Rekomendasi: {ev.recommendation}</p>}
                      <p className="text-[11px] text-[#77727F] mt-0.5">PIC: {ev.pic}</p>
                    </div>
                    <StatusText label={ev.status} tone={getToneForStatus(ev.status)} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal open={modalKind === 'curriculum'} title="Tambah Kurikulum" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('curricula', generateSafeId('cur'), {
              name: sanitizeStr(currForm.name, 200),
              year: sanitizeStr(currForm.year, 32),
              status: currForm.status,
              totalCredits: Number(currForm.totalCredits) || 108,
              graduateProfile: sanitizeOptStr(currForm.graduateProfile, 2000),
              notes: sanitizeOptStr(currForm.notes, 2000),
            }, `Menambahkan kurikulum ${currForm.name}`);
            setModalKind(null);
            showToast('Kurikulum ditambahkan.');
            await loadAll();
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Nama Kurikulum (mis. Kurikulum D3 Epidemiologi 2025)" value={currForm.name} onChange={(e) => setCurrForm({ ...currForm, name: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="grid grid-cols-3 gap-3">
            <input required placeholder="Tahun" value={currForm.year} onChange={(e) => setCurrForm({ ...currForm, year: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <input type="number" placeholder="Total SKS" value={currForm.totalCredits} onChange={(e) => setCurrForm({ ...currForm, totalCredits: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <select value={currForm.status} onChange={(e) => setCurrForm({ ...currForm, status: e.target.value as CurriculumItem['status'] })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value="Aktif">Aktif</option>
              <option value="Draft">Draft</option>
              <option value="Arsip">Arsip</option>
            </select>
          </div>
          <textarea rows={2} placeholder="Profil lulusan kurikulum" value={currForm.graduateProfile} onChange={(e) => setCurrForm({ ...currForm, graduateProfile: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'course'} title="Tambah Mata Kuliah" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('courses', generateSafeId('mk'), {
              curriculumId: sanitizeStr(courseForm.curriculumId || 'kurikulum-aktif', 128),
              code: sanitizeStr(courseForm.code, 40),
              name: sanitizeStr(courseForm.name, 200),
              credits: Number(courseForm.credits) || 2,
              theoryCredits: Number(courseForm.theoryCredits) || 0,
              practiceCredits: Number(courseForm.practiceCredits) || 0,
              semester: Number(courseForm.semester) || 1,
              lecturerName: sanitizeOptStr(courseForm.lecturerName, 160),
              cplCodes: courseForm.cplCodesText.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20),
            }, `Menambahkan mata kuliah ${courseForm.code}`);
            setModalKind(null);
            showToast('Mata kuliah ditambahkan.');
            await loadAll();
          }}
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <input required placeholder="Kode MK (mis. EPI201)" value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="number" min={1} max={6} placeholder="Semester" value={courseForm.semester} onChange={(e) => setCourseForm({ ...courseForm, semester: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Nama Mata Kuliah" value={courseForm.name} onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="number" min={1} placeholder="Total SKS" value={courseForm.credits} onChange={(e) => setCourseForm({ ...courseForm, credits: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input placeholder="Dosen Pengampu" value={courseForm.lecturerName} onChange={(e) => setCourseForm({ ...courseForm, lecturerName: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Mata Kuliah</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'cpl'} title="Tambah CPL" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('cpl', generateSafeId('cpl'), {
              code: sanitizeStr(cplForm.code, 32),
              category: sanitizeStr(cplForm.category, 64),
              description: sanitizeStr(cplForm.description, 2000),
            }, `Menambahkan ${cplForm.code}`);
            setModalKind(null);
            showToast('CPL ditambahkan.');
            await loadAll();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Kode (CPL-01)" value={cplForm.code} onChange={(e) => setCplForm({ ...cplForm, code: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <select value={cplForm.category} onChange={(e) => setCplForm({ ...cplForm, category: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value="Sikap">Sikap</option>
              <option value="Pengetahuan">Pengetahuan</option>
              <option value="Keterampilan Umum">Keterampilan Umum</option>
              <option value="Keterampilan Khusus">Keterampilan Khusus</option>
            </select>
          </div>
          <textarea required rows={3} placeholder="Rumusan CPL" value={cplForm.description} onChange={(e) => setCplForm({ ...cplForm, description: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan CPL</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'cpmk'} title="Tambah CPMK & Sub-CPMK" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('cpmk', generateSafeId('cpmk'), {
              courseCode: sanitizeStr(cpmkForm.courseCode, 40),
              cplCode: sanitizeStr(cpmkForm.cplCode, 32),
              code: sanitizeStr(cpmkForm.code, 40),
              description: sanitizeStr(cpmkForm.description, 2000),
              subCpmk: sanitizeOptStr(cpmkForm.subCpmk, 2000),
            }, `Menambahkan CPMK ${cpmkForm.code}`);
            setModalKind(null);
            showToast('CPMK ditambahkan.');
            await loadAll();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-3 gap-3">
            <input required placeholder="Kode MK" value={cpmkForm.courseCode} onChange={(e) => setCpmkForm({ ...cpmkForm, courseCode: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <input required placeholder="Kode CPL" value={cpmkForm.cplCode} onChange={(e) => setCpmkForm({ ...cpmkForm, cplCode: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <input required placeholder="Kode CPMK" value={cpmkForm.code} onChange={(e) => setCpmkForm({ ...cpmkForm, code: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <textarea required rows={2} placeholder="Deskripsi CPMK" value={cpmkForm.description} onChange={(e) => setCpmkForm({ ...cpmkForm, description: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <textarea rows={2} placeholder="Sub-CPMK (opsional)" value={cpmkForm.subCpmk} onChange={(e) => setCpmkForm({ ...cpmkForm, subCpmk: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan CPMK</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'rps'} title={editingId ? 'Edit RPS Mata Kuliah' : 'Tambah RPS Mata Kuliah'} onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const payload = {
              courseCode: sanitizeStr(rpsForm.courseCode, 40),
              courseName: sanitizeStr(rpsForm.courseName, 200),
              credits: Number(rpsForm.credits) || 2,
              semester: Number(rpsForm.semester) || 1,
              lecturer: sanitizeStr(rpsForm.lecturer, 120),
              cpl: sanitizeOptStr(rpsForm.cpl, 1000),
              cpmk: sanitizeOptStr(rpsForm.cpmk, 1500),
              learningMethod: sanitizeOptStr(rpsForm.learningMethod, 1000),
              materials: sanitizeOptStr(rpsForm.materials, 2000),
              assessment: sanitizeOptStr(rpsForm.assessment, 1500),
              references: sanitizeOptStr(rpsForm.references, 2000),
              fileUrl: sanitizeOptStr(rpsForm.fileUrl, 512),
              status: rpsForm.status,
            };
            if (editingId) {
              await updateProdiDoc('rps', editingId, payload, `Memperbarui RPS ${payload.courseCode}`);
            } else {
              await createProdiDoc('rps', generateSafeId('rps'), payload, `Menambahkan RPS ${payload.courseCode}`);
            }
            setModalKind(null);
            showToast('RPS berhasil disimpan.');
            await loadAll();
          }}
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <input required placeholder="Kode MK" value={rpsForm.courseCode} onChange={(e) => setRpsForm({ ...rpsForm, courseCode: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Nama Mata Kuliah" value={rpsForm.courseName} onChange={(e) => setRpsForm({ ...rpsForm, courseName: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="number" placeholder="SKS" value={rpsForm.credits} onChange={(e) => setRpsForm({ ...rpsForm, credits: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="number" placeholder="Semester" value={rpsForm.semester} onChange={(e) => setRpsForm({ ...rpsForm, semester: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Dosen Pengampu" value={rpsForm.lecturer} onChange={(e) => setRpsForm({ ...rpsForm, lecturer: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <select value={rpsForm.status} onChange={(e) => setRpsForm({ ...rpsForm, status: e.target.value as RpsStatus })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
            {RPS_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <textarea rows={2} placeholder="Metode Pembelajaran & Penilaian" value={rpsForm.learningMethod} onChange={(e) => setRpsForm({ ...rpsForm, learningMethod: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <textarea rows={2} placeholder="Materi & Referensi" value={rpsForm.materials} onChange={(e) => setRpsForm({ ...rpsForm, materials: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="col-span-2 flex items-center gap-2">
            <input placeholder="URL Dokumen RPS" value={rpsForm.fileUrl} onChange={(e) => setRpsForm({ ...rpsForm, fileUrl: e.target.value })} className="flex-1 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#EAE6F0] bg-[#F8F7FB] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Mengunggah...' : 'Upload'}</span>
              <input
                type="file"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  try {
                    const up = await uploadProdiFile('rps', file);
                    setRpsForm((p) => ({ ...p, fileUrl: up.fileUrl }));
                  } finally {
                    setUploading(false);
                  }
                }}
              />
            </label>
          </div>
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan RPS</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'calendar'} title="Tambah Jadwal Kalender Akademik" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('academicCalendars', generateSafeId('cal'), {
              academicYear: sanitizeStr(calForm.academicYear, 32),
              semester: sanitizeStr(calForm.semester, 32),
              activityType: sanitizeStr(calForm.activityType, 80),
              title: sanitizeStr(calForm.title, 200),
              startDate: sanitizeStr(calForm.startDate, 32),
              endDate: sanitizeStr(calForm.endDate, 32),
              notes: sanitizeOptStr(calForm.notes, 1000),
            }, `Menambahkan kalender akademik ${calForm.title}`);
            setModalKind(null);
            showToast('Kalender akademik ditambahkan dan periode aktif disinkronkan.');
            await Promise.all([loadAll(), refreshCoreData()]);
          }}
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <input required placeholder="Nama Kegiatan Akademik" value={calForm.title} onChange={(e) => setCalForm({ ...calForm, title: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <select value={calForm.activityType} onChange={(e) => setCalForm({ ...calForm, activityType: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg">
            {ACADEMIC_CALENDAR_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input required placeholder="Tahun Akademik (misal: 2026/2027)" value={calForm.academicYear} onChange={(e) => setCalForm({ ...calForm, academicYear: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <select value={calForm.semester} onChange={(e) => setCalForm({ ...calForm, semester: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg bg-white">
            <option value="Ganjil">Semester Ganjil</option>
            <option value="Genap">Semester Genap</option>
            <option value="Pendek">Semester Pendek</option>
          </select>
          <div>
            <label className="block text-[11px] text-[#77727F] mb-1">Tanggal Mulai</label>
            <input type="date" required value={calForm.startDate} onChange={(e) => setCalForm({ ...calForm, startDate: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <div>
            <label className="block text-[11px] text-[#77727F] mb-1">Tanggal Selesai</label>
            <input type="date" required value={calForm.endDate} onChange={(e) => setCalForm({ ...calForm, endDate: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Jadwal</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'pbl'} title="Tambah Kegiatan PBL" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('pblActivities', generateSafeId('pbl'), {
              theme: sanitizeStr(pblForm.theme, 240),
              caseTitle: sanitizeOptStr(pblForm.caseTitle, 240),
              learningObjective: sanitizeOptStr(pblForm.learningObjective, 2000),
              courseName: sanitizeStr(pblForm.courseName, 200),
              semester: Number(pblForm.semester) || 2,
              scheduleDate: sanitizeStr(pblForm.scheduleDate, 32),
              facilitator: sanitizeStr(pblForm.facilitator, 120),
              studentGroup: sanitizeOptStr(pblForm.studentGroup, 120),
              participantsCount: Number(pblForm.participantsCount) || 0,
              resultSummary: sanitizeOptStr(pblForm.resultSummary, 2000),
              evaluation: sanitizeOptStr(pblForm.evaluation, 2000),
              obstacles: sanitizeOptStr(pblForm.obstacles, 1500),
              status: sanitizeStr(pblForm.status, 64),
            }, `Menambahkan PBL ${pblForm.theme}`);
            setModalKind(null);
            showToast('Data PBL ditambahkan.');
            await loadAll();
          }}
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <input required placeholder="Tema PBL" value={pblForm.theme} onChange={(e) => setPblForm({ ...pblForm, theme: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Mata Kuliah" value={pblForm.courseName} onChange={(e) => setPblForm({ ...pblForm, courseName: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Dosen Fasilitator" value={pblForm.facilitator} onChange={(e) => setPblForm({ ...pblForm, facilitator: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="date" required value={pblForm.scheduleDate} onChange={(e) => setPblForm({ ...pblForm, scheduleDate: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <select value={pblForm.status} onChange={(e) => setPblForm({ ...pblForm, status: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
            <option value="Terjadwal">Terjadwal</option>
            <option value="Berlangsung">Berlangsung</option>
            <option value="Selesai">Selesai</option>
          </select>
          <textarea rows={2} placeholder="Kasus & Tujuan Pembelajaran" value={pblForm.learningObjective} onChange={(e) => setPblForm({ ...pblForm, learningObjective: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <textarea rows={2} placeholder="Hasil & Evaluasi" value={pblForm.resultSummary} onChange={(e) => setPblForm({ ...pblForm, resultSummary: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan PBL</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'monitoring'} title="Catat Monitoring Perkuliahan" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('lectureMonitoring', generateSafeId('mon'), {
              courseName: sanitizeStr(monForm.courseName, 200),
              lecturerName: sanitizeStr(monForm.lecturerName, 120),
              semester: Number(monForm.semester) || 2,
              plannedMeetings: Number(monForm.plannedMeetings) || 16,
              completedMeetings: Number(monForm.completedMeetings) || 0,
              topicSummary: sanitizeOptStr(monForm.topicSummary, 2000),
              obstacles: sanitizeOptStr(monForm.obstacles, 1500),
              evaluation: sanitizeOptStr(monForm.evaluation, 1500),
            }, `Mencatat monitoring perkuliahan ${monForm.courseName}`);
            setModalKind(null);
            showToast('Monitoring perkuliahan disimpan.');
            await loadAll();
          }}
          className="grid grid-cols-2 gap-3 text-xs"
        >
          <input required placeholder="Mata Kuliah" value={monForm.courseName} onChange={(e) => setMonForm({ ...monForm, courseName: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input required placeholder="Nama Dosen" value={monForm.lecturerName} onChange={(e) => setMonForm({ ...monForm, lecturerName: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="number" placeholder="Pertemuan Rencana" value={monForm.plannedMeetings} onChange={(e) => setMonForm({ ...monForm, plannedMeetings: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <input type="number" placeholder="Pertemuan Terlaksana" value={monForm.completedMeetings} onChange={(e) => setMonForm({ ...monForm, completedMeetings: Number(e.target.value) })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <textarea rows={2} placeholder="Materi & Evaluasi" value={monForm.topicSummary} onChange={(e) => setMonForm({ ...monForm, topicSummary: e.target.value })} className="col-span-2 px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="col-span-2 px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Monitoring</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'evaluation'} title="Tambah Evaluasi Akademik" onClose={() => setModalKind(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createProdiDoc('academicEvaluations', generateSafeId('aev'), {
              aspect: sanitizeStr(evalForm.aspect, 120),
              period: sanitizeStr(evalForm.period, 64),
              resultSummary: sanitizeStr(evalForm.resultSummary, 2000),
              recommendation: sanitizeOptStr(evalForm.recommendation, 2000),
              pic: sanitizeStr(evalForm.pic, 120),
              followUp: sanitizeOptStr(evalForm.followUp, 2000),
              status: sanitizeStr(evalForm.status, 64),
            }, `Menambah evaluasi akademik ${evalForm.aspect}`);
            setModalKind(null);
            showToast('Evaluasi akademik disimpan.');
            await loadAll();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <select value={evalForm.aspect} onChange={(e) => setEvalForm({ ...evalForm, aspect: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              {['Kurikulum', 'RPS', 'Pembelajaran', 'Pelaksanaan perkuliahan', 'PBL', 'Capaian CPL', 'Hasil belajar'].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <input required placeholder="Periode" value={evalForm.period} onChange={(e) => setEvalForm({ ...evalForm, period: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <textarea required rows={2} placeholder="Hasil Evaluasi" value={evalForm.resultSummary} onChange={(e) => setEvalForm({ ...evalForm, resultSummary: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <textarea rows={2} placeholder="Rekomendasi & Tindak Lanjut" value={evalForm.recommendation} onChange={(e) => setEvalForm({ ...evalForm, recommendation: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="PIC" value={evalForm.pic} onChange={(e) => setEvalForm({ ...evalForm, pic: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <select value={evalForm.status} onChange={(e) => setEvalForm({ ...evalForm, status: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value="Proses">Proses</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Evaluasi</button>
        </form>
      </Modal>
    </div>
  );
}
