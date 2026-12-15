export const PRODI_ID = 'd3-pengawasan-epidemiologi' as const;
export const INSTITUTION_NAME = 'Poltekkes Kemenkes Palembang';
export const PROGRAM_NAME = 'D3 Pengawasan Epidemiologi';
export const DEGREE_LEVEL = 'Diploma Tiga (D3)';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'risanuramalia8@gmail.com';
export const OFFICIAL_LOGO_PATH = '/assets/aistudio/logo_polkesbang_40744e42.png';
export const BOTANICAL_ACCENT_PATH = '/assets/aistudio/image_86cc6871.png';

export type UserRole =
  | 'Super Admin'
  | 'Admin Program Studi'
  | 'Kaprodi'
  | 'Sekretaris Prodi'
  | 'Penanggung Jawab Modul/Indikator'
  | 'Dosen/Tim'
  | 'Reviewer/Pimpinan';

export const USER_ROLES: UserRole[] = [
  'Super Admin',
  'Admin Program Studi',
  'Kaprodi',
  'Sekretaris Prodi',
  'Penanggung Jawab Modul/Indikator',
  'Dosen/Tim',
  'Reviewer/Pimpinan',
];

export type UserStatus = 'active' | 'pending' | 'inactive';

export interface BaseProdiDoc {
  id: string;
  prodiId: typeof PRODI_ID;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdBy: string;
  updatedBy: string;
}

export interface UserAccount extends BaseProdiDoc {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  nip?: string;
  role: UserRole;
  status: UserStatus;
  assignedModules: string[];
  inviteId?: string;
}

export interface UserDirectoryEntry extends BaseProdiDoc {
  uid: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  assignedModules: string[];
  inviteId?: string;
}

export interface UserInvitation extends BaseProdiDoc {
  email: string;
  displayName: string;
  role: UserRole;
  status: 'pending' | 'claimed';
  claimedUid?: string;
  notes?: string;
}

export interface UserAssignment extends BaseProdiDoc {
  userId: string;
  userName: string;
  moduleKey: string;
  scopeLabel: string;
}

export interface StudyProgramProfile extends BaseProdiDoc {
  institutionName: string;
  programName: string;
  degreeLevel: string;
  vision?: string;
  mission?: string;
  objectives?: string;
  targets?: string;
  strategies?: string;
  graduateProfile?: string;
  accreditation?: string;
  accreditationValidUntil?: string;
  kaprodiName?: string;
  sekprodiName?: string;
  address?: string;
  email?: string;
  phone?: string;
  establishedYear?: string;
  activeAcademicYear?: string;
  reportingPeriod?: string;
}

export type ProgramWorkStatus =
  | 'Belum dimulai'
  | 'Berjalan'
  | 'Selesai'
  | 'Tertunda'
  | 'Dibatalkan';

export interface ProgramWork extends BaseProdiDoc {
  code: string;
  name: string;
  year: number;
  semester: 'Ganjil' | 'Genap' | 'Tahunan';
  category: string;
  objective?: string;
  targetAudience?: string;
  successIndicator?: string;
  targetValue?: string;
  pic: string;
  teamMembers?: string[];
  startDate?: string;
  endDate?: string;
  budget: number;
  realization: number;
  progress: number;
  status: ProgramWorkStatus;
  priority?: boolean;
  obstacles?: string;
  followUp?: string;
  evidenceDocId?: string;
  evidenceUrl?: string;
}

export interface ProgramSubActivity extends BaseProdiDoc {
  programWorkId: string;
  title: string;
  pic: string;
  dueDate?: string;
  status: 'Belum dimulai' | 'Berjalan' | 'Selesai' | 'Tertunda';
  notes?: string;
}

export interface PerformanceIndicator extends BaseProdiDoc {
  code: string;
  name: string;
  operationalDefinition?: string;
  category: string;
  polarity: 'positif' | 'negatif';
  periodType: 'Bulanan' | 'Triwulanan' | 'Semesteran' | 'Tahunan';
  year: number;
  annualTarget: number;
  quarterlyTarget?: number;
  realization?: number;
  hasRealizationData: boolean;
  unit: string;
  pic: string;
  dataSource?: string;
  evidenceDocId?: string;
  evidenceUrl?: string;
  evaluation?: string;
  followUp?: string;
  followUpCompleted?: boolean;
}

export interface IndicatorRealization extends BaseProdiDoc {
  indicatorId: string;
  periodLabel: string;
  value: number;
  evidenceUrl?: string;
  notes?: string;
}

