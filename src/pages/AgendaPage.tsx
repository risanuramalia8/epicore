import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Edit2, Trash2, Upload } from 'lucide-react';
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
  AGENDA_CATEGORIES,
  type AcademicCalendarItem,
  type AgendaItem,
  type ProgramWork,
} from '../types/prodi';
import {
  DataToolbar,
  EmptyState,
  LoadingSkeleton,
  Modal,
  StatusText,
  getToneForStatus,
} from '../components/ui/DataControls';

export function AgendaPage() {
  const { isActiveStaff, canEdit, isAdminOrLeader } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'kalender';

  const [loading, setLoading] = useState(true);
  const [agendas, setAgendas] = useState<AgendaItem[]>([]);
  const [academicEvents, setAcademicEvents] = useState<AcademicCalendarItem[]>([]);
  const [programs, setPrograms] = useState<ProgramWork[]>([]);

  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AgendaItem | null>(null);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    category: AGENDA_CATEGORIES[0] as string,
    date: new Date().toISOString().slice(0, 10),
    time: '09:00',
    location: '',
    pic: '',
    participants: '',
    description: '',
    status: 'Terjadwal' as AgendaItem['status'],
    programWorkId: '',
    attachmentUrl: '',
  });

  const loadData = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [ag, cal, pw] = await Promise.all([
        listProdiCollection<AgendaItem>('agendas'),
        listProdiCollection<AcademicCalendarItem>('academicCalendars'),
        listProdiCollection<ProgramWork>('programWorks'),
      ]);
      setAgendas(ag);
      setAcademicEvents(cal);
      setPrograms(pw);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isActiveStaff]);

  const filtered = useMemo(() => {
    return agendas.filter((a) => {
      const q = search.toLowerCase();
      const matchQ =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.pic.toLowerCase().includes(q) ||
        (a.location || '').toLowerCase().includes(q);
      const matchCat = catFilter === 'Semua' || a.category === catFilter;
      return matchQ && matchCat;
    });
  }, [agendas, search, catFilter]);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    return cells;
  }, [currentMonth]);

  const openCreate = (presetDate?: string) => {
    setEditing(null);
    setForm({
      title: '',
      category: AGENDA_CATEGORIES[0],
      date: presetDate || new Date().toISOString().slice(0, 10),
      time: '09:00',
      location: '',
      pic: '',
      participants: '',
      description: '',
      status: 'Terjadwal',
      programWorkId: '',
      attachmentUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: AgendaItem) => {
    setEditing(item);
    setForm({
      title: item.title,
      category: item.category,
      date: item.date,
      time: item.time,
      location: item.location || '',
      pic: item.pic,
      participants: item.participants || '',
      description: item.description || '',
      status: item.status,
      programWorkId: item.programWorkId || '',
      attachmentUrl: item.attachmentUrl || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: sanitizeStr(form.title, 240),
      category: sanitizeStr(form.category, 80),
      date: sanitizeStr(form.date, 32),
      time: sanitizeStr(form.time, 32),
      location: sanitizeOptStr(form.location, 200),
      pic: sanitizeStr(form.pic, 120),
      participants: sanitizeOptStr(form.participants, 500),
      description: sanitizeOptStr(form.description, 2000),
      status: form.status,
      programWorkId: sanitizeOptStr(form.programWorkId, 128),
      attachmentUrl: sanitizeOptStr(form.attachmentUrl, 512),
    };
    if (editing) {
      await updateProdiDoc('agendas', editing.id, payload, `Memperbarui agenda ${payload.title}`);
      showToast('Agenda diperbarui.');
    } else {
      const id = generateSafeId('ag');
      await createProdiDoc<AgendaItem>('agendas', id, payload, `Menambah agenda ${payload.title}`);
      showToast('Agenda ditambahkan.');
    }
    setModalOpen(false);
    await loadData();
  };

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Agenda & Kegiatan Program Studi</h1>
          <p className="text-xs text-[#77727F]">
            Terintegrasi dengan Kalender Akademik & Program Kerja D3 Pengawasan Epidemiologi
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'kalender' })}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'kalender' ? 'bg-[#524187] text-white' : 'text-[#77727F]'
            }`}
          >
            Kalender Interaktif
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'daftar' })}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'daftar' ? 'bg-[#524187] text-white' : 'text-[#77727F]'
            }`}
          >
            Daftar Agenda ({agendas.length})
          </button>
        </div>
      </div>

      <DataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari agenda, lokasi, atau PIC..."
        onAdd={canEdit ? () => openCreate() : undefined}
        addLabel="Tambah Agenda"
        onExportExcel={() =>
          exportToExcel(
            filtered.map((a) => ({
              Kegiatan: a.title,
              Kategori: a.category,
              Tanggal: a.date,
              Jam: a.time,
              Lokasi: a.location || '-',
              PIC: a.pic,
              Status: a.status,
            })),
            'Agenda',
            'agenda-d3-epidemiologi.xlsx'
          )
        }
        filterSlot={
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#F8F7FB] border border-[#EAE6F0] rounded-lg"
          >
            <option value="Semua">Semua Kategori</option>
            {AGENDA_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        }
      />

      {tab === 'kalender' ? (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#302B3A]">
              {currentMonth.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setCurrentMonth(
                    new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
                  )
                }
                className="p-1.5 rounded-lg border border-[#EAE6F0] hover:bg-[#F8F7FB] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrentMonth(
                    new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
                  )
                }
                className="p-1.5 rounded-lg border border-[#EAE6F0] hover:bg-[#F8F7FB] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#77727F]">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((dateObj, idx) => {
              if (!dateObj) {
                return <div key={idx} className="min-h-[88px] rounded-lg bg-[#F8F7FB]/50" />;
              }
              const iso = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(
                2,
                '0'
              )}-${String(dateObj.getDate()).padStart(2, '0')}`;
              const dayAgendas = filtered.filter((a) => a.date === iso);
              const dayAcademic = academicEvents.filter(
                (e) => e.startDate <= iso && e.endDate >= iso
              );

              return (
                <div
                  key={iso}
                  onClick={() => canEdit && openCreate(iso)}
                  className="min-h-[88px] rounded-lg border border-[#EAE6F0] p-1.5 hover:border-[#8E58B8] transition-colors cursor-pointer bg-white flex flex-col gap-1"
                >
                  <span className="text-[11px] font-semibold text-[#302B3A] tabular-nums">
                    {dateObj.getDate()}
                  </span>
                  {dayAgendas.slice(0, 2).map((ag) => (
                    <button
                      key={ag.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(ag);
                      }}
                      className="text-left text-[10px] px-1.5 py-0.5 rounded bg-[#DEC5FB]/50 text-[#524187] font-medium truncate cursor-pointer"
                    >
                      {ag.time} {ag.title}
                    </button>
                  ))}
                  {dayAcademic.slice(0, 1).map((ac) => (
                    <div
                      key={ac.id}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-[#B1C96C]/25 text-[#4D6315] truncate"
                    >
                      {ac.title}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum ada Agenda Kegiatan"
          description="Catat rapat prodi, kuliah tamu, jadwal akreditasi, atau kegiatan lapangan."
          actionLabel={canEdit ? 'Tambah Agenda' : undefined}
          onAction={canEdit ? () => openCreate() : undefined}
        />
      ) : (
        <div className="bg-white border border-[#EAE6F0] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                <th className="py-3 px-4">Tanggal & Jam</th>
                <th className="py-3 px-4">Nama Kegiatan</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Lokasi & PIC</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE6F0]">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-[#F8F7FB]/60">
                  <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                    <p className="font-medium text-[#302B3A]">{a.date}</p>
                    <p className="text-[11px] text-[#77727F]">{a.time}</p>
                  </td>
                  <td className="py-3 px-4 font-medium text-[#302B3A]">{a.title}</td>
                  <td className="py-3 px-4 text-[#77727F]">{a.category}</td>
                  <td className="py-3 px-4 text-[#77727F]">
                    {a.location || '-'} · PIC: {a.pic}
                  </td>
                  <td className="py-3 px-4">
                    <StatusText label={a.status} tone={getToneForStatus(a.status)} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEdit(a)}
                        className="p-1.5 rounded hover:bg-[#F8F7FB] cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isAdminOrLeader && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteProdiDoc('agendas', a.id);
                          await loadData();
                        }}
                        className="p-1.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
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

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Agenda Kegiatan' : 'Tambah Agenda Kegiatan'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Nama Kegiatan *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Kategori</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            >
              {AGENDA_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as AgendaItem['status'] })
              }
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            >
              <option value="Terjadwal">Terjadwal</option>
              <option value="Berlangsung">Berlangsung</option>
              <option value="Selesai">Selesai</option>
              <option value="Dibatalkan">Dibatalkan</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Tanggal *</label>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Jam *</label>
            <input
              type="time"
              required
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Lokasi</label>
            <input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Penanggung Jawab (PIC) *</label>
            <input
              required
              value={form.pic}
              onChange={(e) => setForm({ ...form, pic: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Tautkan Program Kerja</label>
            <select
              value={form.programWorkId}
              onChange={(e) => setForm({ ...form, programWorkId: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            >
              <option value="">-- Opsional --</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Peserta</label>
            <input
              value={form.participants}
              onChange={(e) => setForm({ ...form, participants: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div className="md:col-span-2 flex items-center gap-2">
            <input
              value={form.attachmentUrl}
              onChange={(e) => setForm({ ...form, attachmentUrl: e.target.value })}
              placeholder="URL Lampiran / Undangan"
              className="flex-1 px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#EAE6F0] bg-[#F8F7FB] cursor-pointer">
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
                    const up = await uploadProdiFile('agenda', file);
                    setForm((prev) => ({ ...prev, attachmentUrl: up.fileUrl }));
                  } finally {
                    setUploading(false);
                  }
                }}
              />
            </label>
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
              Simpan Agenda
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
