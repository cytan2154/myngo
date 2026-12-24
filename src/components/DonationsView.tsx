import React, { useMemo, useState } from 'react';
import { Globe, Pencil, Plus, Search, Trash2, UserX, X } from 'lucide-react';
import {
  Campaign,
  DONATION_CATEGORIES,
  Donation,
  DonationSourceCategory,
  PAYMENT_METHODS,
  PaymentMethod,
} from '../types/ngo';
import { formatDateMY, formatRM, generateNextId, getTodayISO } from '../utils/formatters';

interface DonationsViewProps {
  donations: Donation[];
  campaigns: Campaign[];
  onSaveDonation: (donation: Donation, isEdit: boolean) => void;
  onRequestDelete: (donation: Donation) => void;
}

export const DonationsView: React.FC<DonationsViewProps> = ({
  donations,
  campaigns,
  onSaveDonation,
  onRequestDelete,
}) => {
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'Semua' | DonationSourceCategory>('Semua');
  const [campaignFilter, setCampaignFilter] = useState<string>('Semua');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [id, setId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [donorName, setDonorName] = useState('');
  const [sourceCategory, setSourceCategory] =
    useState<DonationSourceCategory>('Individu Tempatan');
  const [countryOrigin, setCountryOrigin] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Online Transfer');
  const [receiptNo, setReceiptNo] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const campaignMap = useMemo(() => {
    const map = new Map<string, string>();
    campaigns.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [campaigns]);

  const openCreateForm = () => {
    const nextId = generateNextId(
      'DRM',
      donations.map((d) => d.id),
      3
    );
    const nextReceiptNum = String(101 + donations.length).padStart(4, '0');
    setEditingId(null);
    setId(nextId);
    setDate(getTodayISO());
    setDonorName('');
    setSourceCategory('Individu Tempatan');
    setCountryOrigin('');
    setAmount('');
    setPaymentMethod('Online Transfer');
    setReceiptNo(`RES-${new Date().getFullYear()}-${nextReceiptNum}`);
    setCampaignId(campaigns[0]?.id || '');
    setNotes('');
    setError('');
    setIsFormOpen(true);
  };

  const openEditForm = (d: Donation) => {
    setEditingId(d.id);
    setId(d.id);
    setDate(d.date);
    setDonorName(d.donorName);
    setSourceCategory(d.sourceCategory);
    setCountryOrigin(d.countryOrigin || '');
    setAmount(String(d.amount));
    setPaymentMethod(d.paymentMethod);
    setReceiptNo(d.receiptNo);
    setCampaignId(d.campaignId);
    setNotes(d.notes || '');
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
    const numericAmount = parseFloat(amount);

    if (!date) {
      setError('Sila pilih Tarikh sumbangan.');
      return;
    }
    if (!donorName.trim()) {
      setError('Sila masukkan Nama Penderma atau klik "Hamba Allah / Tanpa Nama".');
      return;
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setError('Jumlah (RM) mestilah melebihi 0.');
      return;
    }
    if (!receiptNo.trim()) {
      setError('Sila masukkan No. Resit Rasmi.');
      return;
    }
    if (!campaignId) {
      setError('Sila pilih Projek Berkaitan.');
      return;
    }

    onSaveDonation(
      {
        id,
        date,
        donorName: donorName.trim(),
        sourceCategory,
        countryOrigin:
          sourceCategory === 'Sumbangan Luar Negara' ? countryOrigin.trim() || 'Luar Negara' : undefined,
        amount: numericAmount,
        paymentMethod,
        receiptNo: receiptNo.trim(),
        campaignId,
        notes: notes.trim() || undefined,
      },
      editingId !== null
    );
    closeForm();
  };

  const filteredDonations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...donations]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((d) => {
        const matchSource = sourceFilter === 'Semua' || d.sourceCategory === sourceFilter;
        const matchCampaign = campaignFilter === 'Semua' || d.campaignId === campaignFilter;
        const matchQuery =
          !q ||
          d.id.toLowerCase().includes(q) ||
          d.donorName.toLowerCase().includes(q) ||
          d.receiptNo.toLowerCase().includes(q) ||
          (d.countryOrigin || '').toLowerCase().includes(q);
        return matchSource && matchCampaign && matchQuery;
      });
  }, [donations, search, sourceFilter, campaignFilter]);

  const summary = useMemo(() => {
    const total = filteredDonations.reduce((sum, d) => sum + d.amount, 0);
    const foreign = filteredDonations
      .filter((d) => d.sourceCategory === 'Sumbangan Luar Negara')
      .reduce((sum, d) => sum + d.amount, 0);
    const foreignCount = filteredDonations.filter(
      (d) => d.sourceCategory === 'Sumbangan Luar Negara'
    ).length;
    return { total, foreign, foreignCount };
  }, [filteredDonations]);

  return (
    <div className="space-y-5">
      {/* Compact Filtered Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs text-slate-500">Jumlah Dipaparkan ({filteredDonations.length} rekod)</p>
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {formatRM(summary.total)}
            </p>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block" />
          <div>
            <p className="flex items-center gap-1 text-xs text-indigo-800 font-medium">
              <Globe className="h-3.5 w-3.5" />
              Sumbangan Luar Negara (Sek. 14(db))
            </p>
            <p className="font-mono text-lg font-semibold text-indigo-900 tabular-nums">
              {formatRM(summary.foreign)}{' '}
              <span className="font-sans text-xs font-normal text-slate-500">
                ({summary.foreignCount} transaksi)
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Rekod Kutipan Baharu
        </button>
      </div>

      {/* Add / Edit Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? `Kemaskini Kutipan ${editingId}` : 'Rekod Kutipan & Sumbangan Baharu'}
              </h3>
              <p className="text-xs text-slate-500">
                Sila tandakan kategori &ldquo;Sumbangan Luar Negara&rdquo; jika dana diterima dari
                luar Malaysia bagi tujuan pengisytiharan Seksyen 14(db) Akta Pertubuhan 1966.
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
              <label className="block text-xs font-medium text-slate-700">ID Transaksi (Auto)</label>
              <input
                type="text"
                value={id}
                readOnly
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Tarikh Sumbangan <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                No. Resit Rasmi <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={receiptNo}
                onChange={(e) => setReceiptNo(e.target.value)}
                placeholder="RES-2026-0106"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-700">
                  Nama Penderma <span className="text-rose-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setDonorName('Hamba Allah / Tanpa Nama')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <UserX className="h-3 w-3" />
                  Hamba Allah / Tanpa Nama
                </button>
              </div>
              <input
                type="text"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                placeholder="Nama individu, syarikat, atau yayasan"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Kategori Sumber <span className="text-rose-600">*</span>
              </label>
              <select
                value={sourceCategory}
                onChange={(e) => setSourceCategory(e.target.value as DonationSourceCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {DONATION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {sourceCategory === 'Sumbangan Luar Negara' && (
              <div className="sm:col-span-3 rounded-lg border border-indigo-200 bg-indigo-50/70 p-3.5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
                    <div>
                      <p className="text-xs font-semibold text-indigo-900">
                        Wajib Isytihar — Seksyen 14(db) Akta Pertubuhan 1966
                      </p>
                      <p className="text-xs text-indigo-800/80">
                        Rekod ini akan ditanda secara automatik untuk penyata tahunan ROS (eROSES).
                      </p>
                    </div>
                  </div>
                  <div className="w-full sm:w-64">
                    <input
                      type="text"
                      value={countryOrigin}
                      onChange={(e) => setCountryOrigin(e.target.value)}
                      placeholder="Negara asal (cth: United Kingdom)"
                      className="w-full rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Jumlah (RM) <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1000.00"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Kaedah Bayaran</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Projek Berkaitan <span className="text-rose-600">*</span>
              </label>
              <select
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {campaigns.length === 0 ? (
                  <option value="">Tiada kempen aktif</option>
                ) : (
                  campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id} — {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700">Catatan (Pilihan)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="No. rujukan transaksi bank atau catatan tambahan"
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
              {editingId ? 'Simpan Kemaskini' : 'Simpan Rekod Kutipan'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari penderma, ID, atau no. resit..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as 'Semua' | DonationSourceCategory)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
        >
          <option value="Semua">Semua Sumber</option>
          {DONATION_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={campaignFilter}
          onChange={(e) => setCampaignFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
        >
          <option value="Semua">Semua Kempen</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} — {c.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() =>
            setSourceFilter((prev) =>
              prev === 'Sumbangan Luar Negara' ? 'Semua' : 'Sumbangan Luar Negara'
            )
          }
          className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
            sourceFilter === 'Sumbangan Luar Negara'
              ? 'border-indigo-700 bg-indigo-700 text-white'
              : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          Luar Negara Sahaja
        </button>
      </div>

      {/* Donations Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Tarikh &amp; ID</th>
                <th className="px-4 py-3">Nama Penderma &amp; Sumber</th>
                <th className="px-4 py-3">Projek Berkaitan</th>
                <th className="px-4 py-3">Resit &amp; Kaedah</th>
                <th className="px-4 py-3 text-right">Jumlah (RM)</th>
                <th className="px-5 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDonations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                    Tiada rekod kutipan yang sepadan dengan penapis anda.
                  </td>
                </tr>
              ) : (
                filteredDonations.map((d) => {
                  const isForeign = d.sourceCategory === 'Sumbangan Luar Negara';
                  return (
                    <tr
                      key={d.id}
                      className={`transition-colors ${
                        isForeign ? 'bg-indigo-50/40 hover:bg-indigo-50/70' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-5 py-3.5 align-top whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatDateMY(d.date)}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">{d.id}</p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-slate-900">{d.donorName}</p>
                          {isForeign && (
                            <span className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-indigo-100 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-900">
                              <Globe className="h-3 w-3" />
                              Luar Negara · Sek. 14(db)
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {d.sourceCategory}
                          {d.countryOrigin ? ` · Asal: ${d.countryOrigin}` : ''}
                        </p>
                        {d.notes && (
                          <p className="mt-0.5 max-w-sm text-[11px] text-slate-500">{d.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-medium text-slate-800">
                          {campaignMap.get(d.campaignId) || d.campaignId}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {d.campaignId}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <p className="font-mono text-xs text-slate-800">{d.receiptNo}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{d.paymentMethod}</p>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatRM(d.amount)}
                      </td>
                      <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(d)}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            title="Kemaskini kutipan"
                            aria-label={`Kemaskini ${d.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(d)}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                            title="Padam kutipan"
                            aria-label={`Padam ${d.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