export interface IndicatorEvaluation extends BaseProdiDoc {
  indicatorId: string;
  periodLabel: string;
  findings: string;
  recommendation?: string;
  status: 'Terbuka' | 'Dalam Proses' | 'Selesai';
}

export type AgendaCategory =
  | 'Rapat'
  | 'Kegiatan akademik'
  | 'Penelitian'
  | 'Pengabdian kepada masyarakat'
  | 'Kerja sama'
  | 'Akreditasi'
  | 'Penjaminan mutu'
  | 'Kegiatan institusi'
  | 'Kegiatan program studi';

export const AGENDA_CATEGORIES: AgendaCategory[] = [
  'Rapat',
  'Kegiatan akademik',
  'Penelitian',
  'Pengabdian kepada masyarakat',
  'Kerja sama',
  'Akreditasi',
  'Penjaminan mutu',
  'Kegiatan institusi',
  'Kegiatan program studi',
];

export interface AgendaItem extends BaseProdiDoc {
  title: string;
  category: string;
  date: string;
  time: string;
  location?: string;
  pic: string;
  participants?: string;
  description?: string;
  status: 'Terjadwal' | 'Berlangsung' | 'Selesai' | 'Dibatalkan';
  programWorkId?: string;
  attachmentUrl?: string;
}

export interface CurriculumItem extends BaseProdiDoc {
  name: string;
  year: string;
  status: 'Aktif' | 'Arsip' | 'Draft';
  totalCredits: number;
  graduateProfile?: string;
  notes?: string;
}

export interface CourseItem extends BaseProdiDoc {
  curriculumId: string;
  code: string;
  name: string;
  credits: number;
  theoryCredits?: number;
  practiceCredits?: number;
  semester: number;
  lecturerName?: string;
  cplCodes?: string[];
}

export interface CplItem extends BaseProdiDoc {
  code: string;
  category: string;
  description: string;
}

export interface CpmkItem extends BaseProdiDoc {
  courseCode: string;
  cplCode: string;
  code: string;
  description: string;
  subCpmk?: string;
}

export type RpsStatus =
  | 'Belum tersedia'
  | 'Draft'
  | 'Menunggu Verifikasi'
  | 'Perlu Revisi'
  | 'Disetujui'
  | 'Berlaku';

export const RPS_STATUSES: RpsStatus[] = [
  'Belum tersedia',
  'Draft',
  'Menunggu Verifikasi',
  'Perlu Revisi',
  'Disetujui',
  'Berlaku',
];

export interface RpsItem extends BaseProdiDoc {
  courseCode: string;
  courseName: string;
  credits: number;
  semester: number;
  lecturer: string;
  cpl?: string;
  cpmk?: string;
  learningMethod?: string;
  materials?: string;
  assessment?: string;
  references?: string;
  fileUrl?: string;
  status: RpsStatus;
}

export const ACADEMIC_CALENDAR_TYPES = [
  'Awal semester',
  'Registrasi',
  'Perkuliahan',
  'Praktikum',
  'UTS',
  'UAS',
  'PBL',
  'Praktik lapangan',
  'Ujian kompetensi',
  'Yudisium',
  'Wisuda',
  'Libur akademik',
] as const;

export interface AcademicCalendarItem extends BaseProdiDoc {
  academicYear: string;
  semester: string;
  activityType: string;
  title: string;
  startDate: string;
  endDate: string;
  notes?: string;
}

export interface PblActivity extends BaseProdiDoc {
  theme: string;
  caseTitle?: string;
  learningObjective?: string;
  courseName: string;
  semester: number;
  scheduleDate: string;
  facilitator: string;
  studentGroup?: string;
  participantsCount?: number;
  resultSummary?: string;
  evaluation?: string;
  obstacles?: string;
  documentationUrl?: string;
  status: string;
}

export interface LectureMonitoringItem extends BaseProdiDoc {
  courseName: string;
  lecturerName: string;
  semester?: number;
  plannedMeetings: number;
  completedMeetings: number;
  topicSummary?: string;
  obstacles?: string;
  evaluation?: string;
}

export interface AcademicEvaluationItem extends BaseProdiDoc {
  aspect: string;
  period: string;
  resultSummary: string;
  recommendation?: string;
  pic: string;
  followUp?: string;
  status: string;
}

export const PARTNER_CATEGORIES = [
  'Perguruan tinggi',
  'Rumah sakit',
  'Puskesmas',
  'Dinas kesehatan',
  'Instansi pemerintah',
  'Industri',
  'Organisasi profesi',
  'Lembaga pendidikan',
  'Lembaga penelitian',
  'Mitra lainnya',
] as const;

