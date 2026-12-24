export type CampaignStatus = 'Aktif' | 'Selesai' | 'Diaudit';

export type DonationSourceCategory =
  | 'Individu Tempatan'
  | 'Korporat'
  | 'Kutipan Awam'
  | 'Sumbangan Luar Negara';

export type PaymentMethod = 'Tunai' | 'Online Transfer' | 'QR Pay';

export type AsnafCategory =
  | 'B40'
  | 'Ibu Tunggal'
  | 'OKU'
  | 'Warga Emas'
  | 'Mangsa Bencana'
  | 'Anak Yatim';

export type VerificationStatus = 'Disahkan' | 'Dalam Semakan';

export type ExpenseType =
  | 'Agihan Terus kepada Penerima'
  | 'Kos Pengurusan / Logistik';

export type AidForm = 'Wang Tunai' | 'Pek Makanan' | 'Baucar' | 'Perubatan';

export type ActiveTab =
  | 'dashboard'
  | 'campaigns'
  | 'donations'
  | 'beneficiaries'
  | 'distributions'
  | 'walkin'
  | 'whatsapp'
  | 'activity-report'
  | 'reports';

export interface OrganizationProfile {
  name: string;
  rosNumber: string;
  address: string;
  phone: string;
  email: string;
  chairpersonName: string;
  treasurerName: string;
  secretaryName?: string;
}

export interface Campaign {
  id: string; // e.g., PRJ-2026-01
  name: string;
  startDate: string; // YYYY-MM-DD (internal ISO for sorting/date math)
  endDate: string; // YYYY-MM-DD
  targetAmount: number;
  status: CampaignStatus;
  description?: string;
  eventTime?: string; // e.g., 09:00 Pagi - 01:00 Petang
  location?: string; // Lokasi/Tempat aktiviti
  useExistingFund?: boolean; // True if activity uses existing NGO fund (no sasaran kutipan needed)
  whatsappGroupLink?: string; // Invite link (chat.whatsapp.com/...) or group number created by NGO
}

export interface Donation {
  id: string; // e.g., DRM-2026-001
  date: string; // YYYY-MM-DD
  donorName: string;
  sourceCategory: DonationSourceCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  receiptNo: string;
  campaignId: string;
  notes?: string;
  countryOrigin?: string; // Optional metadata for foreign donations (Sek. 14(db))
}

export type RegistrationSource = 'Berdaftar' | 'Penerima Tambahan / Walk-In';

export interface Beneficiary {
  ic: string; // Format: XXXXXX-XX-XXXX (unique key)
  fullName: string;
  phone: string;
  address: string;
  category: AsnafCategory; // Primary category (kept for backwards compatibility)
  categories?: AsnafCategory[]; // Multiple qualifying categories
  verificationStatus: VerificationStatus;
  registeredDate: string; // YYYY-MM-DD
  registrationSource?: RegistrationSource;
}

export interface Distribution {
  id: string; // e.g., AGH-2026-001
  date: string; // YYYY-MM-DD
  campaignId: string;
  expenseType: ExpenseType;
  beneficiaryIc?: string; // Required if Agihan Terus
  aidForm: AidForm; // For Kos Pengurusan, defaults to Wang Tunai or item note
  amount: number;
  voucherNo: string;
  notes: string;
  handledBy?: string; // Nama AJK bertugas
  signatureDataUrl?: string; // Base64 PNG digital signature from Walk-In canvas
  isWalkIn?: boolean;
}

export interface NgoDatabase {
  schemaVersion: number;
  exportedAt?: string;
  organization: OrganizationProfile;
  campaigns: Campaign[];
  donations: Donation[];
  beneficiaries: Beneficiary[];
  distributions: Distribution[];
}

export const CAMPAIGN_STATUSES: CampaignStatus[] = ['Aktif', 'Selesai', 'Diaudit'];

export const DONATION_CATEGORIES: DonationSourceCategory[] = [
  'Individu Tempatan',
  'Korporat',
  'Kutipan Awam',
  'Sumbangan Luar Negara',
];

export const PAYMENT_METHODS: PaymentMethod[] = ['Tunai', 'Online Transfer', 'QR Pay'];

export const ASNAF_CATEGORIES: AsnafCategory[] = [
  'B40',
  'Ibu Tunggal',
  'OKU',
  'Warga Emas',
  'Mangsa Bencana',
  'Anak Yatim',
];

export const VERIFICATION_STATUSES: VerificationStatus[] = ['Disahkan', 'Dalam Semakan'];

export const EXPENSE_TYPES: ExpenseType[] = [
  'Agihan Terus kepada Penerima',
  'Kos Pengurusan / Logistik',
];

export const AID_FORMS: AidForm[] = ['Wang Tunai', 'Pek Makanan', 'Baucar', 'Perubatan'];
