import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AID_FORMS,
  AidForm,
  Beneficiary,
  Campaign,
  Distribution,
  EXPENSE_TYPES,
  ExpenseType,
} from '../types/ngo';
import {
  daysBetweenISO,
  formatBeneficiaryCategories,
  formatDateMY,
  formatRM,
  generateNextId,
  getTodayISO,
  maskIC,
} from '../utils/formatters';

interface DistributionsViewProps {
  distributions: Distribution[];
  campaigns: Campaign[];
  beneficiaries: Beneficiary[];
  pdpaMode: boolean;
  onSaveDistribution: (distribution: Distribution, isEdit: boolean) => void;
  onRequestDelete: (distribution: Distribution) => void;
  onPrintVoucher: (distributionId: string) => void;
}

export const DistributionsView: React.FC<DistributionsViewProps> = ({
  distributions,
  campaigns,
  beneficiaries,
  pdpaMode,
  onSaveDistribution,
  onRequestDelete,
  onPrintVoucher,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'Semua' | ExpenseType>('Semua');
  const [campaignFilter, setCampaignFilter] = useState<string>('Semua');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [id, setId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [campaignId, setCampaignId] = useState('');
  const [expenseType, setExpenseType] = useState<ExpenseType>('Agihan Terus kepada Penerima');
  const [beneficiarySearch, setBeneficiarySearch] = useState('');
  const [beneficiaryIc, setBeneficiaryIc] = useState('');
  const [aidForm, setAidForm] = useState<AidForm>('Wang Tunai');
  const [amount, setAmount] = useState('');
  const [voucherNo, setVoucherNo] = useState('');
  const [handledBy, setHandledBy] = useState('');
  const [notes, setNotes] = useState('');
  const [overrideDuplicate, setOverrideDuplicate] = useState(false);
  const [error, setError] = useState('');

  const campaignMap = useMemo(() => {
    const map = new Map<string, string>();
    campaigns.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [campaigns]);

  const beneficiaryMap = useMemo(() => {
    const map = new Map<string, Beneficiary>();
    beneficiaries.forEach((b) => map.set(b.ic, b));
    return map;
  }, [beneficiaries]);

  const isDirectAid = expenseType === 'Agihan Terus kepada Penerima';

  // Live 30-day duplicate aid check within the same project
  const duplicateMatches = useMemo(() => {
    if (!isDirectAid || !beneficiaryIc || !campaignId || !date) return [];
    return distributions.filter((d) => {
      if (d.id === editingId) return false;
      if (d.expenseType !== 'Agihan Terus kepada Penerima') return false;
      if (d.campaignId !== campaignId) return false;
      if (d.beneficiaryIc !== beneficiaryIc) return false;
      return daysBetweenISO(d.date, date) <= 30;
    });
  }, [isDirectAid, beneficiaryIc, campaignId, date, distributions, editingId]);

  const filteredBeneficiaryOptions = useMemo(() => {
    const q = beneficiarySearch.trim().toLowerCase();
    if (!q) return beneficiaries;
    return beneficiaries.filter(
      (b) => b.fullName.toLowerCase().includes(q) || b.ic.toLowerCase().includes(q)
    );
  }, [beneficiaries, beneficiarySearch]);

  const openCreateForm = () => {
    const nextId = generateNextId(
      'AGH',
      distributions.map((d) => d.id),
      3
    );
    const nextVoucher = generateNextId(
      'BVR',
      distributions.map((d) => d.voucherNo),
      3
    );
    setEditingId(null);
    setId(nextId);
    setDate(getTodayISO());
    setCampaignId(campaigns[0]?.id || '');
    setExpenseType('Agihan Terus kepada Penerima');
    setBeneficiarySearch('');
    setBeneficiaryIc('');
    setAidForm('Wang Tunai');
    setAmount('');
    setVoucherNo(nextVoucher);
    setHandledBy('');
    setNotes('');
    setOverrideDuplicate(false);
    setError('');
    setIsFormOpen(true);
  };

  const openEditForm = (d: Distribution) => {
    setEditingId(d.id);
    setId(d.id);
    setDate(d.date);
    setCampaignId(d.campaignId);
    setExpenseType(d.expenseType);
    setBeneficiarySearch('');
    setBeneficiaryIc(d.beneficiaryIc || '');
    setAidForm(d.aidForm);
    setAmount(String(d.amount));
    setVoucherNo(d.voucherNo);
    setHandledBy(d.handledBy || '');
    setNotes(d.notes);
    setOverrideDuplicate(false);
    setError('');
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setOverrideDuplicate(false);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);

    if (!date) {
      setError('Sila pilih Tarikh agihan / perbelanjaan.');
      return;
    }
    if (!campaignId) {
      setError('Sila pilih Projek Berkaitan.');
      return;
    }
    if (isDirectAid && !beneficiaryIc) {
      setError('Sila pilih Penerima Manfaat bagi agihan terus.');
      return;
    }
    if (duplicateMatches.length > 0 && !overrideDuplicate) {
      setError(
        'Amaran Agihan Bertindih dikesan dalam tempoh 30 hari. Sila tandakan pengesahan pengecualian AJK jika agihan ini benar-benar diperlukan.'
      );
      return;
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setError('Nilai Bantuan / Perbelanjaan (RM) mestilah melebihi 0.');
      return;
    }
    if (!voucherNo.trim()) {
      setError('Sila masukkan No. Baucar Bayaran.');
      return;
    }

    onSaveDistribution(
      {
        id,
        date,
        campaignId,
        expenseType,
        beneficiaryIc: isDirectAid ? beneficiaryIc : undefined,
        aidForm,
        amount: numericAmount,
        voucherNo: voucherNo.trim(),
        handledBy: handledBy.trim() || undefined,
        notes: notes.trim(),
      },
      editingId !== null
    );
    closeForm();
  };

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...distributions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((d) => {
        const matchType = typeFilter === 'Semua' || d.expenseType === typeFilter;
        const matchCampaign = campaignFilter === 'Semua' || d.campaignId === campaignFilter;
        const bName = d.beneficiaryIc ? beneficiaryMap.get(d.beneficiaryIc)?.fullName || '' : '';
        const matchQuery =
          !q ||
          d.id.toLowerCase().includes(q) ||
          d.voucherNo.toLowerCase().includes(q) ||
          d.notes.toLowerCase().includes(q) ||
          bName.toLowerCase().includes(q) ||
          (d.beneficiaryIc || '').toLowerCase().includes(q);
        return matchType && matchCampaign && matchQuery;
      });
  }, [distributions, search, typeFilter, campaignFilter, beneficiaryMap]);

  const totals = useMemo(() => {
    const direct = filteredRows
      .filter((x) => x.expenseType === 'Agihan Terus kepada Penerima')
      .reduce((sum, x) => sum + x.amount, 0);
    const admin = filteredRows
      .filter((x) => x.expenseType === 'Kos Pengurusan / Logistik')
      .reduce((sum, x) => sum + x.amount, 0);
    const total = direct + admin;
    const adminPct = total > 0 ? (admin / total) * 100 : 0;
    return { direct, admin, total, adminPct };
  }, [filteredRows]);

  const isUrl = (val: string) => /https?:\/\/\S+/.test(val);

  return (
    <div className="space-y-5">
      {/* Live Split Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs text-slate-500">Agihan Terus</p>
            <p className="font-mono text-lg font-semibold text-teal-800 tabular-nums">
              {formatRM(totals.direct)}
            </p>
          </div>
          <div className="hidden h-8 w-px bg-slate-200 sm:block" />
          <div>
            <p className="text-xs text-slate-500">Kos Pengurusan / Logistik</p>
            <p
              className={`font-mono text-lg font-semibold tabular-nums ${
                totals.adminPct > 30 ? 'text-rose-700' : 'text-slate-900'
              }`}
            >
              {formatRM(totals.admin)}{' '}
              <span className="font-mono text-xs font-medium">({totals.adminPct.toFixed(1)}%)</span>
            </p>
          </div>
          <div className="hidden h-8 w-px bg-slate-200 sm:block" />
          <div>
            <p className="text-xs text-slate-500">Jumlah ({filteredRows.length} rekod)</p>
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {formatRM(totals.total)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Rekod Agihan / Belanja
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
                {editingId
                  ? `Kemaskini Rekod ${editingId}`
                  : 'Rekod Agihan Bantuan & Perbelanjaan Baharu'}
              </h3>
              <p className="text-xs text-slate-500">
                Semakan automatik agihan bertindih dalam tempoh 30 hari diaktifkan bagi projek yang
                sama.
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

          {/* Expense Type Selector */}
          <div className="mb-5">
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Jenis Perbelanjaan (Pematuhan Had 30% ROS)
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {EXPENSE_TYPES.map((type) => {
                const selected = expenseType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      setExpenseType(type);
                      setOverrideDuplicate(false);
                    }}
                    className={`rounded-lg border px-4 py-3 text-left transition-colors ${
                      selected
                        ? 'border-teal-700 bg-teal-50/70 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-semibold">{type}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {type === 'Agihan Terus kepada Penerima'
                        ? 'Dikira sebagai bantuan terus kepada asnaf/mangsa (sasaran ≥ 70%).'
                        : 'Kos operasi seperti sewa lori, petrol, percetakan, atau utiliti (had ≤ 30%).'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">ID Agihan (Auto)</label>
              <input
                type="text"
                value={id}
                readOnly
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Tarikh <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setOverrideDuplicate(false);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                No. Baucar Bayaran <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={voucherNo}
                onChange={(e) => setVoucherNo(e.target.value)}
                placeholder="BVR-2026-005"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Projek Berkaitan <span className="text-rose-600">*</span>
              </label>
              <select
                value={campaignId}
                onChange={(e) => {
                  setCampaignId(e.target.value);
                  setOverrideDuplicate(false);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Nilai Bantuan / Kos (RM) <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="500.00"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            {/* Beneficiary Search/Select (only if Agihan Terus) */}
            {isDirectAid && (
              <div className="sm:col-span-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Tapis Penerima (Nama atau No. KP)
                    </label>
                    <input
                      type="text"
                      value={beneficiarySearch}
                      onChange={(e) => setBeneficiarySearch(e.target.value)}
                      placeholder="Taip untuk menapis senarai penerima..."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Pilih Penerima Manfaat (No. KP) <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={beneficiaryIc}
                      onChange={(e) => {
                        setBeneficiaryIc(e.target.value);
                        setOverrideDuplicate(false);
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    >
                      <option value="">-- Pilih penerima berdaftar --</option>
                      {filteredBeneficiaryOptions.map((b) => (
                        <option key={b.ic} value={b.ic}>
                          {maskIC(b.ic, pdpaMode)} — {b.fullName} ({formatBeneficiaryCategories(b)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live 30-Day Duplicate Aid Warning */}
                {duplicateMatches.length > 0 && (
                  <div className="mt-4 rounded-lg border border-amber-400 bg-amber-50 p-4">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-amber-950">
                          Amaran Agihan Bertindih (Dalam Tempoh 30 Hari)
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-amber-900">
                          Penerima dengan No. KP{' '}
                          <span className="font-mono font-semibold">
                            {maskIC(beneficiaryIc, pdpaMode)}
                          </span>{' '}
                          telah menerima bantuan di bawah projek{' '}
                          <span className="font-semibold">{campaignId}</span> dalam tempoh 30 hari
                          yang lalu:
                        </p>
                        <ul className="mt-2 space-y-1 text-xs text-amber-900">
                          {duplicateMatches.map((m) => (
                            <li key={m.id} className="font-mono tabular-nums">
                              • {m.id} ({m.voucherNo}) — {formatDateMY(m.date)} — {m.aidForm} —{' '}
                              {formatRM(m.amount)} ({daysBetweenISO(m.date, date)} hari perbezaan)
                            </li>
                          ))}
                        </ul>
                        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-medium text-amber-950">
                          <input
                            type="checkbox"
                            checked={overrideDuplicate}
                            onChange={(e) => setOverrideDuplicate(e.target.checked)}
                            className="h-4 w-4 rounded border-amber-500 text-amber-700 focus:ring-amber-600"
                          />
                          Saya mengesahkan pengecualian ini telah diluluskan oleh AJK dan ingin
                          meneruskan rekod agihan.
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">Bentuk Bantuan</label>
              <select
                value={aidForm}
                onChange={(e) => setAidForm(e.target.value as AidForm)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {AID_FORMS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                AJK Pengagih / Pegawai Bertugas
              </label>
              <input
                type="text"
                value={handledBy}
                onChange={(e) => setHandledBy(e.target.value)}
                placeholder="Contoh: Encik Kamarul Ariffin (AJK Kebajikan)"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700">
                Catatan / Pautan Bukti Resit
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan barangan/kos atau pautan Google Drive bukti resit (https://...)"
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
              {editingId ? 'Simpan Kemaskini' : 'Simpan Rekod Agihan'}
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
            placeholder="Cari baucar, penerima, atau catatan..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'Semua' | ExpenseType)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
        >
          <option value="Semua">Semua Jenis Perbelanjaan</option>
          {EXPENSE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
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
      </div>

      {/* Distributions Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Tarikh &amp; Baucar</th>
                <th className="px-4 py-3">Jenis &amp; Penerima</th>
                <th className="px-4 py-3">Projek Berkaitan</th>
                <th className="px-4 py-3">Bentuk &amp; Catatan</th>
                <th className="px-4 py-3 text-right">Nilai (RM)</th>
                <th className="px-5 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                    Tiada rekod agihan atau perbelanjaan yang sepadan.
                  </td>
                </tr>
              ) : (
                filteredRows.map((d) => {
                  const direct = d.expenseType === 'Agihan Terus kepada Penerima';
                  const b = d.beneficiaryIc ? beneficiaryMap.get(d.beneficiaryIc) : undefined;
                  return (
                    <tr key={d.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 align-top whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatDateMY(d.date)}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {d.voucherNo} · {d.id}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {direct ? (
                          <>
                            <p className="font-medium text-slate-900">
                              {b?.fullName || 'Penerima Tidak Dijumpai'}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              <span className="font-medium text-teal-800">Agihan Terus</span> ·{' '}
                              <span className="font-mono tabular-nums">
                                {maskIC(d.beneficiaryIc || '', pdpaMode)}
                              </span>
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-medium text-amber-900">Kos Pengurusan / Logistik</p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Perbelanjaan operasi kempen
                            </p>
                          </>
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
                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-medium text-slate-800">{d.aidForm}</p>
                        <p className="mt-0.5 max-w-xs text-xs text-slate-500">
                          {isUrl(d.notes) ? (
                            <span className="inline-flex items-center gap-1 break-all">
                              {d.notes}
                              <ExternalLink className="h-3 w-3 shrink-0 text-teal-700" />
                            </span>
                          ) : (
                            d.notes || '-'
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRM(d.amount)}
                      </td>
                      <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPrintVoucher(d.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                            title="Cetak Akuan Penerimaan Bantuan"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Slip
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(d)}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            title="Kemaskini rekod"
                            aria-label={`Kemaskini ${d.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(d)}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                            title="Padam rekod"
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