export interface PartnerItem extends BaseProdiDoc {
  name: string;
  category: string;
  address?: string;
  contactPerson?: string;
  contactRole?: string;
  email?: string;
  phone?: string;
  cooperationField: string;
}

export interface CooperationDocument extends BaseProdiDoc {
  docNumber: string;
  docType: 'MoU' | 'MoA' | 'IA';
  partnerId: string;
  partnerName: string;
  parentMouId?: string;
  scope?: string;
  signedDate: string;
  validUntil: string;
  pic?: string;
  fileUrl?: string;
  status: 'Aktif' | 'Akan Berakhir' | 'Berakhir' | 'Draft';
}

export const COOPERATION_IMPL_TYPES = [
  'Praktik mahasiswa',
  'Praktik klinik/lapangan',
  'Magang',
  'Penelitian bersama',
  'Pengabdian masyarakat',
  'Kuliah tamu',
  'Seminar',
  'Pelatihan',
  'Pertukaran dosen',
  'Pertukaran mahasiswa',
  'Pengembangan kurikulum',
  'Kegiatan lainnya',
] as const;

export interface CooperationImplementation extends BaseProdiDoc {
  activityName: string;
  activityType: string;
  partnerName: string;
  cooperationDocId?: string;
  date: string;
  participants?: string;
  pic: string;
  result?: string;
  benefits?: string;
  obstacles?: string;
  documentationUrl?: string;
  followUp?: string;
}

export interface CooperationReport extends BaseProdiDoc {
  title: string;
  implementationId?: string;
  partnerName: string;
  period: string;
  legalBasis?: string;
  purpose?: string;
  locationTime?: string;
  partiesInvolved?: string;
  activityForm?: string;
  narrative?: string;
  achievements?: string;
  benefits?: string;
  obstacles?: string;
  evaluation?: string;
  followUp?: string;
  conclusion?: string;
}

export const SURVEY_ASPECTS = [
  { key: 'kesesuaian', label: 'Kesesuaian pelaksanaan dengan perjanjian' },
  { key: 'komunikasi', label: 'Komunikasi dan koordinasi' },
  { key: 'administrasi', label: 'Kemudahan administrasi' },
  { key: 'ketepatanWaktu', label: 'Ketepatan waktu' },
  { key: 'profesionalisme', label: 'Profesionalisme' },
  { key: 'manfaat', label: 'Manfaat kegiatan' },
  { key: 'pencapaianTujuan', label: 'Pencapaian tujuan' },
  { key: 'keberlanjutan', label: 'Keberlanjutan kerja sama' },
  { key: 'kepuasanKeseluruhan', label: 'Kepuasan keseluruhan' },
] as const;

export interface SatisfactionSurvey extends BaseProdiDoc {
  title: string;
  year: number;
  likertScaleMax: number;
  isActive: boolean;
  description?: string;
}

export interface SurveyResponse extends BaseProdiDoc {
  surveyId: string;
  respondentName: string;
  partnerName: string;
  scores: Record<string, number>;
  averageScore: number;
  feedback?: string;
}

export interface CooperationEvaluation extends BaseProdiDoc {
  partnerName: string;
  effectiveness: string;
  benefits?: string;
  issues?: string;
  surveyScore?: number;
  recommendation?: string;
  renewalStatus: string;
  followUp?: string;
}

