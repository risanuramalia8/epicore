import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MailPlus, Save, Shield, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import {
  createProdiDoc,
  deleteProdiDoc,
  emailToInviteId,
  listProdiCollection,
  listRecentActivityLogs,
  sanitizeOptStr,
  sanitizeStr,
  updateProdiDoc,
} from '../firebase';
import {
  type ActivityLog,
  USER_ROLES,
  type UserAccount,
  type UserInvitation,
  type UserRole,
  type UserStatus,
} from '../types/prodi';
import {
  LoadingSkeleton,
  Modal,
  ProdiLogo,
  StatusText,
  getToneForStatus,
} from '../components/ui/DataControls';

export function PengaturanPage() {
  const { isActiveStaff, isSuperAdmin, isAdminOrLeader, settings, refreshCoreData } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'pengguna';

  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [invitations, setInvitations] = useState<UserInvitation[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [savingInvite, setSavingInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    displayName: '',
    role: 'Dosen/Tim' as UserRole,
    notes: '',
  });

  const [logoSize, setLogoSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [academicYear, setAcademicYear] = useState('2025/2026');
  const [reportingPeriod, setReportingPeriod] = useState('Semester Genap');
  const [welcomeNote, setWelcomeNote] = useState('');

  const loadAll = async () => {
    if (!isActiveStaff) return;
    setLoading(true);
    try {
      const [logList, userList, inviteList] = await Promise.all([
        listRecentActivityLogs(40),
        isAdminOrLeader ? listProdiCollection<UserAccount>('users') : Promise.resolve([]),
        isAdminOrLeader ? listProdiCollection<UserInvitation>('userInvitations') : Promise.resolve([]),
      ]);
      setLogs(logList as ActivityLog[]);
      setUsers(userList);
      setInvitations(inviteList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (settings) {
      setLogoSize(settings.logoSize || 'medium');
      setAcademicYear(settings.activeAcademicYear || '2025/2026');
      setReportingPeriod(settings.reportingPeriod || 'Semester Genap');
      setWelcomeNote(settings.welcomeNote || '');
    }
  }, [settings]);

  useEffect(() => {
    void loadAll();
  }, [isActiveStaff, isAdminOrLeader]);

  const handleUpdateUser = async (uid: string, role: UserRole, status: UserStatus) => {
    if (!isSuperAdmin) {
      showToast('Hanya Super Admin yang dapat mengubah peran dan status pengguna.', 'error');
      return;
    }
    await updateProdiDoc('users', uid, { role, status }, `Mengubah peran pengguna menjadi ${role} (${status})`);
    await updateProdiDoc('userDirectory', uid, { role, status });
    showToast('Hak akses pengguna diperbarui.');
    await loadAll();
  };

  const handleAddUserEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      showToast('Hanya Super Admin yang dapat menambahkan email pengguna.', 'error');
      return;
    }
    const cleanEmail = sanitizeStr(inviteForm.email, 160).toLowerCase();
    const cleanName = sanitizeStr(inviteForm.displayName, 120) || cleanEmail.split('@')[0] || 'Pengguna';
    const cleanNotes = sanitizeOptStr(inviteForm.notes, 500);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToast('Masukkan alamat email Google yang valid.', 'error');
      return;
    }

    setSavingInvite(true);
    try {
      const existingUser = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existingUser) {
        await updateProdiDoc(
          'users',
          existingUser.uid,
          { role: inviteForm.role, status: 'active' },
          `Mengaktifkan akun ${cleanEmail} dengan peran ${inviteForm.role}`
        );
        await updateProdiDoc('userDirectory', existingUser.uid, {
          role: inviteForm.role,
          status: 'active',
        });
        showToast(`Akun ${cleanEmail} sudah terdaftar dan langsung diaktifkan sebagai ${inviteForm.role}.`);
      } else {
        const inviteId = await emailToInviteId(cleanEmail);
        const existingInvite = invitations.find((inv) => inv.id === inviteId);
        if (existingInvite && existingInvite.status === 'pending') {
          await updateProdiDoc(
            'userInvitations',
            inviteId,
            {
              displayName: cleanName,
              role: inviteForm.role,
              notes: cleanNotes,
            },
            `Memperbarui undangan pra-persetujuan untuk ${cleanEmail} (${inviteForm.role})`
          );
          showToast(`Pra-persetujuan email ${cleanEmail} diperbarui.`);
        } else {
          if (existingInvite && existingInvite.status === 'claimed') {
            await deleteProdiDoc('userInvitations', inviteId);
          }
          await createProdiDoc<UserInvitation>(
            'userInvitations',
            inviteId,
            {
              email: cleanEmail,
              displayName: cleanName,
              role: inviteForm.role,
              status: 'pending',
              notes: cleanNotes,
            },
            `Menambahkan email pra-persetujuan ${cleanEmail} (${inviteForm.role})`
          );
          showToast(`Email ${cleanEmail} ditambahkan. Pengguna akan otomatis aktif saat login Google.`);
        }
      }
      setInviteForm({ email: '', displayName: '', role: 'Dosen/Tim', notes: '' });
      setInviteModalOpen(false);
      await loadAll();
    } catch {
      showToast('Gagal menyimpan email pengguna.', 'error');
    } finally {
      setSavingInvite(false);
    }
  };

  const handleDeleteInvitation = async (inv: UserInvitation) => {
    if (!isSuperAdmin) return;
    await deleteProdiDoc(
      'userInvitations',
      inv.id,
      `Menghapus email pra-persetujuan ${inv.email}`
    );
    showToast('Daftar email pra-persetujuan dihapus.');
    await loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminOrLeader) {
      showToast('Hanya Admin atau Pimpinan yang dapat mengubah pengaturan sistem.', 'error');
      return;
    }
    await updateProdiDoc(
      'systemSettings',
      'main',
      {
        logoSize,
        activeAcademicYear: sanitizeStr(academicYear, 32),
        reportingPeriod: sanitizeStr(reportingPeriod, 64),
        welcomeNote: sanitizeOptStr(welcomeNote, 500),
      },
      `Memperbarui pengaturan tampilan (ukuran logo: ${logoSize})`
    );
    await refreshCoreData();
    showToast('Pengaturan sistem berhasil disimpan.');
  };

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#524187]">Pengaturan Sistem & Hak Akses</h1>
          <p className="text-xs text-[#77727F]">
            Manajemen 7 peran RBAC, pengaturan ukuran logo resmi Poltekkes, dan audit trail aktivitas
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-[#EAE6F0] rounded-lg w-fit">
          {[
            { id: 'pengguna', label: 'Pengguna & Hak Akses' },
            { id: 'tampilan', label: 'Logo & Periode Aktif' },
            { id: 'audit', label: `Audit Trail (${logs.length})` },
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

      {tab === 'pengguna' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#524187] font-medium">
                <Shield className="w-4 h-4 shrink-0" />
                <span>Daftar Akun Pengguna Program Studi D3 Pengawasan Epidemiologi</span>
              </div>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#524187] text-white text-xs font-semibold hover:bg-[#433471] transition-colors cursor-pointer w-fit"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Tambah Email Pengguna
                </button>
              )}
            </div>
            {!isAdminOrLeader ? (
              <p className="text-xs text-[#77727F] py-6">
                Hanya Super Admin, Admin Prodi, Kaprodi, dan Sekretaris Prodi yang dapat melihat daftar pengguna.
              </p>
            ) : users.length === 0 ? (
              <p className="text-xs text-[#77727F] py-6">Belum ada pengguna terdaftar.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                      <th className="py-2.5 px-3">Nama & Email</th>
                      <th className="py-2.5 px-3">Peran RBAC</th>
                      <th className="py-2.5 px-3">Status Akses</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE6F0]">
                    {users.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-[#302B3A]">{u.displayName}</p>
                          <p className="text-[11px] text-[#77727F]">{u.email}</p>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            disabled={!isSuperAdmin}
                            value={u.role}
                            onChange={(e) => void handleUpdateUser(u.uid, e.target.value as UserRole, u.status)}
                            className="px-2.5 py-1.5 border border-[#EAE6F0] rounded-lg bg-white disabled:bg-[#F8F7FB]"
                          >
                            {USER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            disabled={!isSuperAdmin}
                            value={u.status}
                            onChange={(e) => void handleUpdateUser(u.uid, u.role, e.target.value as UserStatus)}
                            className="px-2.5 py-1.5 border border-[#EAE6F0] rounded-lg bg-white disabled:bg-[#F8F7FB]"
                          >
                            <option value="active">Aktif</option>
                            <option value="pending">Menunggu Persetujuan</option>
                            <option value="inactive">Nonaktif</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {isAdminOrLeader && (
            <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#524187] font-medium">
                  <MailPlus className="w-4 h-4 shrink-0" />
                  <span>Daftar Email Pra-Persetujuan ({invitations.length})</span>
                </div>
                <span className="text-[11px] text-[#77727F]">
                  Otomatis aktif dengan peran yang ditentukan saat login Google pertama
                </span>
              </div>

              {invitations.length === 0 ? (
                <p className="text-xs text-[#77727F] py-4">
                  Belum ada email pra-persetujuan. Klik &ldquo;Tambah Email Pengguna&rdquo; untuk mendaftarkan email dosen atau tim sebelum mereka login.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F7FB] border-b border-[#EAE6F0] text-[#77727F] font-semibold">
                        <th className="py-2.5 px-3">Nama & Email Google</th>
                        <th className="py-2.5 px-3">Peran Ditetapkan</th>
                        <th className="py-2.5 px-3">Status</th>
                        {isSuperAdmin && <th className="py-2.5 px-3 text-right">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE6F0]">
                      {invitations.map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-2.5 px-3">
                            <p className="font-semibold text-[#302B3A]">{inv.displayName}</p>
                            <p className="text-[11px] text-[#77727F]">{inv.email}</p>
                            {inv.notes && (
                              <p className="text-[11px] text-[#77727F] mt-0.5">{inv.notes}</p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[#302B3A]">{inv.role}</td>
                          <td className="py-2.5 px-3">
                            <StatusText
                              label={inv.status === 'claimed' ? 'Sudah Bergabung' : 'Menunggu Login'}
                              tone={inv.status === 'claimed' ? 'success' : 'warning'}
                            />
                          </td>
                          {isSuperAdmin && (
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => void handleDeleteInvitation(inv)}
                                className="p-1.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                                title="Hapus dari daftar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'tampilan' && (
        <form onSubmit={handleSaveSettings} className="bg-white border border-[#EAE6F0] rounded-xl p-6 max-w-xl space-y-4 text-xs">
          <div>
            <label className="block font-medium mb-2">Pengaturan Ukuran Logo Resmi Poltekkes</label>
            <div className="p-4 rounded-lg bg-[#F8F7FB] border border-[#EAE6F0] flex items-center justify-between gap-4 mb-3">
              <ProdiLogo size={logoSize} />
              <span className="text-[11px] text-[#77727F]">Pratinjau ukuran header</span>
            </div>
            <div className="flex gap-2">
              {(['small', 'medium', 'large'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setLogoSize(sz)}
                  className={`px-4 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                    logoSize === sz ? 'bg-[#524187] text-white border-[#524187]' : 'border-[#EAE6F0] text-[#302B3A]'
                  }`}
                >
                  {sz === 'small' ? 'Kecil' : sz === 'medium' ? 'Sedang' : 'Besar'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Tahun Akademik Aktif</label>
              <input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            </div>
            <div>
              <label className="block font-medium mb-1">Periode Pelaporan</label>
              <input value={reportingPeriod} onChange={(e) => setReportingPeriod(e.target.value)} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1">Catatan Sambutan Dashboard</label>
            <textarea rows={2} value={welcomeNote} onChange={(e) => setWelcomeNote(e.target.value)} className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg" />
          </div>

          {isAdminOrLeader && (
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer">
              <Save className="w-4 h-4" /> Simpan Pengaturan
            </button>
          )}
        </form>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-[#EAE6F0] rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#302B3A]">Audit Trail Aktivitas Sistem (Append-Only)</h2>
          {logs.length === 0 ? (
            <p className="text-xs text-[#77727F] py-6 text-center">Belum ada riwayat aktivitas.</p>
          ) : (
            <div className="divide-y divide-[#EAE6F0] text-xs">
              {logs.map((l) => (
                <div key={l.id} className="py-2.5 flex justify-between gap-3">
                  <div>
                    <p className="font-medium text-[#302B3A]">{l.summary}</p>
                    <p className="text-[11px] text-[#77727F]">
                      Oleh: {l.actorName} · Koleksi: {l.collectionName} · ID: {l.targetId}
                    </p>
                  </div>
                  <StatusText label={l.action} tone={getToneForStatus(l.action)} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <Modal
        open={inviteModalOpen}
        title="Tambah Email Pengguna"
        onClose={() => setInviteModalOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddUserEmail} className="space-y-4 text-xs">
          <p className="text-[#77727F] leading-relaxed">
            Daftarkan alamat email Google dosen atau staf Program Studi. Saat pengguna login pertama kali dengan email ini, akses dan peran RBAC akan langsung aktif otomatis.
          </p>
          <div>
            <label className="block font-medium mb-1">Email Google *</label>
            <input
              type="email"
              required
              value={inviteForm.email}
              onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
              placeholder="nama.dosen@gmail.com"
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Nama Lengkap *</label>
            <input
              required
              value={inviteForm.displayName}
              onChange={(e) => setInviteForm({ ...inviteForm, displayName: e.target.value })}
              placeholder="Contoh: Dr. Budi Santoso, M.Epid"
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Peran RBAC *</label>
            <select
              value={inviteForm.role}
              onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as UserRole })}
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg bg-white"
            >
              {USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Catatan (Opsional)</label>
            <input
              value={inviteForm.notes}
              onChange={(e) => setInviteForm({ ...inviteForm, notes: e.target.value })}
              placeholder="Misal: Koordinator RPS / Tim Akreditasi"
              className="w-full px-3 py-2 border border-[#EAE6F0] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#EAE6F0]">
            <button
              type="button"
              onClick={() => setInviteModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#EAE6F0] text-[#77727F] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingInvite}
              className="px-5 py-2 rounded-lg bg-[#524187] text-white font-semibold cursor-pointer disabled:opacity-60"
            >
              {savingInvite ? 'Menyimpan...' : 'Simpan Email'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
