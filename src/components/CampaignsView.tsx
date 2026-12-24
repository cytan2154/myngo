import React, { useMemo, useState } from 'react';
import { FileText, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  CAMPAIGN_STATUSES,
  Campaign,
  CampaignStatus,
  Distribution,
  Donation,
} from '../types/ngo';
import { formatDateMY, formatRM, generateNextId, getTodayISO } from '../utils/formatters';

interface CampaignsViewProps {
  campaigns: Campaign[];
  donations: Donation[];
  distributions: Distribution[];
  onSaveCampaign: (campaign: Campaign, isEdit: boolean) => void;
  onRequestDelete: (campaign: Campaign) => void;
  onGenerateReport: (campaignId: string) => void;
}

export const CampaignsView: React.FC<CampaignsViewProps> = ({
  campaigns,
  donations,
  distributions,
  onSaveCampaign,
  onRequestDelete,
  onGenerateReport,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | CampaignStatus>('Semua');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [endDate, setEndDate] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [useExistingFund, setUseExistingFund] = useState(false);
  const [whatsappGroupLink, setWhatsappGroupLink] = useState('');
  const [status, setStatus] = useState<CampaignStatus>('Aktif');
  const [eventTime, setEventTime] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const openCreateForm = () => {
    const nextId = generateNextId(
      'PRJ',
      campaigns.map((c) => c.id),
      2
    );
    setEditingId(null);
    setId(nextId);
    setName('');
    setStartDate(getTodayISO());
    setEndDate('');
    setTargetAmount('');
    setUseExistingFund(false);
    setWhatsappGroupLink('');
    setStatus('Aktif');
    setEventTime('');
    setLocation('');
    setDescription('');
    setError('');
    setIsFormOpen(true);
  };

  const openEditForm = (campaign: Campaign) => {
    const isExisting = Boolean(campaign.useExistingFund) || campaign.targetAmount <= 0;
    setEditingId(campaign.id);
    setId(campaign.id);
    setName(campaign.name);
    setStartDate(campaign.startDate);
    setEndDate(campaign.endDate);
    setTargetAmount(isExisting ? '' : String(campaign.targetAmount));
    setUseExistingFund(isExisting);
    setWhatsappGroupLink(campaign.whatsappGroupLink || '');
    setStatus(campaign.status);
    setEventTime(campaign.eventTime || '');
    setLocation(campaign.location || '');
    setDescription(campaign.description || '');
    setError('');
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const target = useExistingFund ? 0 : parseFloat(targetAmount);

    if (!trimmedName) {
      setError('Sila masukkan Nama Kempen.');
      return;
    }
    if (!startDate || !endDate) {
      setError('Sila lengkapkan Tarikh Mula dan Tarikh Tamat.');
      return;
    }
    if (endDate < startDate) {
      setError('Tarikh Tamat tidak boleh lebih awal daripada Tarikh Mula.');
      return;
    }
    if (!useExistingFund && (Number.isNaN(target) || target <= 0)) {
      setError(
        'Sasaran Kutipan (RM) mestilah melebihi 0, atau tandakan "Guna Dana Sedia Ada" jika tiada sasaran kutipan.'
      );
      return;
    }

    onSaveCampaign(
      {
        id,
        name: trimmedName,
        startDate,
        endDate,
        targetAmount: useExistingFund ? 0 : target,
        useExistingFund,
        whatsappGroupLink: whatsappGroupLink.trim() || undefined,
        status,
        eventTime: eventTime.trim() || undefined,
        location: location.trim() || undefined,
        description: description.trim(),
      },
      editingId !== null
    );
    closeForm();
  };

  const enrichedCampaigns = useMemo(() => {
    return campaigns
      .map((c) => {
        const collected = donations
          .filter((d) => d.campaignId === c.id)
          .reduce((sum, d) => sum + d.amount, 0);
        const spent = distributions
          .filter((x) => x.campaignId === c.id)
          .reduce((sum, x) => sum + x.amount, 0);
        const balance = collected - spent;
        const pct = c.targetAmount > 0 ? Math.min((collected / c.targetAmount) * 100, 100) : 0;
        const donationCount = donations.filter((d) => d.campaignId === c.id).length;
        return { campaign: c, collected, spent, balance, pct, donationCount };
      })
      .filter((item) => {
        const matchStatus = statusFilter === 'Semua' || item.campaign.status === statusFilter;
        const q = search.trim().toLowerCase();
        const matchQuery =
          !q ||
          item.campaign.id.toLowerCase().includes(q) ||
          item.campaign.name.toLowerCase().includes(q);
        return matchStatus && matchQuery;
      });
  }, [campaigns, donations, distributions, search, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID atau nama kempen..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            {(['Semua', ...CAMPAIGN_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Daftar Kempen Baharu
        </button>
      </div>

      {/* Add / Edit Form Panel */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? `Kemaskini Kempen ${editingId}` : 'Daftar Kempen / Projek Derma Baharu'}
              </h3>
              <p className="text-xs text-slate-500">
                Setiap kempen mempunyai akaun dana berasingan bagi mematuhi pengasingan dana ROS.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Tutup borang"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">ID Projek (Auto)</label>
              <input
                type="text"
                value={id}
                readOnly
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Nama Kempen <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Tabung Bantuan Banjir Pantai Timur"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Tarikh Mula <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Tarikh Tamat <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-700">
                  Sasaran Kutipan (RM){' '}
                  {!useExistingFund && <span className="text-rose-600">*</span>}
                </label>
              </div>
              <input
                type="number"
                step="0.01"
                min="1"
                disabled={useExistingFund}
                value={useExistingFund ? '' : targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder={useExistingFund ? 'Tidak diperlukan (Dana Sedia Ada)' : '50000.00'}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={useExistingFund}
                  onChange={(e) => {
                    setUseExistingFund(e.target.checked);
                    if (e.target.checked) setTargetAmount('');
                  }}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                Guna dana sedia ada (tiada sasaran kutipan)
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Status Kempen</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CampaignStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {CAMPAIGN_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Masa Aktiviti (Pilihan)
              </label>
              <input
                type="text"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                placeholder="09:00 Pagi – 01:00 Petang"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Lokasi / Tempat Aktiviti (Pilihan)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Dewan Orang Ramai / Pusat Agihan"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Pautan / No. Kumpulan WhatsApp (Pilihan)
              </label>
              <input
                type="text"
                value={whatsappGroupLink}
                onChange={(e) => setWhatsappGroupLink(e.target.value)}
                placeholder="https://chat.whatsapp.com/... atau 012-..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-700">
                Ringkasan Objektif (Pilihan)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Keterangan ringkas tujuan aktiviti / dana ini"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              {editingId ? 'Simpan Kemaskini' : 'Simpan Kempen'}
            </button>
          </div>
        </form>
      )}

      {/* Campaign List Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">ID &amp; Nama Kempen</th>
                <th className="px-4 py-3">Tempoh</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Kemajuan Kutipan</th>
                <th className="px-4 py-3 text-right">Agihan (RM)</th>
                <th className="px-4 py-3 text-right">Baki Dana (RM)</th>
                <th className="px-5 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enrichedCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    Tiada rekod kempen yang sepadan dengan carian anda.
                  </td>
                </tr>
              ) : (
                enrichedCampaigns.map(({ campaign, collected, spent, balance, pct, donationCount }) => (
                  <tr key={campaign.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-4 align-top">
                      <p className="font-semibold text-slate-900">{campaign.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">{campaign.id}</span> · {donationCount} sumbangan
                      </p>
                      {campaign.description && (
                        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
                          {campaign.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 align-top font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatDateMY(campaign.startDate)}
                      <span className="block text-slate-400">hingga {formatDateMY(campaign.endDate)}</span>
                    </td>
                    <td className="px-4 py-4 align-top whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          campaign.status === 'Aktif'
                            ? 'text-emerald-700'
                            : campaign.status === 'Diaudit'
                            ? 'text-indigo-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {campaign.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 align-top text-right">
                      <p className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatRM(collected)}
                      </p>
                      {campaign.useExistingFund || campaign.targetAmount <= 0 ? (
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                          Dana Sedia Ada · Tiada Sasaran
                        </p>
                      ) : (
                        <>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            Sasaran {formatRM(campaign.targetAmount)} ({pct.toFixed(1)}%)
                          </p>
                          <div className="ml-auto mt-1.5 h-1.5 w-32 overflow-hidden rounded-sm bg-slate-100">
                            <div className="h-full bg-teal-700" style={{ width: `${pct}%` }} />
                          </div>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-4 align-top text-right font-mono text-slate-700 tabular-nums">
                      {formatRM(spent)}
                    </td>
                    <td
                      className={`px-4 py-4 align-top text-right font-mono font-semibold tabular-nums ${
                        balance < 0 ? 'text-rose-700' : 'text-teal-800'
                      }`}
                    >
                      {formatRM(balance)}
                    </td>
                    <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onGenerateReport(campaign.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100"
                          title="Jana Laporan Aktiviti"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Jana Laporan Aktiviti
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(campaign)}
                          className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          title="Kemaskini kempen"
                          aria-label={`Kemaskini ${campaign.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(campaign)}
                          className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                          title="Padam kempen"
                          aria-label={`Padam ${campaign.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
