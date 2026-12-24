import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  History,
  PenLine,
  Printer,
  X,
} from 'lucide-react';
import { Beneficiary, Campaign, Distribution } from '../types/ngo';
import { formatBeneficiaryCategories, formatDateMY, formatRM, maskIC } from '../utils/formatters';

interface BeneficiaryHistoryModalProps {
  beneficiary: Beneficiary | null;
  campaigns: Campaign[];
  distributions: Distribution[];
  defaultPdpaMode: boolean;
  onPrintVoucher: (distributionId: string) => void;
  onClose: () => void;
}

export const BeneficiaryHistoryModal: React.FC<BeneficiaryHistoryModalProps> = ({
  beneficiary,
  campaigns,
  distributions,
  defaultPdpaMode,
  onPrintVoucher,
  onClose,
}) => {
  const [maskIcLocal, setMaskIcLocal] = useState(defaultPdpaMode);

  const campaignMap = useMemo(() => {
    const map = new Map<string, Campaign>();
    campaigns.forEach((c) => map.set(c.id, c));
    return map;
  }, [campaigns]);

  const records = useMemo(() => {
    if (!beneficiary) return [];
    return distributions
      .filter(
        (d) =>
          d.expenseType === 'Agihan Terus kepada Penerima' &&
          d.beneficiaryIc === beneficiary.ic
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [beneficiary, distributions]);

  const totalAmount = useMemo(
    () => records.reduce((sum, r) => sum + r.amount, 0),
    [records]
  );

  if (!beneficiary) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="beneficiary-history-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h3 id="beneficiary-history-title" className="text-base font-bold text-slate-900">
                Lihat Rekod Bantuan — {beneficiary.fullName}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                <span className="font-mono tabular-nums">
                  {maskIC(beneficiary.ic, maskIcLocal)}
                </span>{' '}
                · {formatBeneficiaryCategories(beneficiary)}
                {beneficiary.registrationSource === 'Penerima Tambahan / Walk-In'
                  ? ' · Penerima Tambahan / Walk-In'
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMaskIcLocal((prev) => !prev)}
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {maskIcLocal ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {maskIcLocal ? 'IC Disorok' : 'IC Penuh'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              aria-label="Tutup sejarah bantuan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Profile Summary & Cumulative Totals */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:col-span-1">
              <p className="text-xs font-medium text-slate-500">Jumlah Nilai Diterima</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-teal-800 tabular-nums">
                {formatRM(totalAmount)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Kumulatif semua kempen</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:col-span-1">
              <p className="text-xs font-medium text-slate-500">Kekerapan Terima</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {records.length} <span className="font-sans text-sm font-medium text-slate-600">kali</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Daftar: {formatDateMY(beneficiary.registeredDate)}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 sm:col-span-1">
              <p className="text-xs font-medium text-slate-500">Maklumat Perhubungan</p>
              <p className="mt-1.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {beneficiary.phone}
              </p>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                {beneficiary.address}
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold">
                {beneficiary.verificationStatus === 'Disahkan' ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Disahkan
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <Clock className="h-3.5 w-3.5" />
                    Dalam Semakan
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Chronological Aid History Table */}
          <div>
            <h4 className="mb-2.5 text-sm font-semibold text-slate-900">
              Garis Masa &amp; Senarai Agihan Diterima
            </h4>
            {records.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                Penerima ini belum menerima sebarang agihan bantuan buat masa ini.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-2.5">Tarikh Terima</th>
                      <th className="px-4 py-2.5">Nama Aktiviti / Projek</th>
                      <th className="px-4 py-2.5">Jenis Bantuan</th>
                      <th className="px-4 py-2.5 text-right">Nilai (RM)</th>
                      <th className="px-4 py-2.5">Status / No. Baucar</th>
                      <th className="px-4 py-2.5 text-right">Slip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((r) => {
                      const camp = campaignMap.get(r.campaignId);
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatDateMY(r.date)}
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-medium text-slate-900">
                              {camp?.name || r.campaignId}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              <span className="font-mono">{r.campaignId}</span>
                              {r.isWalkIn ? ' · Walk-In' : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">
                            <p className="font-medium text-slate-800">{r.aidForm}</p>
                            {r.notes && (
                              <p className="mt-0.5 max-w-[180px] truncate text-[11px] text-slate-500">
                                {r.notes}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-teal-800 tabular-nums whitespace-nowrap">
                            {formatRM(r.amount)}
                          </td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap">
                            <p className="font-mono text-slate-800">{r.voucherNo}</p>
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-emerald-700">
                              {r.signatureDataUrl ? (
                                <>
                                  <PenLine className="h-3 w-3" />
                                  Telah Ditandatangani
                                </>
                              ) : (
                                'Selesai Diagih'
                              )}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onPrintVoucher(r.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              title="Cetak Slip Akuan Penerimaan"
                            >
                              <Printer className="h-3 w-3" />
                              Cetak
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50/70 px-6 py-3.5 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