export const DEFAULT_ACCREDITATION_CRITERIA = [
  {
    criterionNumber: 1,
    title: 'Visi, Misi, Tujuan, dan Strategi',
    description:
      'Kejelasan, keselarasan, keterlibatan pemangku kepentingan, dan evaluasi pencapaian VMTS UPPS/Program Studi.',
  },
  {
    criterionNumber: 2,
    title: 'Kurikulum',
    description:
      'Perancangan, pelaksanaan, evaluasi, dan pemutakhiran kurikulum berbasis kompetensi sesuai SN-Dikti dan profil lulusan.',
  },
  {
    criterionNumber: 3,
    title: 'Penilaian',
    description:
      'Sistem penilaian dalam mendukung pembelajaran yang objektif, transparan, dan akuntabel (Syarat Perlu Unggul BAN-PT No. 5/2025).',
  },
  {
    criterionNumber: 4,
    title: 'Mahasiswa',
    description:
      'Rekrutmen, konseling dan dukungan mahasiswa, lingkungan kerja dan belajar mahasiswa, prestasi, dan tracer study.',
  },
  {
    criterionNumber: 5,
    title: 'Dosen, Tenaga Kependidikan, Penelitian, dan Pengabdian kepada Masyarakat',
    description:
      'Kecukupan, kualifikasi, pengembangan profesional berkelanjutan dosen & tendik, serta mutu penelitian dan PkM.',
  },
  {
    criterionNumber: 6,
    title: 'Sarana, Prasarana Pendidikan, dan Keuangan',
    description:
      'Ketersediaan sarana-prasarana pembelajaran/praktikum, sumber informasi, serta kecukupan dan akuntabilitas sumber daya keuangan.',
  },
  {
    criterionNumber: 7,
    title: 'Penjaminan Mutu',
    description:
      'Keterlaksanaan Sistem Penjaminan Mutu Internal (SPMI) siklus PPEPP secara berkelanjutan pada UPPS dan Program Studi.',
  },
  {
    criterionNumber: 8,
    title: 'Tata Kelola dan Administrasi',
    description:
      'Tata pamong, kepemimpinan, keterlibatan mahasiswa & dosen dalam tata kelola, kerja sama, dan sistem administrasi.',
  },
];

export const ACCREDITATION_UNGGUL_SUBCRITERIA = [
  { number: 1, criterionNumber: 3, title: 'Penilaian dalam Mendukung Pembelajaran' },
  { number: 2, criterionNumber: 4, title: 'Konseling dan Dukungan Mahasiswa' },
  { number: 3, criterionNumber: 4, title: 'Lingkungan Kerja dan Belajar Mahasiswa' },
  { number: 4, criterionNumber: 5, title: 'Pengembangan Profesional Berkelanjutan untuk Dosen' },
  { number: 5, criterionNumber: 5, title: 'Pengembangan Tenaga Kependidikan' },
  { number: 6, criterionNumber: 6, title: 'Sumber Informasi' },
  { number: 7, criterionNumber: 6, title: 'Sumber Daya Keuangan' },
  { number: 8, criterionNumber: 8, title: 'Keterlibatan Mahasiswa dan Dosen dalam Tata Kelola' },
  { number: 9, criterionNumber: 8, title: 'Administrasi' },
] as const;

export interface AccreditationCriterion extends BaseProdiDoc {
  criterionNumber: number;
  title: string;
  agency: string;
  instrumentVersion: string;
  description?: string;
}

export interface AccreditationElement extends BaseProdiDoc {
  criterionNumber: number;
  elementName: string;
  indicator: string;
  dataRequirement?: string;
  pic: string;
  target?: string;
  documentEvidence?: string;
  documentUrl?: string;
  linkedDocId?: string;
  status: 'Belum Siap' | 'Proses' | 'Lengkap' | 'Terverifikasi';
  notes?: string;
  followUp?: string;
}

export interface AccreditationDocumentLink extends BaseProdiDoc {
  elementId: string;
  documentId: string;
  documentTitle: string;
  sourceModule: string;
  fileUrl?: string;
}

export const PPEPP_STAGES = [
  'Penetapan',
  'Pelaksanaan',
  'Evaluasi',
  'Pengendalian',
  'Peningkatan',
] as const;

export interface QualityStandard extends BaseProdiDoc {
  code: string;
  title: string;
  ppeppStage: typeof PPEPP_STAGES[number];
  indicator?: string;
  target?: string;
  realization?: string;
  pic?: string;
  status: string;
}

export interface QualityAudit extends BaseProdiDoc {
  title: string;
  auditType: string;
  date: string;
  auditor: string;
  scope?: string;
  summary?: string;
  status: string;
}

export interface QualityFinding extends BaseProdiDoc {
  auditTitle: string;
  findingType: string;
  relatedModule?: string;
  description: string;
  rootCause?: string;
  correctivePlan?: string;
  pic: string;
  dueDate?: string;
  status: string;
}

export interface FollowUpItem extends BaseProdiDoc {
  sourceModule: string;
  title: string;
  actionPlan: string;
  pic: string;
  dueDate?: string;
  verificationNotes?: string;
  status: string;
}

export type SdmCategory = 'Dosen' | 'PLP' | 'Tendik';

export const SDM_RANK_OPTIONS: Record<SdmCategory, string[]> = {
  Dosen: ['Tenaga Pengajar', 'Asisten Ahli', 'Lektor', 'Lektor Kepala', 'Guru Besar'],
  PLP: [
    'PLP Terampil',
    'PLP Mahir',
    'PLP Penyelia',
    'PLP Ahli Pertama',
    'PLP Ahli Muda',
    'PLP Ahli Madya',
  ],
  Tendik: [
    'Tenaga Kependidikan (Tendik)',
    'Staf Administrasi Akademik',
    'Pustakawan',
    'Arsiparis',
    'Pranata Komputer / IT',
    'Teknisi / Laboran',
    'Pengelola Keuangan',
  ],
};

