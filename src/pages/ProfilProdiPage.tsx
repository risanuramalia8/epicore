import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { sanitizeOptStr, updateProdiDoc } from '../firebase';
import {
  DEGREE_LEVEL,
  INSTITUTION_NAME,
  PRODI_ID,
  PROGRAM_NAME,
} from '../types/prodi';
import { ProdiLogo } from '../components/ui/DataControls';

export function ProfilProdiPage() {
  const { profile, isAdminOrLeader, refreshCoreData, settings } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'identitas';

  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    vision: '',
    mission: '',
    objectives: '',
    targets: '',
    strategies: '',
    graduateProfile: '',
    accreditation: '',
    accreditationValidUntil: '',
    kaprodiName: '',
    sekprodiName: '',
    address: '',
    email: '',
    phone: '',
    establishedYear: '',
    activeAcademicYear: '2025/2026',
    reportingPeriod: 'Semester Genap',
  });

  useEffect(() => {
    if (profile) {
      setForm({
        vision: profile.vision || '',
        mission: profile.mission || '',
        objectives: profile.objectives || '',
        targets: profile.targets || '',
        strategies: profile.strategies || '',
        graduateProfile: profile.graduateProfile || '',
        accreditation: profile.accreditation || '',
        accreditationValidUntil: profile.accreditationValidUntil || '',
        kaprodiName: profile.kaprodiName || '',
        sekprodiName: profile.sekprodiName || '',
        address: profile.address || '',
        email: profile.email || '',
        phone: profile.phone || '',
        establishedYear: profile.establishedYear || '',
        activeAcademicYear: profile.activeAcademicYear || '2025/2026',
        reportingPeriod: profile.reportingPeriod || 'Semester Genap',
      });
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminOrLeader) {
      showToast('Hanya pimpinan atau admin prodi yang dapat mengubah profil resmi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateProdiDoc(
        'studyProgramProfile',
        PRODI_ID,
        {
          vision: sanitizeOptStr(form.vision, 4000),
          mission: sanitizeOptStr(form.mission, 6000),
          objectives: sanitizeOptStr(form.objectives, 4000),
          targets: sanitizeOptStr(form.targets, 4000),
          strategies: sanitizeOptStr(form.strategies, 4000),
          graduateProfile: sanitizeOptStr(form.graduateProfile, 4000),
          accreditation: sanitizeOptStr(form.accreditation, 120),
          accreditationValidUntil: sanitizeOptStr(form.accreditationValidUntil, 40),
          kaprodiName: sanitizeOptStr(form.kaprodiName, 120),
          sekprodiName: sanitizeOptStr(form.sekprodiName, 120),
          address: sanitizeOptStr(form.address, 500),
          email: sanitizeOptStr(form.email, 160),
          phone: sanitizeOptStr(form.phone, 40),
          establishedYear: sanitizeOptStr(form.establishedYear, 16),
          activeAcademicYear: sanitizeOptStr(form.activeAcademicYear, 32),
          reportingPeriod: sanitizeOptStr(form.reportingPeriod, 64),
        },
        'Memperbarui Profil Program Studi D3 Pengawasan Epidemiologi'
      );
      await refreshCoreData();
      showToast('Profil Program Studi berhasil disimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#EAE6F0] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ProdiLogo size={settings?.logoSize || 'medium'} />
          <div>
            <h1 className="text-lg font-bold text-[#524187]">Profil Program Studi</h1>
            <p className="text-xs text-[#77727F] mt-0.5">
              {INSTITUTION_NAME} · {PROGRAM_NAME} · {DEGREE_LEVEL}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg">
          {[
            { id: 'identitas', label: 'Identitas & Akreditasi' },
            { id: 'visi', label: 'Visi, Misi & Strategi' },
            { id: 'kontak', label: 'Pimpinan & Kontak' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSearchParams({ tab: tab.id })}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id ? 'bg-white text-[#524187] shadow-xs' : 'text-[#77727F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#EAE6F0] rounded-xl p-6 space-y-6">
        {activeTab === 'identitas' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <ReadOnlyField label="Institusi" value={INSTITUTION_NAME} />
            <ReadOnlyField label="Program Studi" value={PROGRAM_NAME} />
            <ReadOnlyField label="Jenjang Pendidikan" value={DEGREE_LEVEL} />
            <InputField
              label="Tahun Berdiri"
              value={form.establishedYear}
              onChange={(v) => setForm({ ...form, establishedYear: v })}
              placeholder="Belum diisi (isi tahun pendirian resmi)"
              disabled={!isAdminOrLeader}
            />
            <InputField
              label="Status / Peringkat Akreditasi"
              value={form.accreditation}
              onChange={(v) => setForm({ ...form, accreditation: v })}
              placeholder="Contoh: Baik Sekali / Unggul (isi sesuai SK resmi)"
              disabled={!isAdminOrLeader}
            />
            <InputField
              label="Masa Berlaku Akreditasi"
              value={form.accreditationValidUntil}
              onChange={(v) => setForm({ ...form, accreditationValidUntil: v })}
              placeholder="YYYY-MM-DD"
              type="date"
              disabled={!isAdminOrLeader}
            />
            <InputField
              label="Tahun Akademik Aktif"
              value={form.activeAcademicYear}
              onChange={(v) => setForm({ ...form, activeAcademicYear: v })}
              placeholder="2025/2026"
              disabled={!isAdminOrLeader}
            />
            <InputField
              label="Periode Pelaporan Aktif"
              value={form.reportingPeriod}
              onChange={(v) => setForm({ ...form, reportingPeriod: v })}
              placeholder="Semester Genap / Triwulan II"
              disabled={!isAdminOrLeader}
            />
          </div>
        )}

        {activeTab === 'visi' && (
          <div className="space-y-4">
            <TextAreaField
              label="Visi Program Studi"
              value={form.vision}
              onChange={(v) => setForm({ ...form, vision: v })}
              placeholder="Belum diisi. Masukkan rumusan visi resmi Program Studi D3 Pengawasan Epidemiologi."
              disabled={!isAdminOrLeader}
            />
            <TextAreaField
              label="Misi Program Studi"
              value={form.mission}
              onChange={(v) => setForm({ ...form, mission: v })}
              placeholder="Belum diisi. Masukkan poin-poin misi resmi program studi."
              rows={4}
              disabled={!isAdminOrLeader}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TextAreaField
                label="Tujuan"
                value={form.objectives}
                onChange={(v) => setForm({ ...form, objectives: v })}
                placeholder="Belum diisi."
                disabled={!isAdminOrLeader}
              />
              <TextAreaField
                label="Sasaran"
                value={form.targets}
                onChange={(v) => setForm({ ...form, targets: v })}
                placeholder="Belum diisi."
                disabled={!isAdminOrLeader}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TextAreaField
                label="Strategi Pencapaian"
                value={form.strategies}
                onChange={(v) => setForm({ ...form, strategies: v })}
                placeholder="Belum diisi."
                disabled={!isAdminOrLeader}
              />
              <TextAreaField
                label="Profil Lulusan"
                value={form.graduateProfile}
                onChange={(v) => setForm({ ...form, graduateProfile: v })}
                placeholder="Belum diisi."
                disabled={!isAdminOrLeader}
              />
            </div>
          </div>
        )}

        {activeTab === 'kontak' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField
              label="Nama Ketua Program Studi (Kaprodi)"
              value={form.kaprodiName}
              onChange={(v) => setForm({ ...form, kaprodiName: v })}
              placeholder="Belum diisi"
              disabled={!isAdminOrLeader}
            />
            <InputField
              label="Nama Sekretaris Program Studi"
              value={form.sekprodiName}
              onChange={(v) => setForm({ ...form, sekprodiName: v })}
              placeholder="Belum diisi"
              disabled={!isAdminOrLeader}
            />
            <InputField
              label="Email Resmi Program Studi"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
              placeholder="email@poltekkespalembang.ac.id"
              type="email"
              disabled={!isAdminOrLeader}
            />
            <InputField
              label="Nomor Telepon"
              value={form.phone}
              onChange={(v) => setForm({ ...form, phone: v })}
              placeholder="Belum diisi"
              disabled={!isAdminOrLeader}
            />
            <div className="md:col-span-2">
              <TextAreaField
                label="Alamat Lengkap"
                value={form.address}
                onChange={(v) => setForm({ ...form, address: v })}
                placeholder="Belum diisi"
                rows={2}
                disabled={!isAdminOrLeader}
              />
            </div>
          </div>
        )}

        {isAdminOrLeader && (
          <div className="pt-4 border-t border-[#EAE6F0] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#524187] text-white text-xs font-semibold hover:bg-[#433471] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Profil Program Studi'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#77727F] mb-1.5">{label}</label>
      <div className="px-3.5 py-2.5 rounded-lg bg-[#F8F7FB] border border-[#EAE6F0] text-sm font-medium text-[#302B3A]">
        {value}
      </div>
    </div>
  );
}

function InputField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#302B3A] mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3.5 py-2 text-sm bg-white border border-[#EAE6F0] rounded-lg focus:outline-none focus:border-[#8E58B8] disabled:bg-[#F8F7FB]"
      />
    </div>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#302B3A] mb-1.5">{label}</label>
      <textarea
        rows={rows}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3.5 py-2 text-sm bg-white border border-[#EAE6F0] rounded-lg focus:outline-none focus:border-[#8E58B8] disabled:bg-[#F8F7FB]"
      />
    </div>
  );
}
