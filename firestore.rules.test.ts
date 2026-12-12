/**
 * Security Rules Specification & Verification Matrix for PRODI MANAGEMENT SYSTEM
 * D3 Pengawasan Epidemiologi - Poltekkes Kemenkes Palembang
 *
 * Verifies all 12 Dirty Dozen attack payloads against Firestore Rules invariants.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: {
    uid: string;
    email: string;
    emailVerified: boolean;
    role: string;
    status: 'active' | 'pending' | 'none';
  };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Self-Privilege Escalation on user registration',
    operation: 'create',
    path: '/users/user123',
    actor: { uid: 'user123', email: 'dosen@poltekkes.ac.id', emailVerified: true, role: 'none', status: 'none' },
    payload: { uid: 'user123', prodiId: 'd3-pengawasan-epidemiologi', role: 'Super Admin', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Role Mutation on Self-Update',
    operation: 'update',
    path: '/users/user123',
    actor: { uid: 'user123', email: 'dosen@poltekkes.ac.id', emailVerified: true, role: 'Dosen/Tim', status: 'active' },
    payload: { role: 'Kaprodi' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Unverified Email Spoofing of Bootstrapped Admin',
    operation: 'list',
    path: '/users',
    actor: { uid: 'spoof1', email: 'risanuramalia8@gmail.com', emailVerified: false, role: 'none', status: 'none' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Pending User Data Read on programWorks',
    operation: 'list',
    path: '/programWorks',
    actor: { uid: 'pending1', email: 'baru@poltekkes.ac.id', emailVerified: true, role: 'Dosen/Tim', status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Shadow Ghost Field Injection in programWorks',
    operation: 'create',
    path: '/programWorks/pw_01',
    actor: { uid: 'admin1', email: 'admin@poltekkes.ac.id', emailVerified: true, role: 'Admin Program Studi', status: 'active' },
    payload: { id: 'pw_01', prodiId: 'd3-pengawasan-epidemiologi', adminOverride: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: '/programWorks/invalid..id!@#',
    actor: { uid: 'admin1', email: 'admin@poltekkes.ac.id', emailVerified: true, role: 'Admin Program Studi', status: 'active' },
    payload: { id: 'invalid..id!@#' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Cross-Prodi Tenant Injection',
    operation: 'create',
    path: '/performanceIndicators/ind_01',
    actor: { uid: 'admin1', email: 'admin@poltekkes.ac.id', emailVerified: true, role: 'Admin Program Studi', status: 'active' },
    payload: { id: 'ind_01', prodiId: 'prodi-lain' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Timestamp Forgery on Agenda Create',
    operation: 'create',
    path: '/agendas/ag_01',
    actor: { uid: 'admin1', email: 'admin@poltekkes.ac.id', emailVerified: true, role: 'Admin Program Studi', status: 'active' },
    payload: { id: 'ag_01', prodiId: 'd3-pengawasan-epidemiologi', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Immutable createdBy Tampering on Update',
    operation: 'update',
    path: '/programWorks/pw_01',
    actor: { uid: 'admin1', email: 'admin@poltekkes.ac.id', emailVerified: true, role: 'Admin Program Studi', status: 'active' },
    payload: { createdBy: 'otherUser' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'PII Scraping on Other User Profile',
    operation: 'get',
    path: '/users/otherUser',
    actor: { uid: 'dosen1', email: 'dosen@poltekkes.ac.id', emailVerified: true, role: 'Dosen/Tim', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Audit Log Tampering',
    operation: 'delete',
    path: '/activityLogs/log_01',
    actor: { uid: 'super1', email: 'risanuramalia8@gmail.com', emailVerified: true, role: 'Super Admin', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Cross-User Notification Scraping',
    operation: 'get',
    path: '/notifications/notif_other',
    actor: { uid: 'dosen1', email: 'dosen@poltekkes.ac.id', emailVerified: true, role: 'Dosen/Tim', status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
];