export function classifySdmCategory(academicRank?: string): SdmCategory {
  const rank = (academicRank || '').toLowerCase();
  if (rank.includes('plp') || rank.includes('pranata laboratorium')) {
    return 'PLP';
  }
  if (
    rank.includes('tendik') ||
    rank.includes('tenaga kependidikan') ||
    rank.includes('staf') ||
    rank.includes('administrasi') ||
    rank.includes('pustakawan') ||
    rank.includes('arsiparis') ||
    rank.includes('pranata komputer') ||
    rank.includes('teknisi') ||
    rank.includes('laboran') ||
    rank.includes('keuangan') ||
    rank.includes('operator') ||
    rank.includes('analis') ||
    rank.includes('non-dosen')
  ) {
    return 'Tendik';
  }
  return 'Dosen';
}

export interface LecturerItem extends BaseProdiDoc {
  name: string;
  nidn: string;
  education: string;
  academicRank: string;
  expertise: string;
  coursesTaught?: string;
  certification?: string;
  researchCount?: number;
  communityServiceCount?: number;
  publicationCount?: number;
  competencyTraining?: string;
}

export interface StudentStatistic extends BaseProdiDoc {
  cohortYear: string;
  newStudents: number;
  activeStudents: number;
  onLeaveStudents: number;
  graduatedStudents: number;
  onTimeGraduationCount?: number;
  averageStudyYears?: number;
  achievementsCount?: number;
  notes?: string;
}

export interface BudgetItem extends BaseProdiDoc {
  fiscalYear: number;
  programWorkId?: string;
  programWorkName?: string;
  activityName: string;
  fundingSource: string;
  ceilingAmount: number;
  realizationAmount: number;
  pic: string;
  notes?: string;
}

export const DOCUMENT_CATEGORIES = [
  'Perencanaan',
  'Program kerja',
  'Kinerja',
  'Akademik',
  'Kurikulum',
  'RPS',
  'Kerja sama',
  'MoU',
  'MoA',
  'IA',
  'Akreditasi',
  'Penjaminan mutu',
  'SDM',
  'Mahasiswa',
  'Anggaran',
  'Laporan',
] as const;

export interface ArchiveDocument extends BaseProdiDoc {
  title: string;
  category: string;
  classification?: string;
  tags?: string[];
  linkedModules?: string[];
  description?: string;
  fileName: string;
  fileUrl: string;
  storagePath: string;
  fileSize: number;
  mimeType: string;
  version: number;
}

export const REPORT_TYPES = [
  'Laporan Program Kerja',
  'Laporan Kinerja',
  'Laporan Monitoring Triwulan',
  'Laporan Akademik',
  'Laporan Kurikulum',
  'Laporan RPS',
  'Laporan PBL',
  'Laporan Kerja Sama',
  'Laporan Pelaksanaan MoU/MoA/IA',
  'Laporan Survei Kepuasan Mitra',
  'Laporan Akreditasi',
  'Laporan Penjaminan Mutu',
  'Laporan Dosen dan SDM',
  'Laporan Mahasiswa',
  'Laporan Anggaran',
  'Laporan Tahunan Program Studi',
] as const;

export interface ProdiReport extends BaseProdiDoc {
  reportType: string;
  title: string;
  period: string;
  introduction?: string;
  execution?: string;
  achievements?: string;
  evaluation?: string;
  obstacles?: string;
  followUp?: string;
  conclusion?: string;
  appendix?: string;
  status: 'Draft' | 'Final';
  version?: number;
}

export interface ReportHistoryItem extends BaseProdiDoc {
  reportId: string;
  title: string;
  version: number;
  status: string;
  snapshotSummary: string;
}

export interface NotificationItem extends BaseProdiDoc {
  targetUid: string;
  title: string;
  message: string;
  module: string;
  isRead: boolean;
}

export interface ActivityLog {
  id: string;
  prodiId: typeof PRODI_ID;
  actorUid: string;
  actorName: string;
  action: string;
  collectionName: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface SystemSettings extends BaseProdiDoc {
  logoSize: 'small' | 'medium' | 'large';
  activeAcademicYear: string;
  reportingPeriod: string;
  welcomeNote?: string;
}
