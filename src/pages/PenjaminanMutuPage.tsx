import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  updateProdiDoc,
} from '../firebase';
import {
  type FollowUpItem,
  PPEPP_STAGES,
  type QualityAudit,
  type QualityFinding,
  type QualityStandard,
} from '../types/prodi';
import { LoadingSkeleton, Modal, StatusText, getToneForStatus } from '../components/ui/DataControls';

export function PenjaminanMutuPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'standar';

  const [loading, setLoading] = useState(true);
  const [standards, setStandards] = useState<QualityStandard[]>([]);
  const [audits, setAudits] = useState<QualityAudit[]>([]);
  const [findings, setFindings] = useState<QualityFinding[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpItem[]>([]);
  const [modalKind, setModalKind] = useState<string | null>(null);

  const [stdForm, setStdForm] = useState({ code: '', title: '', ppeppStage: PPEPP_STAGES[0] as QualityStandard['ppeppStage'], indicator: '', target: '', realization: '', pic: '', status: 'Aktif' });
  const [audForm, setAudForm] = useState({ title: '', auditType: 'Audit Mutu Internal', date: '', auditor: '', scope: '', summary: '', status: 'Terjadwal' });
  const [findForm, setFindForm] = useState({ auditTitle: '', findingType: 'Observasi', relatedModule: 'Akademik', description: '', rootCause: '', correctivePlan: '', pic: '', dueDate: '', status: 'Terbuka' });
  const [fuForm, setFuForm] = useState({ sourceModule: 'Penjaminan Mutu', title: '', actionPlan: '', pic: '', dueDate: '', verificationNotes: '', status: 'Proses' });

  const loadAll = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [st, au, fn, fu] = await Promise.all([
        listProdiCollection<QualityStandard>('qualityStandards'),
        listProdiCollection<QualityAudit>('qualityAudits'),
        listProdiCollection<QualityFinding>('qualityFindings'),
        listProdiCollection<FollowUpItem>('followUps'),
      ]);
      setStandards(st);
      setAudits(au);
      setFindings(fn);
      setFollowUps(fu);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isActiveStaff]);

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Penjaminan Mutu (SPMI · PPEPP)</h1>
          <p className="text-xs text-[#77727F]">
            Penetapan, Pelaksanaan, Evaluasi, Pengendalian, Peningkatan, AMI, RTM & Tindak Lanjut
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg w-fit">
          {[
            { id: 'standar', label: `Standar PPEPP (${standards.length})` },
            { id: 'audit', label: `AMI & RTM (${audits.length})` },
            { id: 'temuan', label: `Temuan & RTL (${findings.length + followUps.length})` },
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

      {/* PPEPP Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {PPEPP_STAGES.map((stage, idx) => (
          <div key={stage} className="bg-white border border-[#EAE6F0] rounded-xl p-3.5">
            <p className="text-[11px] font-mono text-[#8E58B8]">0{idx + 1}. PPEPP</p>
            <p className="text-xs font-semibold text-[#302B3A] mt-0.5">{stage}</p>
            <p className="text-lg font-bold text-[#524187] mt-1 tabular-nums">
              {standards.filter((s) => s.ppeppStage === stage).length}
            </p>
          </div>
        ))}
      </div>

      {tab === 'standar' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-[#302B3A]">Standar & Indikator Mutu</h2>
            {canEdit && (
              <button type="button" onClick={() => setModalKind('std')} className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Tambah Standar
              </button>
            )}
          </div>
          {standards.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada standar mutu.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {standards.map((s) => (
                <div key={s.id} className="py-3 flex justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#302B3A]">{s.code} — {s.title}</p>
                    <p className="text-[#77727F]">Tahap: {s.ppeppStage} · Target: {s.target || '-'} · PIC: {s.pic || '-'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText label={s.status} tone={getToneForStatus(s.status)} />
                    {isAdminOrLeader && (
                      <button type="button" onClick={async () => { await deleteProdiDoc('qualityStandards', s.id); await loadAll(); }} className="p-1 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-[#302B3A]">Audit Mutu Internal (AMI) & Rapat Tinjauan Manajemen (RTM)</h2>
            {canEdit && (
              <button type="button" onClick={() => setModalKind('audit')} className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Tambah AMI / RTM
              </button>
            )}
          </div>
          {audits.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada jadwal/hasil AMI atau RTM.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {audits.map((a) => (
                <div key={a.id} className="py-3 flex justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#302B3A]">{a.title}</p>
                    <p className="text-[#77727F]">{a.auditType} · {a.date} · Auditor/Pimpinan: {a.auditor}</p>
                  </div>
                  <StatusText label={a.status} tone={getToneForStatus(a.status)} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'temuan' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-semibold text-[#302B3A]">Temuan Audit ({findings.length})</h2>
              {canEdit && (
                <button type="button" onClick={() => setModalKind('finding')} className="px-3 py-1.5 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer">
                  + Temuan
                </button>
              )}
            </div>
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {findings.length === 0 ? <p className="py-6 text-center text-[#77727F]">Belum ada temuan.</p> : findings.map((f) => (
                <div key={f.id} className="py-2.5 flex justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#302B3A]">{f.findingType} · {f.auditTitle}</p>
                    <p className="text-[#77727F]">{f.description}</p>
                  </div>
                  <StatusText label={f.status} tone={getToneForStatus(f.status)} />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-semibold text-[#302B3A]">Rencana Tindak Lanjut & Verifikasi ({followUps.length})</h2>
              {canEdit && (
                <button type="button" onClick={() => setModalKind('followup')} className="px-3 py-1.5 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer">
                  + Tindak Lanjut
                </button>
              )}
            </div>
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {followUps.length === 0 ? <p className="py-6 text-center text-[#77727F]">Belum ada rencana tindak lanjut.</p> : followUps.map((f) => (
                <div key={f.id} className="py-2.5 flex justify-between items-center gap-2">
                  <div>
                    <p className="font-semibold text-[#302B3A]">{f.title}</p>
                    <p className="text-[#77727F]">{f.sourceModule} · PIC: {f.pic}</p>
                  </div>
                  {canEdit ? (
                    <select
                      value={f.status}
                      onChange={async (e) => {
                        await updateProdiDoc('followUps', f.id, { status: e.target.value });
                        await loadAll();
                      }}
                      className="px-2 py-1 border border-[#EAE6F0] rounded"
                    >
                      <option value="Proses">Proses</option>
                      <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                      <option value="Selesai">Selesai</option>
                    </select>
                  ) : (
                    <StatusText label={f.status} tone={getToneForStatus(f.status)} />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal open={modalKind === 'std'} title="Tambah Standar Mutu PPEPP" onClose={() => setModalKind(null)}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          await createProdiDoc('qualityStandards', generateSafeId('qst'), {
            code: sanitizeStr(stdForm.code, 40),
            title: sanitizeStr(stdForm.title, 240),
            ppeppStage: stdForm.ppeppStage,
            indicator: sanitizeOptStr(stdForm.indicator, 1000),
            target: sanitizeOptStr(stdForm.target, 200),
            realization: sanitizeOptStr(stdForm.realization, 200),
            pic: sanitizeOptStr(stdForm.pic, 120),
            status: sanitizeStr(stdForm.status, 64),
          }, `Menambah standar mutu ${stdForm.code}`);
          setModalKind(null); showToast('Standar mutu ditambahkan.'); await loadAll();
        }} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Kode Standar" value={stdForm.code} onChange={(e) => setStdForm({ ...stdForm, code: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <select value={stdForm.ppeppStage} onChange={(e) => setStdForm({ ...stdForm, ppeppStage: e.target.value as QualityStandard['ppeppStage'] })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              {PPEPP_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          <input required placeholder="Judul Standar" value={stdForm.title} onChange={(e) => setStdForm({ ...stdForm, title: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Target" value={stdForm.target} onChange={(e) => setStdForm({ ...stdForm, target: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <input placeholder="PIC" value={stdForm.pic} onChange={(e) => setStdForm({ ...stdForm, pic: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Standar</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'audit'} title="Tambah AMI / RTM" onClose={() => setModalKind(null)}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          await createProdiDoc('qualityAudits', generateSafeId('aud'), {
            title: sanitizeStr(audForm.title, 240),
            auditType: sanitizeStr(audForm.auditType, 80),
            date: sanitizeStr(audForm.date, 32),
            auditor: sanitizeStr(audForm.auditor, 160),
            scope: sanitizeOptStr(audForm.scope, 500),
            summary: sanitizeOptStr(audForm.summary, 2000),
            status: sanitizeStr(audForm.status, 64),
          }, `Menambah kegiatan mutu ${audForm.title}`);
          setModalKind(null); showToast('Data AMI/RTM disimpan.'); await loadAll();
        }} className="space-y-3 text-xs">
          <input required placeholder="Judul AMI / RTM" value={audForm.title} onChange={(e) => setAudForm({ ...audForm, title: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <select value={audForm.auditType} onChange={(e) => setAudForm({ ...audForm, auditType: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value="Audit Mutu Internal">Audit Mutu Internal</option>
              <option value="Rapat Tinjauan Manajemen">Rapat Tinjauan Manajemen</option>
              <option value="Evaluasi Diri">Evaluasi Diri</option>
            </select>
            <input type="date" required value={audForm.date} onChange={(e) => setAudForm({ ...audForm, date: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <input required placeholder="Auditor / Pimpinan Rapat" value={audForm.auditor} onChange={(e) => setAudForm({ ...audForm, auditor: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'finding'} title="Catat Temuan Audit" onClose={() => setModalKind(null)}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          await createProdiDoc('qualityFindings', generateSafeId('fnd'), {
            auditTitle: sanitizeStr(findForm.auditTitle, 240),
            findingType: sanitizeStr(findForm.findingType, 80),
            relatedModule: sanitizeOptStr(findForm.relatedModule, 80),
            description: sanitizeStr(findForm.description, 2000),
            pic: sanitizeStr(findForm.pic, 120),
            status: sanitizeStr(findForm.status, 64),
          }, `Menambah temuan audit ${findForm.auditTitle}`);
          setModalKind(null); showToast('Temuan disimpan.'); await loadAll();
        }} className="space-y-3 text-xs">
          <input required placeholder="Nama AMI / Audit Terkait" value={findForm.auditTitle} onChange={(e) => setFindForm({ ...findForm, auditTitle: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <select value={findForm.findingType} onChange={(e) => setFindForm({ ...findForm, findingType: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value="Observasi">Observasi</option>
              <option value="Ketidaksesuaian Minor">Ketidaksesuaian Minor</option>
              <option value="Ketidaksesuaian Mayor">Ketidaksesuaian Mayor</option>
            </select>
            <input required placeholder="PIC" value={findForm.pic} onChange={(e) => setFindForm({ ...findForm, pic: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <textarea required rows={2} placeholder="Deskripsi Temuan" value={findForm.description} onChange={(e) => setFindForm({ ...findForm, description: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Temuan</button>
        </form>
      </Modal>

      <Modal open={modalKind === 'followup'} title="Tambah Rencana Tindak Lanjut" onClose={() => setModalKind(null)}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          await createProdiDoc('followUps', generateSafeId('fu'), {
            sourceModule: sanitizeStr(fuForm.sourceModule, 80),
            title: sanitizeStr(fuForm.title, 240),
            actionPlan: sanitizeStr(fuForm.actionPlan, 2000),
            pic: sanitizeStr(fuForm.pic, 120),
            dueDate: sanitizeOptStr(fuForm.dueDate, 32),
            status: sanitizeStr(fuForm.status, 64),
          }, `Menambah tindak lanjut ${fuForm.title}`);
          setModalKind(null); showToast('Tindak lanjut ditambahkan.'); await loadAll();
        }} className="space-y-3 text-xs">
          <input required placeholder="Judul Tindak Lanjut" value={fuForm.title} onChange={(e) => setFuForm({ ...fuForm, title: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <select value={fuForm.sourceModule} onChange={(e) => setFuForm({ ...fuForm, sourceModule: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value="Penjaminan Mutu">Penjaminan Mutu</option>
              <option value="Akademik">Akademik</option>
              <option value="Kerja Sama">Kerja Sama</option>
              <option value="Akreditasi">Akreditasi</option>
            </select>
            <input required placeholder="PIC" value={fuForm.pic} onChange={(e) => setFuForm({ ...fuForm, pic: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>
          <textarea required rows={2} placeholder="Rencana Aksi" value={fuForm.actionPlan} onChange={(e) => setFuForm({ ...fuForm, actionPlan: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan RTL</button>
        </form>
      </Modal>
    </div>
  );
}
