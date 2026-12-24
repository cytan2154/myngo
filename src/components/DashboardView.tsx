import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Globe,
  Plus,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { ActiveTab, NgoDatabase } from '../types/ngo';
import { formatDateMY, formatRM, maskIC } from '../utils/formatters';

interface DashboardViewProps {
  db: NgoDatabase;
  pdpaMode: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onPrintVoucher: (distributionId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  pdpaMode,
  onNavigate,
  onPrintVoucher,
}) => {
  const metrics = useMemo(() => {
    const totalDonations = db.donations.reduce((sum, d) => sum + d.amount, 0);
    const foreignDonations = db.donations
      .filter((d) => d.sourceCategory === 'Sumbangan Luar Negara')
      .reduce((sum, d) => sum + d.amount, 0);
    const foreignCount = db.donations.filter(
      (d) => d.sourceCategory === 'Sumbangan Luar Negara'
    ).length;

    const totalDirectAid = db.distributions
      .filter((x) => x.expenseType === 'Agihan Terus kepada Penerima')
      .reduce((sum, x) => sum + x.amount, 0);

    const totalAdminCost = db.distributions
      .filter((x) => x.expenseType === 'Kos Pengurusan / Logistik')
      .reduce((sum, x) => sum + x.amount, 0);

    const totalSpent = totalDirectAid + totalAdminCost;
    const balance = totalDonations - totalSpent;

    const uniqueBeneficiaryIcs = new Set(
      db.distributions
        .filter((x) => x.expenseType === 'Agihan Terus kepada Penerima' && x.beneficiaryIc)
        .map((x) => x.beneficiaryIc as string)
    );

    const adminRatio = totalSpent > 0 ? (totalAdminCost / totalSpent) * 100 : 0;
    const directRatio = totalSpent > 0 ? (totalDirectAid / totalSpent) * 100 : 0;

    return {
      totalDonations,
      foreignDonations,
      foreignCount,
      totalDirectAid,
      totalAdminCost,
      totalSpent,
      balance,
      uniqueBeneficiaries: uniqueBeneficiaryIcs.size,
      adminRatio,
      directRatio,
    };
  }, [db]);

  const projectBreakdown = useMemo(() => {
    return db.campaigns.map((c) => {
      const collected = db.donations
        .filter((d) => d.campaignId === c.id)
        .reduce((sum, d) => sum + d.amount, 0);
      const foreign = db.donations
        .filter((d) => d.campaignId === c.id && d.sourceCategory === 'Sumbangan Luar Negara')
        .reduce((sum, d) => sum + d.amount, 0);
      const directAid = db.distributions
        .filter(
          (x) => x.campaignId === c.id && x.expenseType === 'Agihan Terus kepada Penerima'
        )
        .reduce((sum, x) => sum + x.amount, 0);
      const adminCost = db.distributions
        .filter((x) => x.campaignId === c.id && x.expenseType === 'Kos Pengurusan / Logistik')
        .reduce((sum, x) => sum + x.amount, 0);
      const spent = directAid + adminCost;
      const balance = collected - spent;
      const progress = c.targetAmount > 0 ? Math.min((collected / c.targetAmount) * 100, 100) : 0;
      const projectAdminPct = spent > 0 ? (adminCost / spent) * 100 : 0;
      return {
        campaign: c,
        collected,
        foreign,
        directAid,
        adminCost,
        spent,
        balance,
        progress,
        projectAdminPct,
      };
    });
  }, [db]);

  const recentDonations = useMemo(
    () => [...db.donations].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4),
    [db.donations]
  );

  const recentDistributions = useMemo(
    () => [...db.distributions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4),
    [db.distributions]
  );

  const isAdminExceeded = metrics.adminRatio > 30;
  const isAdminApproaching = metrics.adminRatio > 25 && metrics.adminRatio <= 30;

  const beneficiaryMap = useMemo(() => {
    const map = new Map<string, string>();
    db.beneficiaries.forEach((b) => map.set(b.ic, b.fullName));
    return map;
  }, [db.beneficiaries]);

  const campaignMap = useMemo(() => {
    const map = new Map<string, string>();
    db.campaigns.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [db.campaigns]);

  return (
    <div className="space-y-6">
      {/* KPI Summary Row */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Jumlah Kutipan Keseluruhan</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatRM(metrics.totalDonations)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {db.donations.length} transaksi · {db.campaigns.length} kempen
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Jumlah Agihan &amp; Perbelanjaan</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatRM(metrics.totalSpent)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Agihan terus {formatRM(metrics.totalDirectAid)} · Urus {formatRM(metrics.totalAdminCost)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Baki Dana Semasa</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              metrics.balance < 0 ? 'text-rose-700' : 'text-teal-800'
            }`}
          >
            {formatRM(metrics.balance)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {metrics.totalDonations > 0
              ? `${((metrics.balance / metrics.totalDonations) * 100).toFixed(1)}% daripada kutipan`
              : 'Tiada kutipan direkodkan'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Jumlah Penerima Manfaat Unik</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {metrics.uniqueBeneficiaries}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Daripada {db.beneficiaries.length} profil berdaftar (semakan No. KP)
          </p>
        </div>
      </section>

      {/* ROS 30% Admin Cost Cap Alert Bar & Foreign Donation Declaration Banner */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div
          className={`rounded-xl border p-5 lg:col-span-2 ${
            isAdminExceeded
              ? 'border-rose-300 bg-rose-50/70'
              : isAdminApproaching
              ? 'border-amber-300 bg-amber-50/70'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Indikator Pematuhan Kos Pengurusan (Had 30% ROS)
                </h2>
                {isAdminExceeded ? (
                  <span className="inline-flex items-center gap-1 rounded bg-rose-700 px-2 py-0.5 text-xs font-medium text-white">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Melebihi Had 30%
                  </span>
                ) : isAdminApproaching ? (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-0.5 text-xs font-medium text-white">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Hampiri Had 30%
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-0.5 text-xs font-medium text-white">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Patuh Garis Panduan
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isAdminExceeded
                  ? 'Perbelanjaan pengurusan dan logistik telah melepasi ambang 30%. Sila utamakan agihan terus atau kemukakan justifikasi audit AJK.'
                  : isAdminApproaching
                  ? 'Perbelanjaan pengurusan semakin menghampiri had maksimum 30%. Kawal kos logistik bagi kempen seterusnya.'
                  : 'Nisbah kos pengurusan berada di bawah paras 30% daripada jumlah perbelanjaan pertubuhan.'}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500">Nisbah Kos Pengurusan</p>
              <p
                className={`font-mono text-xl font-bold tabular-nums ${
                  isAdminExceeded
                    ? 'text-rose-700'
                    : isAdminApproaching
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              >
                {metrics.adminRatio.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Stacked Progress Bar with 30% Threshold Marker */}
          <div className="mt-4">
            <div className="relative h-3.5 w-full overflow-hidden rounded-md bg-slate-200">
              {metrics.totalSpent > 0 ? (
                <div className="flex h-full w-full">
                  <div
                    style={{ width: `${metrics.directRatio}%` }}
                    className="h-full bg-teal-700 transition-all duration-300"
                    title={`Agihan Terus: ${metrics.directRatio.toFixed(1)}%`}
                  />
                  <div
                    style={{ width: `${metrics.adminRatio}%` }}
                    className={`h-full transition-all duration-300 ${
                      isAdminExceeded
                        ? 'bg-rose-600'
                        : isAdminApproaching
                        ? 'bg-amber-500'
                        : 'bg-slate-500'
                    }`}
                    title={`Kos Pengurusan: ${metrics.adminRatio.toFixed(1)}%`}
                  />
                </div>
              ) : null}
              {/* 30% marker from the right (70% from left = direct aid minimum) */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-slate-900"
                style={{ left: '70%' }}
                title="Ambang minimum 70% agihan terus / had 30% pengurusan"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm bg-teal-700" />
                  Agihan Terus:{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {formatRM(metrics.totalDirectAid)} ({metrics.directRatio.toFixed(1)}%)
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-sm ${
                      isAdminExceeded
                        ? 'bg-rose-600'
                        : isAdminApproaching
                        ? 'bg-amber-500'
                        : 'bg-slate-500'
                    }`}
                  />
                  Kos Pengurusan:{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {formatRM(metrics.totalAdminCost)} ({metrics.adminRatio.toFixed(1)}%)
                  </strong>
                </span>
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Garis had: 70% terus / 30% urus
              </span>
            </div>
          </div>
        </div>

        {/* Foreign Donation Section 14(db) Summary Card */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800">
              <Globe className="h-4 w-4 shrink-0" />
              Pengisytiharan Seksyen 14(db)
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {formatRM(metrics.foreignDonations)}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {metrics.foreignCount} rekod sumbangan luar negara dikesan. Wajib diisytiharkan dalam
              penyata tahunan ROS (eROSES).
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500 tabular-nums">
              {metrics.totalDonations > 0
                ? `${((metrics.foreignDonations / metrics.totalDonations) * 100).toFixed(1)}% jumlah dana`
                : '0.0% jumlah dana'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('donations')}
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Semak Rekod
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Project Breakdown Table (Segregation of Funds) */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Ringkasan Pengasingan Dana Mengikut Kempen
            </h2>
            <p className="text-xs text-slate-500">
              Pantauan baki bersih, sasaran kutipan, dan peratusan kos pengurusan bagi setiap projek
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('campaigns')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Urus Kempen
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Kempen &amp; ID Projek</th>
                <th className="px-4 py-3 text-right">Sasaran (RM)</th>
                <th className="px-4 py-3 text-right">Kutipan (RM)</th>
                <th className="px-4 py-3 text-right">Agihan &amp; Kos (RM)</th>
                <th className="px-4 py-3 text-right">Baki Semasa (RM)</th>
                <th className="px-5 py-3 text-right">Kos Urus (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projectBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                    Tiada kempen didaftarkan lagi. Klik &ldquo;Urus Kempen&rdquo; untuk bermula.
                  </td>
                </tr>
              ) : (
                projectBreakdown.map((row) => (
                  <tr key={row.campaign.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{row.campaign.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">{row.campaign.id}</span> · {row.campaign.status}{' '}
                        · {formatDateMY(row.campaign.startDate)} –{' '}
                        {formatDateMY(row.campaign.endDate)}
                      </p>
                      {row.campaign.useExistingFund || row.campaign.targetAmount <= 0 ? (
                        <p className="mt-1 text-[11px] font-medium text-slate-500">
                          Menggunakan Dana Sedia Ada (tiada sasaran kutipan)
                        </p>
                      ) : (
                        <div className="mt-2 h-1.5 w-44 overflow-hidden rounded-sm bg-slate-100">
                          <div
                            className="h-full bg-teal-700"
                            style={{ width: `${row.progress}%` }}
                          />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-600 tabular-nums">
                      {row.campaign.useExistingFund || row.campaign.targetAmount <= 0
                        ? 'Tiada Sasaran'
                        : formatRM(row.campaign.targetAmount)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <p className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatRM(row.collected)}
                      </p>
                      {row.foreign > 0 && (
                        <p className="mt-0.5 text-[11px] text-indigo-700 tabular-nums">
                          Luar Negara: {formatRM(row.foreign)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <p className="font-mono text-slate-900 tabular-nums">{formatRM(row.spent)}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        Terus {formatRM(row.directAid)} · Urus {formatRM(row.adminCost)}
                      </p>
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono font-semibold tabular-nums ${
                        row.balance < 0 ? 'text-rose-700' : 'text-teal-800'
                      }`}
                    >
                      {formatRM(row.balance)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          row.projectAdminPct > 30
                            ? 'text-rose-700'
                            : row.projectAdminPct > 25
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {row.projectAdminPct.toFixed(1)}%
                      </span>
                      {row.projectAdminPct > 30 && (
                        <p className="mt-0.5 text-[11px] font-medium text-rose-700">Melebihi 30%</p>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Two-Column Recent Ledger Overview */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Donations */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">Kutipan Terkini</h3>
            <button
              type="button"
              onClick={() => onNavigate('donations')}
              className="whitespace-nowrap shrink-0 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              Lihat Semua
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentDonations.map((d) => {
              const isForeign = d.sourceCategory === 'Sumbangan Luar Negara';
              return (
                <div
                  key={d.id}
                  className="flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">{d.donorName}</p>
                      {isForeign && (
                        <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-800 border border-indigo-200">
                          <Globe className="h-3 w-3" />
                          Sek. 14(db)
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className="font-mono tabular-nums">{formatDateMY(d.date)}</span> ·{' '}
                      {d.sourceCategory} · {campaignMap.get(d.campaignId) || d.campaignId}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                      + {formatRM(d.amount)}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">{d.receiptNo}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Distributions */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">Agihan &amp; Perbelanjaan Terkini</h3>
            <button
              type="button"
              onClick={() => onNavigate('distributions')}
              className="whitespace-nowrap shrink-0 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              Lihat Semua
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentDistributions.map((x) => {
              const isDirect = x.expenseType === 'Agihan Terus kepada Penerima';
              return (
                <div
                  key={x.id}
                  className="flex items-start justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {isDirect
                        ? beneficiaryMap.get(x.beneficiaryIc || '') || 'Penerima Manfaat'
                        : 'Kos Pengurusan / Logistik'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className="font-mono tabular-nums">{formatDateMY(x.date)}</span> ·{' '}
                      {isDirect && x.beneficiaryIc
                        ? `${maskIC(x.beneficiaryIc, pdpaMode)} · `
                        : ''}
                      {x.aidForm}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatRM(x.amount)}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">{x.voucherNo}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPrintVoucher(x.id)}
                      className="rounded-md border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                      title="Cetak Slip Akuan / Baucar"
                      aria-label={`Cetak baucar ${x.voucherNo}`}
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
