import React, { useState } from 'react';
import { Eye, EyeOff, Printer, X } from 'lucide-react';
import { Beneficiary, Campaign, Distribution, OrganizationProfile } from '../types/ngo';
import {
  formatBeneficiaryCategories,
  formatDateMY,
  formatRM,
  maskIC,
  numberToMalayWords,
} from '../utils/formatters';

interface PrintVoucherModalProps {
  distribution: Distribution | null;
  campaign?: Campaign;
  beneficiary?: Beneficiary;
  organization: OrganizationProfile;
  defaultPdpaMode: boolean;
  onClose: () => void;
}

export const PrintVoucherModal: React.FC<PrintVoucherModalProps> = ({
  distribution,
  campaign,
  beneficiary,
  organization,
  defaultPdpaMode,
  onClose,
}) => {
  const [maskOnPrint, setMaskOnPrint] = useState(defaultPdpaMode);

  if (!distribution) return null;

  const isDirectAid = distribution.expenseType === 'Agihan Terus kepada Penerima';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/60 p-4 backdrop-blur-[1px] overflow-y-auto print-only-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voucher-modal-title"
    >
      {/* Toolbar (hidden when printing) */}
      <div className="no-print mx-auto mb-4 flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
        <div>
          <h3 id="voucher-modal-title" className="text-sm font-semibold text-slate-900">
            Pratonton Cetakan — {isDirectAid ? 'Akuan Penerimaan Bantuan' : 'Baucar Bayaran Pengurusan'}
          </h3>
          <p className="text-xs text-slate-500">
            {distribution.voucherNo} · {formatDateMY(distribution.date)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isDirectAid && (
            <button
              type="button"
              onClick={() => setMaskOnPrint((prev) => !prev)}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              {maskOnPrint ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {maskOnPrint ? 'IC Disorok (PDPA)' : 'Papar IC Penuh'}
            </button>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak / Simpan PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup pratonton"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <div className="print-sheet mx-auto w-full max-w-3xl rounded-xl border border-slate-200 bg-white p-8 shadow-xl sm:p-10">
        {/* Letterhead */}
        <div className="flex flex-col justify-between gap-4 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {organization.name}
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-700">
              No. Pendaftaran ROS: <span className="font-mono">{organization.rosNumber}</span>
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
              {organization.address}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Tel: {organization.phone} · E-mel: {organization.email}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold tracking-wide text-teal-800">
              {isDirectAid ? 'SLIP AKUAN PENERIMAAN BANTUAN' : 'BAUCAR BAYARAN PENGURUSAN'}
            </p>
            <p className="mt-1.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {distribution.voucherNo}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
              ID Agihan: {distribution.id}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
              Tarikh: {formatDateMY(distribution.date)}
            </p>
          </div>
        </div>

        {/* Campaign & Category Summary */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-b border-slate-200 pb-5 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-500">Kempen / Dana Berkaitan</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">
              {campaign ? `${campaign.name}` : distribution.campaignId}
            </p>
            <p className="font-mono text-xs text-slate-600">{distribution.campaignId}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Klasifikasi Perbelanjaan ROS</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">{distribution.expenseType}</p>
            <p className="text-xs text-slate-600">Bentuk Bantuan / Butiran: {distribution.aidForm}</p>
          </div>
        </div>

        {/* Recipient Details (if Direct Aid) */}
        {isDirectAid && (
          <div className="mt-6">
            <h2 className="text-xs font-semibold text-slate-700">Butiran Penerima Manfaat</h2>
            <table className="mt-2 w-full border-collapse border border-slate-300 text-sm">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="w-44 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                    Nama Penuh
                  </td>
                  <td className="px-3 py-2 font-medium text-slate-900">
                    {beneficiary?.fullName || 'Tidak dinyatakan'}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                    No. Kad Pengenalan
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-900 tabular-nums">
                    {maskIC(distribution.beneficiaryIc || '', maskOnPrint)}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                    No. Telefon
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-900 tabular-nums">
                    {beneficiary?.phone || '-'}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                    Kategori Asnaf / Kelayakan
                  </td>
                  <td className="px-3 py-2 text-slate-900">
                    {beneficiary ? formatBeneficiaryCategories(beneficiary) : '-'}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
                    Alamat / Mukim
                  </td>
                  <td className="px-3 py-2 text-slate-900">{beneficiary?.address || '-'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Distribution Table */}
        <div className="mt-6">
          <h2 className="text-xs font-semibold text-slate-700">Butiran Nilai &amp; Keterangan</h2>
          <table className="mt-2 w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100 text-left text-xs font-semibold text-slate-700">
                <th className="border-b border-slate-300 px-3 py-2">Keterangan / Catatan</th>
                <th className="w-36 border-b border-slate-300 px-3 py-2">Bentuk</th>
                <th className="w-36 border-b border-slate-300 px-3 py-2 text-right">Nilai (RM)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-3 py-3 text-slate-800">{distribution.notes || '-'}</td>
                <td className="px-3 py-3 text-slate-700">{distribution.aidForm}</td>
                <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRM(distribution.amount)}
                </td>
              </tr>
              <tr className="border-t border-slate-300 bg-slate-50">
                <td colSpan={2} className="px-3 py-2.5 text-xs font-semibold text-slate-700">
                  Jumlah Keseluruhan
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {formatRM(distribution.amount)}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <span className="font-semibold">Ringgit (dalam perkataan):</span>{' '}
            {numberToMalayWords(distribution.amount)}
          </p>
        </div>

        {/* Declaration */}
        <div className="mt-6 rounded border border-slate-200 p-4 text-xs leading-relaxed text-slate-700">
          {isDirectAid ? (
            <p>
              <span className="font-semibold text-slate-900">Pengakuan Penerima:</span> Saya yang
              bertandatangan di bawah dengan ini mengesahkan telah menerima bantuan seperti yang
              dinyatakan di atas dengan sempurna dan ikhlas tanpa sebarang paksaan daripada pihak{' '}
              <span className="font-medium">{organization.name}</span>.
            </p>
          ) : (
            <p>
              <span className="font-semibold text-slate-900">Pengesahan Perbelanjaan:</span>{' '}
              Perbelanjaan pengurusan/logistik ini telah diluluskan dan dibelanjakan semata-mata
              bagi tujuan pelaksanaan kempen pertubuhan selaras dengan peruntukan Akta Pertubuhan
              1966.
            </p>
          )}
        </div>

        {/* Signature Blocks */}
        <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-3">
          <div>
            <div className="flex h-14 items-end border-b border-slate-400 pb-1">
              {isDirectAid && distribution.signatureDataUrl && (
                <img
                  src={distribution.signatureDataUrl}
                  alt="Tandatangan digital penerima"
                  className="max-h-12 max-w-full object-contain"
                />
              )}
            </div>
            <p className="mt-2 text-xs font-semibold text-slate-900">
              {isDirectAid ? 'Tandatangan Penerima' : 'Disediakan Oleh'}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              {isDirectAid
                ? beneficiary?.fullName || 'Nama Penerima'
                : distribution.handledBy || 'Pegawai Bertugas'}
            </p>
            {isDirectAid && (
              <p className="font-mono text-[11px] text-slate-500">
                No. KP: {maskIC(distribution.beneficiaryIc || '', maskOnPrint)}
              </p>
            )}
          </div>

          <div>
            <div className="h-14 border-b border-slate-400" />
            <p className="mt-2 text-xs font-semibold text-slate-900">
              {isDirectAid ? 'AJK Pengagih / Saksi' : 'Disemak Oleh (AJK)'}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              {distribution.handledBy || 'Ahli Jawatankuasa Bertugas'}
            </p>
            <p className="text-[11px] text-slate-500">Tarikh: {formatDateMY(distribution.date)}</p>
          </div>

          <div>
            <div className="h-14 border-b border-slate-400" />
            <p className="mt-2 text-xs font-semibold text-slate-900">Disahkan Oleh</p>
            <p className="mt-0.5 text-xs text-slate-600">{organization.treasurerName}</p>
            <p className="text-[11px] text-slate-500">Bendahari / Pengerusi Pertubuhan</p>
          </div>
        </div>

        {/* Footer audit line */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
          <span>Rekod audit dalaman &amp; penyediaan penyata eROSES</span>
          <span className="font-mono tabular-nums">
            Rujukan: {distribution.id} · {distribution.voucherNo}
          </span>
        </div>
      </div>
    </div>
  );
};
