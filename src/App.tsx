import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  HandCoins,
  HandHeart,
  LayoutDashboard,
  Menu,
  MessageCircle,
  ShieldCheck,
  UserPlus,
  Users,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  ActiveTab,
  Beneficiary,
  Campaign,
  Distribution,
  Donation,
  NgoDatabase,
  OrganizationProfile,
} from './types/ngo';
import { PDPA_STORAGE_KEY, SEED_DATABASE, STORAGE_KEY } from './data/seedData';
import { validateImportedDatabase } from './utils/formatters';
import { DashboardView } from './components/DashboardView';
import { CampaignsView } from './components/CampaignsView';
import { DonationsView } from './components/DonationsView';
import { BeneficiariesView } from './components/BeneficiariesView';
import { DistributionsView } from './components/DistributionsView';
import { WalkInView } from './components/WalkInView';
import { WhatsAppBroadcastView } from './components/WhatsAppBroadcastView';
import { ActivityReportView } from './components/ActivityReportView';
import { ReportsView } from './components/ReportsView';
import { ConfirmModal } from './components/ConfirmModal';
import { PrintVoucherModal } from './components/PrintVoucherModal';
import { BeneficiaryHistoryModal } from './components/BeneficiaryHistoryModal';

interface ToastState {
  message: string;
  variant: 'success' | 'error';
}

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel: string;
  variant: 'danger' | 'primary';
  action: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard Utama',
    shortDesc: 'Ringkasan eksekutif & pematuhan ROS',
    icon: LayoutDashboard,
  },
  {
    id: 'campaigns',
    label: 'Kempen & Projek',
    shortDesc: 'Modul A — Pengasingan dana mengikut projek',
    icon: FolderKanban,
  },
  {
    id: 'donations',
    label: 'Rekod Kutipan',
    shortDesc: 'Modul B — Penderma & Seksyen 14(db)',
    icon: HandCoins,
  },
  {
    id: 'beneficiaries',
    label: 'Penerima Manfaat',
    shortDesc: 'Modul C — Semakan No. KP & privasi PDPA',
    icon: Users,
  },
  {
    id: 'distributions',
    label: 'Agihan & Belanja',
    shortDesc: 'Modul D — Agihan terus, kos urus & slip akuan',
    icon: HandHeart,
  },
  {
    id: 'walkin',
    label: 'Daftar Walk-In',
    shortDesc: 'Daftar Walk-In (Hari Aktiviti) — Pendaftaran & tandatangan di tapak',
    icon: UserPlus,
  },
  {
    id: 'whatsapp',
    label: 'Hebahan WhatsApp',
    shortDesc: 'Hebahan maklumat aktiviti pukal & giliran penghantaran',
    icon: MessageCircle,
  },
  {
    id: 'activity-report',
    label: 'Laporan Aktiviti',
    shortDesc: 'Penjana laporan rasmi pasca-aktiviti (PDF & CSV)',
    icon: FileText,
  },
  {
    id: 'reports',
    label: 'Laporan & Eksport',
    shortDesc: 'Audit, persediaan eROSES & sandaran JSON',
    icon: FileSpreadsheet,
  },
];

function loadInitialDatabase(): NgoDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_DATABASE;
    const parsed = JSON.parse(raw);
    if (validateImportedDatabase(parsed)) {
      return {
        ...parsed,
        organization: parsed.organization || SEED_DATABASE.organization,
        schemaVersion: parsed.schemaVersion || 1,
      };
    }
    return SEED_DATABASE;
  } catch {
    return SEED_DATABASE;
  }
}

function loadInitialPdpaMode(): boolean {
  try {
    const raw = localStorage.getItem(PDPA_STORAGE_KEY);
    return raw === 'true';
  } catch {
    return false;
  }
}

