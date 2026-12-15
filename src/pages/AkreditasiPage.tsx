import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link2, Plus, Trash2 } from 'lucide-react';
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
  ACCREDITATION_UNGGUL_SUBCRITERIA,
  type AccreditationCriterion,
  type AccreditationElement,
  type ArchiveDocument,
  DEFAULT_ACCREDITATION_CRITERIA,
} from '../types/prodi';
import {
  LoadingSkeleton,
  Modal,
  StatusText,
  getToneForStatus,
} from '../components/ui/DataControls';

export function AkreditasiPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'ringkasan';

  const [loading, setLoading] = useState(true);
  const [criteria, setCriteria] = useState<AccreditationCriterion[]>([]);
  const [elements, setElements] = useState<AccreditationElement[]>([]);
  const [archiveDocs, setArchiveDocs] = useState<ArchiveDocument[]>([]);

  const [selectedCrit, setSelectedCrit] = useState<number | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [elForm, setElForm] = useState({
    criterionNumber: 1,
    elementName: '',
    indicator: '',
    dataRequirement: '',
    pic: '',
    target: '',
    linkedDocId: '',
    documentEvidence: '',
    documentUrl: '',
    status: 'Belum Siap' as AccreditationElement['status'],
    notes: '',
    followUp: '',
  });

  const loadAll = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [cr, el, docs] = await Promise.all([
        listProdiCollection<AccreditationCriterion>('accreditationCriteria'),
        listProdiCollection<AccreditationElement>('accreditationElements'),
        listProdiCollection<ArchiveDocument>('documents'),
      ]);
      setCriteria(cr.sort((a, b) => a.criterionNumber - b.criterionNumber));
      setElements(el);
      setArchiveDocs(docs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [isActiveStaff]);

  const effectiveCriteria = useMemo(() => {
    if (criteria.length > 0) return criteria;
    return DEFAULT_ACCREDITATION_CRITERIA.map((c) => ({
      id: `default_${c.criterionNumber}`,
      prodiId: 'd3-pengawasan-epidemiologi' as const,
      criterionNumber: c.criterionNumber,
      title: c.title,
      agency: 'LAM-PTKes',
      instrumentVersion: 'APS Kualitatif 8 Kriteria',
      description: c.description,
      createdBy: '',
      updatedBy: '',
    }));
  }, [criteria]);

  const needsSyncToEight = useMemo(() => {
    if (criteria.length === 0) return false;
    return (
      criteria.some((c) => c.criterionNumber === 9) ||
      criteria.some((c) => (c.instrumentVersion || '').includes('9 Kriteria'))
    );
  }, [criteria]);

  const initEightCriteria = async () => {
    for (const c of DEFAULT_ACCREDITATION_CRITERIA) {
      await createProdiDoc(
        'accreditationCriteria',
        `crit_${c.criterionNumber}`,
        {
          criterionNumber: c.criterionNumber,
          title: c.title,
          agency: 'LAM-PTKes',
          instrumentVersion: 'APS Kualitatif 8 Kriteria',
          description: c.description,
        },
        `Menginisialisasi Kriteria ${c.criterionNumber} (APS Kualitatif LAM-PTKes 2025)`
      );
    }
    showToast('Template 8 Kriteria Kualitatif LAM-PTKes berhasil disimpan ke database.');
    await loadAll();
  };

  const syncToEightCriteria = async () => {
    for (const c of DEFAULT_ACCREDITATION_CRITERIA) {
      const existing = criteria.find((item) => item.criterionNumber === c.criterionNumber);
      if (existing) {
        await updateProdiDoc(
          'accreditationCriteria',
          existing.id,
          {
            criterionNumber: c.criterionNumber,
            title: c.title,
            agency: 'LAM-PTKes',
            instrumentVersion: 'APS Kualitatif 8 Kriteria',
            description: c.description,
          },
          `Memperbarui Kriteria ${c.criterionNumber} ke APS Kualitatif 8 Kriteria`
        );
      } else {
        await createProdiDoc(
          'accreditationCriteria',
          `crit_${c.criterionNumber}`,
          {
            criterionNumber: c.criterionNumber,
            title: c.title,
            agency: 'LAM-PTKes',
            instrumentVersion: 'APS Kualitatif 8 Kriteria',
            description: c.description,
          },
          `Menambahkan Kriteria ${c.criterionNumber} (APS Kualitatif LAM-PTKes 2025)`
        );
      }
    }
    if (isAdminOrLeader) {
      const legacyNine = criteria.filter((item) => item.criterionNumber === 9);
      for (const oldCrit of legacyNine) {
        await deleteProdiDoc(
          'accreditationCriteria',
          oldCrit.id,
          'Menghapus Kriteria 9 lama setelah penyesuaian ke 8 Kriteria LAM-PTKes 2025'
        );
      }
    }
    showToast('Daftar kriteria berhasil disinkronkan ke 8 Kriteria Kualitatif LAM-PTKes 2025.');
    await loadAll();
  };

  const chartReadiness = useMemo(() => {
    return effectiveCriteria.map((c) => {
      const items = elements.filter((e) => e.criterionNumber === c.criterionNumber);
      const ready = items.filter((e) => e.status === 'Lengkap' || e.status === 'Terverifikasi').length;
      return {
        kriteria: `K${c.criterionNumber}`,
        kesiapan: items.length ? Math.round((ready / items.length) * 100) : 0,
      };
    });
  }, [effectiveCriteria, elements]);

  const filteredElements = useMemo(() => {
    return selectedCrit === 'all'
      ? elements
      : elements.filter((e) => e.criterionNumber === selectedCrit);
  }, [elements, selectedCrit]);

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Akreditasi Program Studi</h1>
          <p className="text-xs text-[#77727F]">
            Instrumen APS Kualitatif 8 Kriteria LAM-PTKes (Buku IV &amp; Peraturan BAN-PT No. 5/2025) dengan penautan bukti dokumen lintas modul
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg w-fit">
          {[
            { id: 'ringkasan', label: 'Ringkasan 8 Kriteria' },
            { id: 'elemen', label: `Elemen Penilaian (${elements.length})` },
            { id: 'kriteria', label: 'Pengaturan Kriteria' },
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

      {tab === 'ringkasan' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[#302B3A] mb-4">Kesiapan Akreditasi per Kriteria (%)</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={chartReadiness}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE6F0" />
                <XAxis dataKey="kriteria" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="kesiapan" name="Kesiapan (%)" fill="#8E58B8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {effectiveCriteria.map((c) => {
              const items = elements.filter((e) => e.criterionNumber === c.criterionNumber);
              const ready = items.filter((e) => e.status === 'Lengkap' || e.status === 'Terverifikasi').length;
              const pct = items.length ? Math.round((ready / items.length) * 100) : 0;
              return (
                <div key={c.id} className="bg-white border border-[#EAE6F0] rounded-xl p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-mono font-semibold text-[#524187]">Kriteria {c.criterionNumber}</span>
                      <span className="tabular-nums font-semibold">{pct}%</span>
                    </div>
                    <p className="text-xs font-semibold text-[#302B3A] leading-snug">{c.title}</p>
                    {c.description && (
                      <p className="text-[11px] text-[#77727F] leading-relaxed">{c.description}</p>
                    )}
                  </div>
                  <div className="space-y-1.5 pt-1 border-t border-[#EAE6F0]/70">
                    <p className="text-[11px] text-[#77727F]">{ready} / {items.length} elemen siap</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCrit(c.criterionNumber);
                        setSearchParams({ tab: 'elemen' });
                      }}
                      className="text-xs font-medium text-[#8E58B8] hover:underline cursor-pointer"
                    >
                      Kelola Elemen
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'elemen' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={String(selectedCrit)}
              onChange={(e) => setSelectedCrit(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="px-3 py-2 text-xs bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg"
            >
              <option value="all">Semua 8 Kriteria</option>
              {effectiveCriteria.map((c) => (
                <option key={c.criterionNumber} value={c.criterionNumber}>
                  K{c.criterionNumber} — {c.title}
                </option>
              ))}
            </select>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setElForm({
                    criterionNumber: selectedCrit === 'all' ? 1 : selectedCrit,
                    elementName: '',
                    indicator: '',
                    dataRequirement: '',
                    pic: '',
                    target: '',
                    linkedDocId: '',
                    documentEvidence: '',
                    documentUrl: '',
                    status: 'Belum Siap',
                    notes: '',
                    followUp: '',
                  });
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Elemen
              </button>
            )}
          </div>

          {filteredElements.length === 0 ? (
            <p className="text-xs text-[#77727F] py-8 text-center bg-[#F8F7FB] rounded-lg">Belum ada elemen penilaian akreditasi.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {filteredElements.map((el) => (
                <div key={el.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#302B3A]">
                      K{el.criterionNumber} · {el.elementName}
                    </p>
                    <p className="text-[#77727F] mt-0.5">{el.indicator} · PIC: {el.pic}</p>
                    {el.documentEvidence && (
                      <p className="text-[11px] text-[#524187] mt-0.5 flex items-center gap-1">
                        <Link2 className="w-3 h-3" /> Bukti tertaut: {el.documentEvidence}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {canEdit ? (
                      <select
                        value={el.status}
                        onChange={async (e) => {
                          await updateProdiDoc('accreditationElements', el.id, { status: e.target.value });
                          await loadAll();
                        }}
                        className="px-2 py-1 border border-[#EAE6F0] rounded"
                      >
                        <option value="Belum Siap">Belum Siap</option>
                        <option value="Proses">Proses</option>
                        <option value="Lengkap">Lengkap</option>
                        <option value="Terverifikasi">Terverifikasi</option>
                      </select>
                    ) : (
                      <StatusText label={el.status} tone={getToneForStatus(el.status)} />
                    )}
                    {isAdminOrLeader && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteProdiDoc('accreditationElements', el.id);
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

      {tab === 'kriteria' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#302B3A]">
                  Instrumen APS Kualitatif 8 Kriteria (LAM-PTKes 2025)
                </h2>
                <p className="text-xs text-[#77727F]">
                  Mengacu pada Buku IV Kualitatif LAM-PTKes serta Peraturan BAN-PT Nomor 5 Tahun 2025
                </p>
              </div>
              {canEdit && criteria.length === 0 && (
                <button
                  type="button"
                  onClick={() => void initEightCriteria()}
                  className="px-4 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                >
                  Simpan Template 8 Kriteria
                </button>
              )}
              {canEdit && needsSyncToEight && (
                <button
                  type="button"
                  onClick={() => void syncToEightCriteria()}
                  className="px-4 py-2 rounded-lg bg-[#524187] text-white text-xs font-medium cursor-pointer"
                >
                  Perbarui ke 8 Kriteria (LAM-PTKes 2025)
                </button>
              )}
            </div>
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {effectiveCriteria.map((c) => (
                <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-[#302B3A]">
                      Kriteria {c.criterionNumber}: {c.title}
                    </p>
                    {c.description && (
                      <p className="text-[11px] text-[#77727F] mt-0.5">{c.description}</p>
                    )}
                  </div>
                  <span className="text-[#77727F] shrink-0">{c.agency} · {c.instrumentVersion}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#302B3A]">
                9 Subkriteria Syarat Perlu Terakreditasi Unggul (Peraturan BAN-PT No. 5 Tahun 2025)
              </h3>
              <p className="text-xs text-[#77727F] mt-0.5">
                Dalam penilaian APS Kualitatif LAM-PTKes, pencapaian peringkat Terakreditasi Unggul mensyaratkan pemenuhan komponen berikut (maksimal 4 subkriteria berpredikat Memenuhi Sebagian dan lainnya harus Memenuhi).
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
              {ACCREDITATION_UNGGUL_SUBCRITERIA.map((sub) => (
                <div key={sub.number} className="p-3 rounded-lg bg-[#F8F7FB] border border-[#EAE6F0]">
                  <p className="font-mono text-[11px] font-semibold text-[#524187]">
                    Subkriteria {sub.number} · Kriteria {sub.criterionNumber}
                  </p>
                  <p className="text-[#302B3A] font-medium mt-0.5">{sub.title}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Tambah Elemen Penilaian Akreditasi" onClose={() => setModalOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const linked = archiveDocs.find((d) => d.id === elForm.linkedDocId);
            await createProdiDoc('accreditationElements', generateSafeId('el'), {
              criterionNumber: Number(elForm.criterionNumber),
              elementName: sanitizeStr(elForm.elementName, 240),
              indicator: sanitizeStr(elForm.indicator, 1000),
              dataRequirement: sanitizeOptStr(elForm.dataRequirement, 1000),
              pic: sanitizeStr(elForm.pic, 120),
              target: sanitizeOptStr(elForm.target, 200),
              linkedDocId: sanitizeOptStr(elForm.linkedDocId, 128),
              documentEvidence: sanitizeOptStr(linked ? `${linked.title} (${linked.category})` : elForm.documentEvidence, 300),
              documentUrl: sanitizeOptStr(linked ? linked.fileUrl : elForm.documentUrl, 512),
              status: elForm.status,
              notes: sanitizeOptStr(elForm.notes, 1500),
              followUp: sanitizeOptStr(elForm.followUp, 1500),
            }, `Menambahkan elemen akreditasi K${elForm.criterionNumber}`);
            setModalOpen(false);
            showToast('Elemen akreditasi ditambahkan.');
            await loadAll();
          }}
          className="space-y-3 text-xs"
        >
          <select value={elForm.criterionNumber} onChange={(e) => setElForm({ ...elForm, criterionNumber: Number(e.target.value) })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg">
            {effectiveCriteria.map((c) => (
              <option key={c.criterionNumber} value={c.criterionNumber}>Kriteria {c.criterionNumber}: {c.title}</option>
            ))}
          </select>
          <input required placeholder="Nama Elemen Penilaian" value={elForm.elementName} onChange={(e) => setElForm({ ...elForm, elementName: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <textarea required rows={2} placeholder="Indikator Penilaian" value={elForm.indicator} onChange={(e) => setElForm({ ...elForm, indicator: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="PIC" value={elForm.pic} onChange={(e) => setElForm({ ...elForm, pic: e.target.value })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            <select value={elForm.status} onChange={(e) => setElForm({ ...elForm, status: e.target.value as AccreditationElement['status'] })} className="px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value="Belum Siap">Belum Siap</option>
              <option value="Proses">Proses</option>
              <option value="Lengkap">Lengkap</option>
              <option value="Terverifikasi">Terverifikasi</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Tautkan Dokumen dari Pusat Arsip (Tanpa Upload Ulang)</label>
            <select value={elForm.linkedDocId} onChange={(e) => setElForm({ ...elForm, linkedDocId: e.target.value })} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg">
              <option value="">-- Pilih Dokumen Terintegrasi (Opsional) --</option>
              {archiveDocs.map((d) => (
                <option key={d.id} value={d.id}>{d.category} — {d.title}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">Simpan Elemen</button>
        </form>
      </Modal>
    </div>
  );
}
