import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Printer,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { Campaign, NgoDatabase } from '../types/ngo';
import {
  exportToCSV,
  formatBeneficiaryCategories,
  formatDateMY,
  formatRM,
  maskIC,
} from '../utils/formatters';

interface ActivityReportViewProps {
  db: NgoDatabase;
  selectedCampaignId: string;
  onSelectCampaignId: (id: string) => void;
  onUpdateCampaignMeta: (
    campaignId: string,
    updates: Pick<Campaign, 'eventTime' | 'location'>
  ) => void;
  pdpaMode: boolean;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export const ActivityReportView: React.FC<ActivityReportViewProps> = ({
  db,
  selectedCampaignId,
  onSelectCampaignId,
  onUpdateCampaignMeta,
  pdpaMode,
  onNotify,
}) => {
  const activeCampaign =
    db.campaigns.find((c) => c.id === selectedCampaignId) || db.campaigns[0] || null;

  const [reportDate, setReportDate] = useState(activeCampaign?.startDate || '');
  const [eventTime, setEventTime] = useState(
    activeCampaign?.eventTime || '09:00 Pagi – 01:00 Petang'
  );
  const [location, setLocation] = useState(
    activeCampaign?.location || 'Tidak dinyatakan'
  );
  const [maskOnReport, setMaskOnReport] = useState(pdpaMode);

  useEffect(() => {
    if (!activeCampaign) return;
    setReportDate(activeCampaign.startDate);
    setEventTime(activeCampaign.eventTime || '09:00 Pagi – 01:00 Petang');
    setLocation(activeCampaign.location || '');
  }, [activeCampaign]);

  const beneficiaryMap = useMemo(() => {
    const map = new Map(db.beneficiaries.map((b) => [b.ic, b]));
    return map;
  }, [db.beneficiaries]);

  const reportData = useMemo(() => {
    if (!activeCampaign) {
      return {
        totalIn: 0,
        directAidTotal: 0,
        adminTotal: 0,
        totalOut: 0,
        finalBalance: 0,
        adminRatio: 0,
        directRows: [] as Array<{
          distId: string;
          voucherNo: string;
          date: string;
          fullName: string;
          ic: string;
          category: string;
          aidForm: string;
          amount: number;
          notes: string;
          isWalkIn?: boolean;
          signatureDataUrl?: string;
        }>,
      };
    }

    const campDonations = db.donations.filter((d) => d.campaignId === activeCampaign.id);
    const campDistributions = db.distributions.filter(
      (x) => x.campaignId === activeCampaign.id
    );

    const totalIn = campDonations.reduce((sum, d) => sum + d.amount, 0);
    const directItems = campDistributions
      .filter((x) => x.expenseType === 'Agihan Terus kepada Penerima')
      .sort((a, b) => a.date.localeCompare(b.date));
    const adminItems = campDistributions.filter(
      (x) => x.expenseType === 'Kos Pengurusan / Logistik'
    );

    const directAidTotal = directItems.reduce((sum, x) => sum + x.amount, 0);
    const adminTotal = adminItems.reduce((sum, x) => sum + x.amount, 0);
    const totalOut = directAidTotal + adminTotal;
    const finalBalance = totalIn - totalOut;
    const adminRatio = totalOut > 0 ? (adminTotal / totalOut) * 100 : 0;

    const directRows = directItems.map((x) => {
      const b = x.beneficiaryIc ? beneficiaryMap.get(x.beneficiaryIc) : undefined;
      return {
        distId: x.id,
        voucherNo: x.voucherNo,
        date: x.date,
        fullName: b?.fullName || 'Penerima Tidak Dijumpai',
        ic: x.beneficiaryIc || '-',
        category: b ? formatBeneficiaryCategories(b) : '-',
        aidForm: x.aidForm,
        amount: x.amount,
        notes: x.notes,
        isWalkIn: x.isWalkIn,
        signatureDataUrl: x.signatureDataUrl,
      };
    });

    return {
      totalIn,
      directAidTotal,
      adminTotal,
      totalOut,
      finalBalance,
      adminRatio,
      directRows,
    };
  }, [activeCampaign, db.donations, db.distributions, beneficiaryMap]);

  if (!activeCampaign) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-medium text-slate-700">
          Tiada kempen tersedia untuk dijana laporan aktiviti.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Sila daftar sekurang-kurangnya satu kempen di Modul Kempen &amp; Projek terlebih dahulu.
        </p>
      </div>
    );
  }

  const isCompliant = reportData.adminRatio <= 30;
  const isApproaching = reportData.adminRatio > 25 && reportData.adminRatio <= 30;

  const handleSaveMeta = () => {
    onUpdateCampaignMeta(activeCampaign.id, {
      eventTime: eventTime.trim(),
      location: location.trim(),
    });
  };

  const handleExportCSV = () => {
    const headerLines: Array<Array<string | number>> = [
      ['LAPORAN RASMI AKTIVITI PERTUBUHAN'],
      ['Pertubuhan', db.organization.name],
      ['No. Pendaftaran ROS', db.organization.rosNumber],
      ['Nama Kempen', activeCampaign.name],
      ['ID Projek', activeCampaign.id],
      ['Tarikh', formatDateMY(reportDate)],
      ['Masa', eventTime || '-'],
      ['Lokasi / Tempat', location || '-'],
      [],
      ['RINGKASAN KEWANGAN AKTIVITI'],
      ['Jumlah Kutipan Masuk (RM)', reportData.totalIn.toFixed(2)],
      ['Jumlah Agihan Terus (RM)', reportData.directAidTotal.toFixed(2)],
      ['Jumlah Kos Pengurusan / Logistik (RM)', reportData.adminTotal.toFixed(2)],
      ['Peratusan Kos Pengurusan (%)', `${reportData.adminRatio.toFixed(1)}%`],
      ['Status Pematuhan Had 30% ROS', isCompliant ? 'PATUH (<=30%)' : 'MELEBIHI HAD (>30%)'],
      ['Baki Akhir Dana (RM)', reportData.finalBalance.toFixed(2)],
      [],
      ['SENARAI PENUH PENERIMA BANTUAN'],
      [
        'Bil',
        'Nama Penuh',
        'No. Kad Pengenalan',
        'Kategori Kelayakan',
        'Jenis Bantuan',
        'Nilai Bantuan (RM)',
        'Status / No. Baucar',
      ],
      ...reportData.directRows.map((row, idx) => [
        idx + 1,
        row.fullName,
        maskIC(row.ic, maskOnReport),
        row.category,
        row.aidForm,
        row.amount.toFixed(2),
        `${row.isWalkIn ? 'Walk-In / ' : ''}${row.signatureDataUrl ? 'Ditandatangani' : 'Selesai'} (${row.voucherNo})`,
      ]),
    ];

    exportToCSV(
      `laporan_aktiviti_${activeCampaign.id}.csv`,
      headerLines[0].map(String),
      headerLines.slice(1)
    );
    onNotify(`Laporan aktiviti ${activeCampaign.id} (CSV) telah dimuat turun.`);
  };

  return (
    <div className="space-y-5">
      {/* Control Toolbar (hidden on print) */}
      <section className="no-print rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Pilih Kempen</label>
              <select
                value={activeCampaign.id}
                onChange={(e) => onSelectCampaignId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {db.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Tarikh Aktiviti</label>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Masa Aktiviti</label>
              <input
                type="text"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                placeholder="09:00 Pagi – 01:00 Petang"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Lokasi / Tempat</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Dewan Orang Ramai / Alamat"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveMeta}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan Masa &amp; Lokasi
            </button>
            <button
              type="button"
              onClick={() => setMaskOnReport((prev) => !prev)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {maskOnReport ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {maskOnReport ? 'No. KP Disorok (PDPA)' : 'Papar No. KP Penuh'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Eksport CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak / Simpan PDF
            </button>
          </div>
        </div>
      </section>

      {/* Formal Printable A4 Activity Report */}
      <article className="print-sheet mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        {/* Official Association Header */}
        <header className="flex flex-col justify-between gap-4 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              {db.organization.name}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-700">
              No. Pendaftaran ROS: <span className="font-mono">{db.organization.rosNumber}</span>
            </p>
            <p className="mt-0.5 max-w-lg text-xs leading-relaxed text-slate-600">
              {db.organization.address}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Tel: {db.organization.phone} · E-mel: {db.organization.email}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-bold tracking-wide text-teal-800">
              LAPORAN RASMI AKTIVITI
            </p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
              {activeCampaign.id}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Rujukan Audit &amp; Penyata eROSES
            </p>
          </div>
        </header>

        {/* Section 1: Maklumat Aktiviti */}
        <section className="mt-6">
          <h3 className="text-sm font-bold text-slate-900">1. Maklumat Aktiviti</h3>
          <div className="mt-2.5 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-slate-300 bg-slate-200 sm:grid-cols-2">
            <div className="bg-white px-4 py-2.5">
              <p className="text-[11px] font-medium text-slate-500">Nama Kempen / Aktiviti</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">{activeCampaign.name}</p>
            </div>
            <div className="bg-white px-4 py-2.5">
              <p className="text-[11px] font-medium text-slate-500">ID Projek &amp; Status</p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                {activeCampaign.id}{' '}
                <span className="font-sans text-xs font-normal text-slate-600">
                  · {activeCampaign.status}
                </span>
              </p>
            </div>
            <div className="bg-white px-4 py-2.5">
              <p className="text-[11px] font-medium text-slate-500">Tarikh &amp; Masa</p>
              <p className="mt-0.5 text-sm text-slate-900">
                <span className="font-mono tabular-nums">{formatDateMY(reportDate)}</span> ·{' '}
                {eventTime || '-'}
              </p>
            </div>
            <div className="bg-white px-4 py-2.5">
              <p className="text-[11px] font-medium text-slate-500">Lokasi / Tempat</p>
              <p className="mt-0.5 text-sm text-slate-900">{location || 'Tidak dinyatakan'}</p>
            </div>
          </div>
          {activeCampaign.description && (
            <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
              {activeCampaign.description}
            </p>
          )}
        </section>

        {/* Section 2: Ringkasan Kewangan Aktiviti */}
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">2. Ringkasan Kewangan Aktiviti</h3>
            {isCompliant ? (
              <span
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                  isApproaching
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                {isApproaching ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Patuh Had Kos Pengurusan &lt;30% ROS ({reportData.adminRatio.toFixed(1)}%)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-900">
                <ShieldAlert className="h-3.5 w-3.5" />
                Melebihi Had 30% ROS ({reportData.adminRatio.toFixed(1)}%)
              </span>
            )}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-300 bg-slate-50/60 p-3.5">
              <p className="text-[11px] font-medium text-slate-600">Jumlah Kutipan Masuk</p>
              <p className="mt-1 font-mono text-base font-bold text-emerald-800 tabular-nums">
                {formatRM(reportData.totalIn)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-slate-50/60 p-3.5">
              <p className="text-[11px] font-medium text-slate-600">Agihan Terus Penerima</p>
              <p className="mt-1 font-mono text-base font-bold text-teal-800 tabular-nums">
                {formatRM(reportData.directAidTotal)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-slate-50/60 p-3.5">
              <p className="text-[11px] font-medium text-slate-600">Kos Pengurusan / Logistik</p>
              <p
                className={`mt-1 font-mono text-base font-bold tabular-nums ${
                  isCompliant ? 'text-slate-900' : 'text-rose-700'
                }`}
              >
                {formatRM(reportData.adminTotal)}
              </p>
              <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                {reportData.adminRatio.toFixed(1)}% drpd perbelanjaan
              </p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-white p-3.5">
              <p className="text-[11px] font-medium text-slate-600">Baki Akhir Dana</p>
              <p
                className={`mt-1 font-mono text-base font-bold tabular-nums ${
                  reportData.finalBalance < 0 ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {formatRM(reportData.finalBalance)}
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: Senarai Penuh Penerima Bantuan */}
        <section className="mt-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              3. Senarai Penuh Penerima Bantuan ({reportData.directRows.length} penerima)
            </h3>
          </div>

          <div className="mt-2.5 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100 text-left font-semibold text-slate-700">
                  <th className="w-10 border border-slate-300 px-2.5 py-2 text-center">Bil</th>
                  <th className="border border-slate-300 px-3 py-2">Nama Penuh</th>
                  <th className="border border-slate-300 px-3 py-2">No. Kad Pengenalan</th>
                  <th className="border border-slate-300 px-3 py-2">Kategori Kelayakan</th>
                  <th className="border border-slate-300 px-3 py-2">Jenis Bantuan</th>
                  <th className="border border-slate-300 px-3 py-2 text-right">
                    Nilai Bantuan (RM)
                  </th>
                  <th className="w-32 border border-slate-300 px-3 py-2 text-center">
                    Status / Tandatangan
                  </th>
                </tr>
              </thead>
              <tbody>
                {reportData.directRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="border border-slate-300 px-4 py-6 text-center text-slate-500"
                    >
                      Tiada rekod agihan terus kepada penerima bagi kempen ini.
                    </td>
                  </tr>
                ) : (
                  reportData.directRows.map((row, index) => (
                    <tr key={row.distId}>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono tabular-nums">
                        {index + 1}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-medium text-slate-900">
                        {row.fullName}
                        {row.isWalkIn && (
                          <span className="block text-[10px] font-normal text-slate-500">
                            Penerima Tambahan / Walk-In
                          </span>
                        )}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-mono tabular-nums whitespace-nowrap">
                        {maskIC(row.ic, maskOnReport)}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-slate-700">
                        {row.category}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-slate-700">
                        {row.aidForm}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRM(row.amount)}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-center">
                        {row.signatureDataUrl ? (
                          <img
                            src={row.signatureDataUrl}
                            alt={`Tandatangan ${row.fullName}`}
                            className="mx-auto max-h-8 object-contain"
                          />
                        ) : (
                          <span className="block text-[10px] text-slate-400">
                            {row.voucherNo}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {reportData.directRows.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 font-semibold text-slate-900">
                    <td
                      colSpan={5}
                      className="border border-slate-300 px-3 py-2 text-right text-xs"
                    >
                      Jumlah Nilai Agihan Terus
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono tabular-nums">
                      {formatRM(reportData.directAidTotal)}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center text-[10px] text-slate-500">
                      {reportData.directRows.length} Rekod
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>

        {/* Section 4: Ruangan Pengesahan Rasmi */}
        <section className="mt-10 pt-4">
          <h3 className="text-sm font-bold text-slate-900">4. Ruangan Pengesahan Rasmi</h3>
          <p className="mt-1 text-xs text-slate-600">
            Laporan ini disahkan benar dan tepat untuk rekod audit dalaman pertubuhan serta
            penyediaan penyata tahunan Jabatan Pendaftaran Pertubuhan Malaysia (ROS).
          </p>

          <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-3">
            <div>
              <div className="h-14 border-b border-slate-400" />
              <p className="mt-2 text-xs font-bold text-slate-900">Setiausaha</p>
              <p className="mt-0.5 text-xs text-slate-700">
                {db.organization.secretaryName || 'Nama Setiausaha'}
              </p>
              <p className="text-[11px] text-slate-500">Tarikh: _______________</p>
            </div>

            <div>
              <div className="h-14 border-b border-slate-400" />
              <p className="mt-2 text-xs font-bold text-slate-900">Bendahari</p>
              <p className="mt-0.5 text-xs text-slate-700">{db.organization.treasurerName}</p>
              <p className="text-[11px] text-slate-500">Tarikh: _______________</p>
            </div>

            <div>
              <div className="h-14 border-b border-slate-400" />
              <p className="mt-2 text-xs font-bold text-slate-900">Yang Dipertua / Presiden</p>
              <p className="mt-0.5 text-xs text-slate-700">{db.organization.chairpersonName}</p>
              <p className="text-[11px] text-slate-500">Tarikh: _______________</p>
            </div>
          </div>
        </section>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
          <span>{db.organization.name} ({db.organization.rosNumber})</span>
          <span className="font-mono tabular-nums">
            Dijana pada {formatDateMY(new Date().toISOString().slice(0, 10))}
          </span>
        </footer>
      </article>
    </div>
  );
};