export default function App() {
  const [db, setDb] = useState<NgoDatabase>(loadInitialDatabase);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [pdpaMode, setPdpaMode] = useState<boolean>(loadInitialPdpaMode);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [printVoucherId, setPrintVoucherId] = useState<string | null>(null);
  const [historyBeneficiaryIc, setHistoryBeneficiaryIc] = useState<string | null>(null);
  const [reportCampaignId, setReportCampaignId] = useState<string>(
    () => loadInitialDatabase().campaigns[0]?.id || ''
  );
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [db]);

  useEffect(() => {
    try {
      localStorage.setItem(PDPA_STORAGE_KEY, String(pdpaMode));
    } catch {
      // Ignore storage issues
    }
  }, [pdpaMode]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = (message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  // Campaign CRUD
  const handleSaveCampaign = (campaign: Campaign, isEdit: boolean) => {
    setDb((prev) => ({
      ...prev,
      campaigns: isEdit
        ? prev.campaigns.map((c) => (c.id === campaign.id ? campaign : c))
        : [campaign, ...prev.campaigns],
    }));
    notify(isEdit ? `Kempen ${campaign.id} dikemaskini.` : `Kempen ${campaign.id} didaftarkan.`);
  };

  const handleRequestDeleteCampaign = (campaign: Campaign) => {
    const linkedDonations = db.donations.filter((d) => d.campaignId === campaign.id).length;
    const linkedDist = db.distributions.filter((x) => x.campaignId === campaign.id).length;
    const warning =
      linkedDonations > 0 || linkedDist > 0
        ? ` Kempen ini mempunyai ${linkedDonations} rekod kutipan dan ${linkedDist} rekod agihan yang berkaitan.`
        : '';

    setConfirmState({
      title: 'Padam Kempen',
      message: `Adakah anda pasti mahu memadam kempen "${campaign.name}" (${campaign.id})?${warning}`,
      confirmLabel: 'Padam Kempen',
      variant: 'danger',
      action: () => {
        setDb((prev) => ({
          ...prev,
          campaigns: prev.campaigns.filter((c) => c.id !== campaign.id),
        }));
        setConfirmState(null);
        notify(`Kempen ${campaign.id} telah dipadam.`);
      },
    });
  };

  // Donation CRUD
  const handleSaveDonation = (donation: Donation, isEdit: boolean) => {
    setDb((prev) => ({
      ...prev,
      donations: isEdit
        ? prev.donations.map((d) => (d.id === donation.id ? donation : d))
        : [donation, ...prev.donations],
    }));
    notify(
      isEdit ? `Rekod kutipan ${donation.id} dikemaskini.` : `Kutipan ${donation.id} direkodkan.`
    );
  };

  const handleRequestDeleteDonation = (donation: Donation) => {
    setConfirmState({
      title: 'Padam Rekod Kutipan',
      message: `Adakah anda pasti mahu memadam rekod sumbangan ${donation.id} daripada "${donation.donorName}" (No. Resit: ${donation.receiptNo})?`,
      confirmLabel: 'Padam Rekod',
      variant: 'danger',
      action: () => {
        setDb((prev) => ({
          ...prev,
          donations: prev.donations.filter((d) => d.id !== donation.id),
        }));
        setConfirmState(null);
        notify(`Rekod kutipan ${donation.id} telah dipadam.`);
      },
    });
  };

  // Beneficiary CRUD
  const handleSaveBeneficiary = (beneficiary: Beneficiary, originalIc: string | null) => {
    setDb((prev) => {
      if (originalIc === null) {
        return { ...prev, beneficiaries: [beneficiary, ...prev.beneficiaries] };
      }
      const updatedBeneficiaries = prev.beneficiaries.map((b) =>
        b.ic === originalIc ? beneficiary : b
      );
      // Keep linked distribution records synced if IC changed during edit
      const updatedDistributions =
        originalIc !== beneficiary.ic
          ? prev.distributions.map((x) =>
              x.beneficiaryIc === originalIc ? { ...x, beneficiaryIc: beneficiary.ic } : x
            )
          : prev.distributions;
      return {
        ...prev,
        beneficiaries: updatedBeneficiaries,
        distributions: updatedDistributions,
      };
    });
    notify(
      originalIc === null
        ? `Profil penerima "${beneficiary.fullName}" didaftarkan.`
        : `Profil penerima "${beneficiary.fullName}" dikemaskini.`
    );
  };

  const handleRequestDeleteBeneficiary = (beneficiary: Beneficiary) => {
    const linked = db.distributions.filter((x) => x.beneficiaryIc === beneficiary.ic).length;
    const warning =
      linked > 0
        ? ` Profil ini dikaitkan dengan ${linked} rekod agihan bantuan sedia ada.`
        : '';

    setConfirmState({
      title: 'Padam Profil Penerima',
      message: `Adakah anda pasti mahu memadam profil "${beneficiary.fullName}" daripada pangkalan data?${warning}`,
      confirmLabel: 'Padam Profil',
      variant: 'danger',
      action: () => {
        setDb((prev) => ({
          ...prev,
          beneficiaries: prev.beneficiaries.filter((b) => b.ic !== beneficiary.ic),
        }));
        setConfirmState(null);
        notify(`Profil "${beneficiary.fullName}" telah dipadam.`);
      },
    });
  };

  // Distribution CRUD
  const handleSaveDistribution = (distribution: Distribution, isEdit: boolean) => {
    setDb((prev) => ({
      ...prev,
      distributions: isEdit
        ? prev.distributions.map((x) => (x.id === distribution.id ? distribution : x))
        : [distribution, ...prev.distributions],
    }));
    notify(
      isEdit
        ? `Rekod agihan ${distribution.id} dikemaskini.`
        : `Rekod agihan ${distribution.id} disimpan.`
    );
  };

  const handleRequestDeleteDistribution = (distribution: Distribution) => {
    setConfirmState({
      title: 'Padam Rekod Agihan / Perbelanjaan',
      message: `Adakah anda pasti mahu memadam rekod ${distribution.id} (Baucar: ${distribution.voucherNo})?`,
      confirmLabel: 'Padam Rekod',
      variant: 'danger',
      action: () => {
        setDb((prev) => ({
          ...prev,
          distributions: prev.distributions.filter((x) => x.id !== distribution.id),
        }));
        setConfirmState(null);
        notify(`Rekod ${distribution.id} telah dipadam.`);
      },
    });
  };

  // Walk-In Combined Registration & Distribution
  const handleCompleteWalkIn = ({
    beneficiary,
    isNewBeneficiary,
    distribution,
  }: {
    beneficiary: Beneficiary;
    isNewBeneficiary: boolean;
    distribution: Distribution;
  }) => {
    setDb((prev) => ({
      ...prev,
      beneficiaries: isNewBeneficiary
        ? [beneficiary, ...prev.beneficiaries]
        : prev.beneficiaries.map((b) => (b.ic === beneficiary.ic ? beneficiary : b)),
      distributions: [distribution, ...prev.distributions],
    }));
    notify(
      isNewBeneficiary
        ? `Penerima Walk-In "${beneficiary.fullName}" didaftarkan & agihan ${distribution.voucherNo} direkodkan.`
        : `Agihan tambahan ${distribution.voucherNo} direkodkan untuk "${beneficiary.fullName}".`
    );
  };

  // Campaign Event Metadata Update from Activity Report / WhatsApp Hub
  const handleUpdateCampaignMeta = (
    campaignId: string,
    updates: Pick<Campaign, 'eventTime' | 'location' | 'whatsappGroupLink'>
  ) => {
    setDb((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) => (c.id === campaignId ? { ...c, ...updates } : c)),
    }));
    notify('Maklumat aktiviti kempen telah disimpan.');
  };

  const handleGenerateActivityReport = (campaignId: string) => {
    setReportCampaignId(campaignId);
    handleNavigate('activity-report');
  };

  // Org & Backup
  const handleUpdateOrganization = (org: OrganizationProfile) => {
    setDb((prev) => ({ ...prev, organization: org }));
    notify('Profil pertubuhan berjaya dikemaskini.');
  };

  const handleImportDatabase = (incoming: NgoDatabase) => {
    setConfirmState({
      title: 'Pulihkan Data daripada Sandaran JSON',
      message: `Fail ini mengandungi ${incoming.campaigns.length} kempen, ${incoming.donations.length} kutipan, ${incoming.beneficiaries.length} penerima, dan ${incoming.distributions.length} rekod agihan. Data semasa akan digantikan.`,
      confirmLabel: 'Import & Ganti Data',
      variant: 'primary',
      action: () => {
        setDb(incoming);
        setConfirmState(null);
        notify('Pangkalan data berjaya dipulihkan daripada fail JSON.');
      },
    });
  };

  const handleRequestResetSeed = () => {
    setConfirmState({
      title: 'Set Semula kepada Data Contoh',
      message:
        'Tindakan ini akan menggantikan semua rekod semasa dengan data contoh asal Malaysia (2 kempen, 5 kutipan, 5 penerima, 4 agihan).',
      confirmLabel: 'Set Semula',
      variant: 'danger',
      action: () => {
        setDb(SEED_DATABASE);
        setConfirmState(null);
        notify('Pangkalan data telah diset semula kepada data contoh asal.');
      },
    });
  };

  const voucherRecord = useMemo(
    () => db.distributions.find((x) => x.id === printVoucherId) || null,
    [db.distributions, printVoucherId]
  );

  const voucherCampaign = voucherRecord
    ? db.campaigns.find((c) => c.id === voucherRecord.campaignId)
    : undefined;
  const voucherBeneficiary =
    voucherRecord && voucherRecord.beneficiaryIc
      ? db.beneficiaries.find((b) => b.ic === voucherRecord.beneficiaryIc)
      : undefined;

  const historyBeneficiary = useMemo(
    () => db.beneficiaries.find((b) => b.ic === historyBeneficiaryIc) || null,
    [db.beneficiaries, historyBeneficiaryIc]
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      {/* Brand Area */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-base font-bold tracking-tight text-white">
              AmanahROS
            </p>
            <p className="truncate text-[11px] text-slate-400">Akta Pertubuhan 1966</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu utama">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-300 hover:bg-navy-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Organization Info Footer */}
      <div className="border-t border-white/10 px-5 py-4">
        <p className="truncate text-xs font-semibold text-white">{db.organization.name}</p>
        <p className="mt-0.5 font-mono text-[11px] text-slate-400">{db.organization.rosNumber}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Main App Shell (hidden only when PrintVoucherModal is open during printing) */}
      <div className={`flex min-h-screen ${voucherRecord ? 'print-hide-shell' : ''}`}>
        {/* Desktop Sidebar */}
        <aside className="no-print hidden w-64 shrink-0 lg:block">
          <div className="sticky top-0 h-screen">{sidebarContent}</div>
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/60"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 h-full w-64 max-w-[85vw]">{sidebarContent}</div>
          </div>
        )}

        {/* Workspace Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header Bar */}
          <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur-sm sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Buka menu navigasi"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">
                  {activeNav.label}
                </h1>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  {activeNav.shortDesc}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPdpaMode((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  pdpaMode
                    ? 'border-teal-700 bg-teal-50 text-teal-900 hover:bg-teal-100'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
                title="Togol Mod Privasi PDPA untuk menyorok No. Kad Pengenalan"
              >
                {pdpaMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">Mod Privasi PDPA</span>
                <span className="sm:hidden">PDPA</span>
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="print-main-reset mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {activeTab === 'dashboard' && (
              <DashboardView
                db={db}
                pdpaMode={pdpaMode}
                onNavigate={handleNavigate}
                onPrintVoucher={(id) => setPrintVoucherId(id)}
              />
            )}

            {activeTab === 'campaigns' && (
              <CampaignsView
                campaigns={db.campaigns}
                donations={db.donations}
                distributions={db.distributions}
                onSaveCampaign={handleSaveCampaign}
                onRequestDelete={handleRequestDeleteCampaign}
                onGenerateReport={handleGenerateActivityReport}
              />
            )}

            {activeTab === 'donations' && (
              <DonationsView
                donations={db.donations}
                campaigns={db.campaigns}
                onSaveDonation={handleSaveDonation}
                onRequestDelete={handleRequestDeleteDonation}
              />
            )}

            {activeTab === 'beneficiaries' && (
              <BeneficiariesView
                beneficiaries={db.beneficiaries}
                distributions={db.distributions}
                pdpaMode={pdpaMode}
                onTogglePdpa={() => setPdpaMode((prev) => !prev)}
                onSaveBeneficiary={handleSaveBeneficiary}
                onRequestDelete={handleRequestDeleteBeneficiary}
                onViewHistory={(ic) => setHistoryBeneficiaryIc(ic)}
              />
            )}

            {activeTab === 'distributions' && (
              <DistributionsView
                distributions={db.distributions}
                campaigns={db.campaigns}
                beneficiaries={db.beneficiaries}
                pdpaMode={pdpaMode}
                onSaveDistribution={handleSaveDistribution}
                onRequestDelete={handleRequestDeleteDistribution}
                onPrintVoucher={(id) => setPrintVoucherId(id)}
              />
            )}

            {activeTab === 'walkin' && (
              <WalkInView
                db={db}
                pdpaMode={pdpaMode}
                onCompleteWalkIn={handleCompleteWalkIn}
                onPrintVoucher={(id) => setPrintVoucherId(id)}
              />
            )}

            {activeTab === 'whatsapp' && (
              <WhatsAppBroadcastView
                db={db}
                pdpaMode={pdpaMode}
                onUpdateCampaignMeta={handleUpdateCampaignMeta}
                onNotify={notify}
              />
            )}

            {activeTab === 'activity-report' && (
              <ActivityReportView
                db={db}
                selectedCampaignId={reportCampaignId}
                onSelectCampaignId={setReportCampaignId}
                onUpdateCampaignMeta={handleUpdateCampaignMeta}
                pdpaMode={pdpaMode}
                onNotify={notify}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                db={db}
                pdpaMode={pdpaMode}
                onUpdateOrganization={handleUpdateOrganization}
                onImportDatabase={handleImportDatabase}
                onRequestResetSeed={handleRequestResetSeed}
                onPrintVoucher={(id) => setPrintVoucherId(id)}
                onNotify={notify}
              />
            )}
          </main>

          {/* Subtle Footer */}
          <footer className="no-print border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2">
              <span>{db.organization.name} · Format Tarikh DD/MM/YYYY · Mata Wang RM</span>
              <span>Data disimpan secara setempat (LocalStorage) · Sokongan eksport CSV &amp; JSON</span>
            </div>
          </footer>
        </div>
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal
        open={confirmState !== null}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        onConfirm={() => confirmState?.action()}
        onCancel={() => setConfirmState(null)}
      />

      {/* Beneficiary Aid History Modal */}
      {historyBeneficiary && (
        <BeneficiaryHistoryModal
          beneficiary={historyBeneficiary}
          campaigns={db.campaigns}
          distributions={db.distributions}
          defaultPdpaMode={pdpaMode}
          onPrintVoucher={(id) => {
            setHistoryBeneficiaryIc(null);
            setPrintVoucherId(id);
          }}
          onClose={() => setHistoryBeneficiaryIc(null)}
        />
      )}

      {/* Print-Ready Voucher Modal */}
      {voucherRecord && (
        <PrintVoucherModal
          distribution={voucherRecord}
          campaign={voucherCampaign}
          beneficiary={voucherBeneficiary}
          organization={db.organization}
          defaultPdpaMode={pdpaMode}
          onClose={() => setPrintVoucherId(null)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`no-print fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.variant === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-navy-800 bg-navy-900 text-white'
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.variant === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
