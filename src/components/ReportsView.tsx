import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Download,
  FileJson,
  FileSpreadsheet,
  Globe,
  Printer,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { NgoDatabase, OrganizationProfile } from '../types/ngo';
import {
  downloadJSON,
  exportToCSV,
  formatBeneficiaryCategories,
  formatDateMY,
  formatRM,
  getTodayISO,
  maskIC,
  validateImportedDatabase,
} from '../utils/formatters';

interface ReportsViewProps {
  db: NgoDatabase;
  pdpaMode: boolean;
  onUpdateOrganization: (org: OrganizationProfile) => void;
  onImportDatabase: (incoming: NgoDatabase) => void;
  onRequestResetSeed: () => void;
  onPrintVoucher: (distributionId: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  db,
  pdpaMode,
  onUpdateOrganization,
  onImportDatabase,
  onRequestResetSeed,
  onPrintVoucher,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [orgForm, setOrgForm] = useState<OrganizationProfile>(db.organization);
  const [maskBeneficiaryExport, setMaskBeneficiaryExport] = useState(pdpaMode);

  useEffect(() => {
    setOrgForm(db.organization);
  }, [db.organization]);

  const foreignDonations = db.donations.filter(
    (d) => d.sourceCategory === 'Sumbangan Luar Negara'
  );
  const foreignTotal = foreignDonations.reduce((sum, d) => sum + d.amount, 0);

  const campaignNameMap = new Map(db.campaigns.map((c) => [c.id, c.name]));
  const beneficiaryNameMap = new Map(db.beneficiaries.map((b) => [b.ic, b.fullName]));

  const stamp = getTodayISO();

  const handleExportDonations = () => {
    exportToCSV(
      `amanahros_kutipan_${stamp}.csv`,
      [
        'ID Transaksi',
        'Tarikh',
        'Nama Penderma',
        'Kategori Sumber',
        'Pengisytiharan Seksyen 14(db)',
        'Negara Asal',
        'Jumlah (RM)',
        'Kaedah Bayaran',
        'No. Resit Rasmi',
        'ID Projek',
        'Nama Kempen',
        'Catatan',
      ],
      db.donations.map((d) => [
        d.id,
        formatDateMY(d.date),
        d.donorName,
        d.sourceCategory,
        d.sourceCategory === 'Sumbangan Luar Negara' ? 'YA - WAJIB ISYTIHAR' : 'TIDAK',
        d.countryOrigin || '-',
        d.amount.toFixed(2),
        d.paymentMethod,
        d.receiptNo,
        d.campaignId,
        campaignNameMap.get(d.campaignId) || d.campaignId,
        d.notes || '',
      ])
    );
    onNotify('Laporan Kutipan & Penderma (CSV) telah dimuat turun.');
  };

  const handleExportBeneficiaries = () => {
    exportToCSV(
      `amanahros_penerima_${stamp}.csv`,
      [
        'No. Kad Pengenalan',
        'Nama Penuh',
        'No. Telefon',
        'Alamat / Mukim',
        'Kategori Asnaf/Kelayakan',
        'Status Pengesahan',
        'Tarikh Daftar',
      ],
      db.beneficiaries.map((b) => [
        maskIC(b.ic, maskBeneficiaryExport),
        b.fullName,
        b.phone,
        b.address,
        formatBeneficiaryCategories(b),
        b.verificationStatus,
        formatDateMY(b.registeredDate),
      ])
    );
    onNotify(
      `Direktori Penerima Manfaat (CSV) dimuat turun (${
        maskBeneficiaryExport ? 'IC disorok PDPA' : 'IC penuh'
      }).`
    );
  };

  const handleExportDistributions = () => {
    exportToCSV(
      `amanahros_agihan_${stamp}.csv`,
      [
        'ID Agihan',
        'Tarikh',
        'No. Baucar Bayaran',
        'ID Projek',
        'Nama Kempen',
        'Jenis Perbelanjaan',
        'No. KP Penerima',
        'Nama Penerima',
        'Bentuk Bantuan',
        'Nilai (RM)',
        'AJK Pengagih',
        'Catatan / Bukti Resit',
      ],
      db.distributions.map((x) => [
        x.id,
        formatDateMY(x.date),
        x.voucherNo,
        x.campaignId,
        campaignNameMap.get(x.campaignId) || x.campaignId,
        x.expenseType,
        x.beneficiaryIc ? maskIC(x.beneficiaryIc, maskBeneficiaryExport) : '-',
        x.beneficiaryIc ? beneficiaryNameMap.get(x.beneficiaryIc) || '-' : '-',
        x.aidForm,
        x.amount.toFixed(2),
        x.handledBy || '-',
        x.notes || '',
      ])
    );
    onNotify('Laporan Agihan & Perbelanjaan (CSV) telah dimuat turun.');
  };

  const handleExportJSON = () => {
    downloadJSON(`amanahros_sandaran_${stamp}.json`, {
      ...db,
      exportedAt: new Date().toISOString(),
    });
    onNotify('Fail sandaran pangkalan data (.json) telah dieksport.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!validateImportedDatabase(parsed)) {
          onNotify(
            'Format fail JSON tidak sah. Pastikan anda memuat naik fail sandaran AmanahROS.',
            'error'
          );
          return;
        }
        onImportDatabase({
          ...parsed,
          organization: parsed.organization || db.organization,
          schemaVersion: parsed.schemaVersion || 1,
        });
      } catch {
        onNotify('Gagal membaca fail JSON. Sila semak fail sandaran anda.', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleSaveOrg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgForm.name.trim() || !orgForm.rosNumber.trim()) {
      onNotify('Nama Pertubuhan dan No. Pendaftaran ROS wajib diisi.', 'error');
      return;
    }
    onUpdateOrganization({
      name: orgForm.name.trim(),
      rosNumber: orgForm.rosNumber.trim(),
      address: orgForm.address.trim(),
      phone: orgForm.phone.trim(),
      email: orgForm.email.trim(),
      chairpersonName: orgForm.chairpersonName.trim(),
      treasurerName: orgForm.treasurerName.trim(),
      secretaryName: orgForm.secretaryName?.trim() || '',
    });
  };

  return (
    <div className="space-y-6">
      {/* CSV Export Grid */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Eksport Laporan CSV / Excel (Audit &amp; eROSES)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Fail dijana dalam format UTF-8 (serasi Microsoft Excel &amp; Google Sheets) bagi tujuan
              audit tahunan dan muat naik sokongan eROSES.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={maskBeneficiaryExport}
              onChange={(e) => setMaskBeneficiaryExport(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Sorok digit tengah No. KP (PDPA) dalam eksport CSV
          </label>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-lg border border-slate-200 p-4">
            <div>
              <FileSpreadsheet className="h-5 w-5 text-teal-700" />
              <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                Rekod Kutipan &amp; Penderma
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {db.donations.length} transaksi termasuk penandaan Seksyen 14(db).
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportDonations}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Muat Turun CSV Kutipan
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-lg border border-slate-200 p-4">
            <div>
              <FileSpreadsheet className="h-5 w-5 text-teal-700" />
              <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                Direktori Penerima Manfaat
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {db.beneficiaries.length} profil berdaftar lengkap kategori asnaf &amp; pengesahan.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportBeneficiaries}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Muat Turun CSV Penerima
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-lg border border-slate-200 p-4">
            <div>
              <FileSpreadsheet className="h-5 w-5 text-teal-700" />
              <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                Rekod Agihan &amp; Perbelanjaan
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {db.distributions.length} baucar dipisahkan antara agihan terus &amp; kos urus.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportDistributions}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Muat Turun CSV Agihan
            </button>
          </div>
        </div>
      </section>

      {/* Foreign Donation Section 14(db) Summary Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-start gap-2.5">
            <Globe className="mt-0.5 h-5 w-5 shrink-0 text-indigo-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Penyata Ringkas Sumbangan Luar Negara (Seksyen 14(db))
              </h2>
              <p className="text-xs text-slate-500">
                Senarai khusus bagi penyediaan pengisytiharan tahunan kepada Jabatan Pendaftaran
                Pertubuhan Malaysia (ROS)
              </p>
            </div>
          </div>
          <p className="font-mono text-sm font-bold text-indigo-900 tabular-nums">
            Jumlah: {formatRM(foreignTotal)}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Tarikh &amp; Resit</th>
                <th className="px-4 py-3">Sumber / Penderma Asing</th>
                <th className="px-4 py-3">Negara Asal</th>
                <th className="px-4 py-3">Projek</th>
                <th className="px-5 py-3 text-right">Jumlah (RM)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {foreignDonations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                    Tiada sumbangan luar negara direkodkan buat masa ini.
                  </td>
                </tr>
              ) : (
                foreignDonations.map((d) => (
                  <tr key={d.id}>
                    <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatDateMY(d.date)} · {d.receiptNo}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{d.donorName}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">{d.countryOrigin || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {campaignNameMap.get(d.campaignId) || d.campaignId}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold text-indigo-900 tabular-nums">
                      {formatRM(d.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* JSON Backup & Restore + Quick Print Slip List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start gap-2.5">
            <FileJson className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Sandaran &amp; Pemulihan Data (.json)
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                Semua rekod disimpan secara setempat dalam pelayar anda (LocalStorage). Muat turun
                fail sandaran <span className="font-mono">.json</span> secara berkala untuk pindah
                data antara peranti AJK.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleExportJSON}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <Download className="h-4 w-4" />
              Eksport Sandaran JSON
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" />
              Import Fail JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onRequestResetSeed}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Set semula kepada data contoh asal Malaysia
            </button>
          </div>
        </section>

        {/* Quick Print Akuan Penerimaan Bantuan */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start gap-2.5">
            <Printer className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Cetak Slip Akuan Penerimaan Bantuan
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Pilih rekod baucar di bawah untuk menjana slip cetakan A4 lengkap ruang tandatangan
                penerima dan AJK.
              </p>
            </div>
          </div>

          <div className="mt-4 max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {db.distributions.length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-500">Tiada rekod agihan lagi.</p>
            ) : (
              db.distributions.map((x) => (
                <div
                  key={x.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      <span className="font-mono">{x.voucherNo}</span> ·{' '}
                      {x.beneficiaryIc
                        ? beneficiaryNameMap.get(x.beneficiaryIc) || 'Penerima'
                        : 'Kos Pengurusan'}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatDateMY(x.date)} · {formatRM(x.amount)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPrintVoucher(x.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Cetak
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Organization Letterhead Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-start gap-2.5 border-b border-slate-100 pb-3">
          <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Profil Pertubuhan (Kepala Surat &amp; Slip Cetakan)
            </h2>
            <p className="text-xs text-slate-500">
              Maklumat ini digunakan pada paparan slip Akuan Penerimaan Bantuan dan baucar bayaran.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveOrg} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">
              Nama Rasmi Pertubuhan (seperti sijil ROS)
            </label>
            <input
              type="text"
              value={orgForm.name}
              onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              No. Pendaftaran ROS
            </label>
            <input
              type="text"
              value={orgForm.rosNumber}
              onChange={(e) => setOrgForm({ ...orgForm, rosNumber: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Alamat Berdaftar</label>
            <input
              type="text"
              value={orgForm.address}
              onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">No. Telefon</label>
            <input
              type="text"
              value={orgForm.phone}
              onChange={(e) => setOrgForm({ ...orgForm, phone: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">E-mel Rasmi</label>
            <input
              type="email"
              value={orgForm.email}
              onChange={(e) => setOrgForm({ ...orgForm, email: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Nama Yang Dipertua / Presiden
            </label>
            <input
              type="text"
              value={orgForm.chairpersonName}
              onChange={(e) => setOrgForm({ ...orgForm, chairpersonName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Nama Setiausaha</label>
            <input
              type="text"
              value={orgForm.secretaryName || ''}
              onChange={(e) => setOrgForm({ ...orgForm, secretaryName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Nama Bendahari</label>
            <input
              type="text"
              value={orgForm.treasurerName}
              onChange={(e) => setOrgForm({ ...orgForm, treasurerName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-2">
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              Simpan Profil Pertubuhan
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
