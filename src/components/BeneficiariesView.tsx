import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ASNAF_CATEGORIES,
  AsnafCategory,
  Beneficiary,
  Distribution,
  VERIFICATION_STATUSES,
  VerificationStatus,
} from '../types/ngo';
import {
  formatBeneficiaryCategories,
  formatDateMY,
  formatICInput,
  formatRM,
  getBeneficiaryCategories,
  getTodayISO,
  isValidIC,
  maskIC,
} from '../utils/formatters';

interface BeneficiariesViewProps {
  beneficiaries: Beneficiary[];
  distributions: Distribution[];
  pdpaMode: boolean;
  onTogglePdpa: () => void;
  onSaveBeneficiary: (beneficiary: Beneficiary, originalIc: string | null) => void;
  onRequestDelete: (beneficiary: Beneficiary) => void;
  onViewHistory: (beneficiaryIc: string) => void;
}

export const BeneficiariesView: React.FC<BeneficiariesViewProps> = ({
  beneficiaries,
  distributions,
  pdpaMode,
  onTogglePdpa,
  onSaveBeneficiary,
  onRequestDelete,
  onViewHistory,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilters, setCategoryFilters] = useState<AsnafCategory[]>([]);
  const [statusFilter, setStatusFilter] = useState<'Semua' | VerificationStatus>('Semua');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIc, setEditingIc] = useState<string | null>(null);

  const [ic, setIc] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<AsnafCategory[]>(['B40']);
  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus>('Dalam Semakan');
  const [error, setError] = useState('');

  const toggleFormCategory = (cat: AsnafCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const toggleFilterCategory = (cat: AsnafCategory) => {
    setCategoryFilters((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const aidStatsByIc = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    distributions.forEach((d) => {
      if (d.expenseType === 'Agihan Terus kepada Penerima' && d.beneficiaryIc) {
        const cur = map.get(d.beneficiaryIc) || { count: 0, total: 0 };
        map.set(d.beneficiaryIc, { count: cur.count + 1, total: cur.total + d.amount });
      }
    });
    return map;
  }, [distributions]);

  const openCreateForm = () => {
    setEditingIc(null);
    setIc('');
    setFullName('');
    setPhone('');
    setAddress('');
    setSelectedCategories(['B40']);
    setVerificationStatus('Dalam Semakan');
    setError('');
    setIsFormOpen(true);
  };

  const openEditForm = (b: Beneficiary) => {
    setEditingIc(b.ic);
    setIc(b.ic);
    setFullName(b.fullName);
    setPhone(b.phone);
    setAddress(b.address);
    setSelectedCategories(getBeneficiaryCategories(b));
    setVerificationStatus(b.verificationStatus);
    setError('');
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingIc(null);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedIc = ic.trim();

    if (!isValidIC(cleanedIc)) {
      setError('Format No. Kad Pengenalan mestilah XXXXXX-XX-XXXX (12 digit).');
      return;
    }

    const duplicate = beneficiaries.find(
      (b) => b.ic === cleanedIc && b.ic !== editingIc
    );
    if (duplicate) {
      setError(
        `No. Kad Pengenalan ini telah berdaftar atas nama "${duplicate.fullName}". Rekod pendua tidak dibenarkan.`
      );
      return;
    }

    if (!fullName.trim()) {
      setError('Sila masukkan Nama Penuh penerima manfaat.');
      return;
    }
    if (!phone.trim()) {
      setError('Sila masukkan No. Telefon yang boleh dihubungi.');
      return;
    }
    if (!address.trim()) {
      setError('Sila masukkan Alamat / Mukim kediaman.');
      return;
    }
    if (selectedCategories.length === 0) {
      setError('Sila tanda sekurang-kurangnya satu Kategori Asnaf / Kelayakan.');
      return;
    }

    const existing = editingIc ? beneficiaries.find((b) => b.ic === editingIc) : undefined;
    onSaveBeneficiary(
      {
        ic: cleanedIc,
        fullName: fullName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        category: selectedCategories[0],
        categories: selectedCategories,
        verificationStatus,
        registeredDate: existing?.registeredDate || getTodayISO(),
        registrationSource: existing?.registrationSource || 'Berdaftar',
      },
      editingIc
    );
    closeForm();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return beneficiaries.filter((b) => {
      const bCats = getBeneficiaryCategories(b);
      const matchCat =
        categoryFilters.length === 0 || categoryFilters.some((cf) => bCats.includes(cf));
      const matchStatus = statusFilter === 'Semua' || b.verificationStatus === statusFilter;
      const matchQuery =
        !q ||
        b.fullName.toLowerCase().includes(q) ||
        b.ic.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q);
      return matchCat && matchStatus && matchQuery;
    });
  }, [beneficiaries, search, categoryFilters, statusFilter]);

  return (
    <div className="space-y-5">
      {/* PDPA Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Perlindungan Data Peribadi (Akta PDPA 2010)
          </p>
          <p className="text-xs text-slate-500">
            {pdpaMode
              ? 'Mod Privasi PDPA aktif — digit tengah No. Kad Pengenalan disorok untuk paparan mesyuarat/awam.'
              : 'No. Kad Pengenalan dipaparkan sepenuhnya. Aktifkan Mod Privasi PDPA ketika pembentangan awam.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onTogglePdpa}
            className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              pdpaMode
                ? 'border-teal-700 bg-teal-50 text-teal-900 hover:bg-teal-100'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {pdpaMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            Mod Privasi PDPA: {pdpaMode ? 'Aktif' : 'Nyahaktif'}
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Daftar Penerima
          </button>
        </div>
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
                {editingIc
                  ? `Kemaskini Profil Penerima`
                  : 'Daftar Penerima Manfaat Baharu'}
              </h3>
              <p className="text-xs text-slate-500">
                Keunikan No. Kad Pengenalan disemak secara automatik bagi mengelakkan agihan bertindih.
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
              <label className="block text-xs font-medium text-slate-700">
                No. Kad Pengenalan <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={ic}
                onChange={(e) => setIc(formatICInput(e.target.value))}
                placeholder="850101-11-5432"
                maxLength={14}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <p className="mt-1 text-[11px] text-slate-500">Format: XXXXXX-XX-XXXX</p>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Nama Penuh (seperti dalam MyKad) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Encik Ahmad bin Ismail"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                No. Telefon <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="012-345 6789"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Status Pengesahan</label>
              <select
                value={verificationStatus}
                onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {VERIFICATION_STATUSES.map((vs) => (
                  <option key={vs} value={vs}>
                    {vs}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700">
                Kategori Asnaf / Kelayakan <span className="text-rose-600">*</span>{' '}
                <span className="font-normal text-slate-500">(boleh pilih lebih daripada satu)</span>
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {ASNAF_CATEGORIES.map((cat) => {
                  const checked = selectedCategories.includes(cat);
                  return (
                    <label
                      key={cat}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-teal-700 bg-teal-50 text-teal-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFormCategory(cat)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span>{cat}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700">
                Alamat / Mukim <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="No. rumah, kampung/taman, mukim, poskod & negeri"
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
              {editingIc ? 'Simpan Kemaskini' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, No. KP, atau mukim..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            {(['Semua', ...VERIFICATION_STATUSES] as const).map((st) => (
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

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Tapis Kategori:</span>
          {ASNAF_CATEGORIES.map((cat) => {
            const checked = categoryFilters.includes(cat);
            return (
              <label
                key={cat}
                className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  checked
                    ? 'border-teal-700 bg-teal-50 text-teal-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleFilterCategory(cat)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                {cat}
              </label>
            );
          })}
          {categoryFilters.length > 0 && (
            <button
              type="button"
              onClick={() => setCategoryFilters([])}
              className="text-xs font-medium text-teal-700 hover:text-teal-900"
            >
              Semua
            </button>
          )}
        </div>
      </div>

      {/* Directory Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">No. Kad Pengenalan</th>
                <th className="px-4 py-3">Nama Penuh &amp; Alamat</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Status Pengesahan</th>
                <th className="px-4 py-3 text-right">Kekerapan Terima</th>
                <th className="px-4 py-3 text-right">Jumlah Nilai Diterima (RM)</th>
                <th className="px-5 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    Tiada penerima manfaat yang sepadan dengan carian anda.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => {
                  const stat = aidStatsByIc.get(b.ic) || { count: 0, total: 0 };
                  return (
                    <tr key={b.ic} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 align-top whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {maskIC(b.ic, pdpaMode)}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                          Daftar: {formatDateMY(b.registeredDate)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-slate-900">
                          {b.fullName}
                          {b.registrationSource === 'Penerima Tambahan / Walk-In' && (
                            <span className="ml-2 text-[11px] font-medium text-teal-800">
                              · Walk-In
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          <span className="font-mono tabular-nums">{b.phone}</span> · {b.address}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs font-medium text-slate-700 max-w-[200px]">
                        {formatBeneficiaryCategories(b)}
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        {b.verificationStatus === 'Disahkan' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Disahkan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <Clock className="h-3.5 w-3.5" />
                            Dalam Semakan
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {stat.count} <span className="font-sans font-normal text-slate-500">kali</span>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap font-mono text-xs font-semibold text-teal-800 tabular-nums">
                        {formatRM(stat.total)}
                      </td>
                      <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewHistory(b.ic)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                            title="Lihat sejarah & jumlah bantuan"
                          >
                            <History className="h-3.5 w-3.5" />
                            Sejarah Bantuan
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(b)}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            title="Kemaskini profil"
                            aria-label={`Kemaskini ${b.fullName}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(b)}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                            title="Padam profil"
                            aria-label={`Padam ${b.fullName}`}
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
