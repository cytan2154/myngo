import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Printer,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  AID_FORMS,
  ASNAF_CATEGORIES,
  AidForm,
  AsnafCategory,
  Beneficiary,
  Distribution,
  NgoDatabase,
} from '../types/ngo';
import {
  formatBeneficiaryCategories,
  formatDateMY,
  formatICInput,
  formatRM,
  generateNextId,
  getBeneficiaryCategories,
  getTodayISO,
  isValidIC,
  maskIC,
} from '../utils/formatters';
import { SignaturePad } from './SignaturePad';

interface WalkInViewProps {
  db: NgoDatabase;
  pdpaMode: boolean;
  onCompleteWalkIn: (payload: {
    beneficiary: Beneficiary;
    isNewBeneficiary: boolean;
    distribution: Distribution;
  }) => void;
  onPrintVoucher: (distributionId: string) => void;
}

export const WalkInView: React.FC<WalkInViewProps> = ({
  db,
  pdpaMode,
  onCompleteWalkIn,
  onPrintVoucher,
}) => {
  const activeCampaigns = useMemo(
    () => db.campaigns.filter((c) => c.status === 'Aktif'),
    [db.campaigns]
  );
  const selectableCampaigns = activeCampaigns.length > 0 ? activeCampaigns : db.campaigns;

  const [campaignId, setCampaignId] = useState(selectableCampaigns[0]?.id || '');
  const [ic, setIc] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<AsnafCategory[]>(['B40']);
  const [aidForm, setAidForm] = useState<AidForm>('Pek Makanan');

  const toggleCategory = (cat: AsnafCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };
  const [amount, setAmount] = useState('');
  const [handledBy, setHandledBy] = useState('');
  const [notes, setNotes] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [overrideDuplicate, setOverrideDuplicate] = useState(false);
  const [error, setError] = useState('');
  const [lastSubmitted, setLastSubmitted] = useState<{
    distributionId: string;
    voucherNo: string;
    fullName: string;
    amount: number;
    isNew: boolean;
  } | null>(null);

  const cleanedIc = ic.trim();
  const icComplete = isValidIC(cleanedIc);

  const existingBeneficiary = useMemo(
    () => (icComplete ? db.beneficiaries.find((b) => b.ic === cleanedIc) || null : null),
    [icComplete, cleanedIc, db.beneficiaries]
  );

  const campaignAidHistory = useMemo(() => {
    if (!icComplete || !campaignId) return [];
    return db.distributions.filter(
      (d) =>
        d.expenseType === 'Agihan Terus kepada Penerima' &&
        d.campaignId === campaignId &&
        d.beneficiaryIc === cleanedIc
    );
  }, [icComplete, campaignId, cleanedIc, db.distributions]);

  const totalHistoricalAid = useMemo(() => {
    if (!icComplete) return 0;
    return db.distributions
      .filter(
        (d) =>
          d.expenseType === 'Agihan Terus kepada Penerima' && d.beneficiaryIc === cleanedIc
      )
      .reduce((sum, d) => sum + d.amount, 0);
  }, [icComplete, cleanedIc, db.distributions]);

  const handleAutoFillExisting = () => {
    if (!existingBeneficiary) return;
    setFullName(existingBeneficiary.fullName);
    setPhone(existingBeneficiary.phone);
    setAddress(existingBeneficiary.address);
    setSelectedCategories(getBeneficiaryCategories(existingBeneficiary));
  };

  const resetForNext = () => {
    setIc('');
    setFullName('');
    setPhone('');
    setAddress('');
    setSelectedCategories(['B40']);
    setAmount('');
    setNotes('');
    setSignatureDataUrl('');
    setOverrideDuplicate(false);
    setError('');
    setLastSubmitted(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!campaignId) {
      setError('Sila pilih Aktiviti Aktif terlebih dahulu.');
      return;
    }
    if (!isValidIC(cleanedIc)) {
      setError('Sila masukkan No. Kad Pengenalan yang sah (XXXXXX-XX-XXXX).');
      return;
    }
    if (campaignAidHistory.length > 0 && !overrideDuplicate) {
      setError(
        'Penerima ini telah menerima bantuan bagi kempen ini. Tandakan pengesahan pengecualian AJK jika perlu meneruskan.'
      );
      return;
    }
    if (!fullName.trim()) {
      setError('Sila masukkan Nama Penuh penerima.');
      return;
    }
    if (!phone.trim()) {
      setError('Sila masukkan No. Telefon penerima.');
      return;
    }
    if (!address.trim()) {
      setError('Sila masukkan Alamat Ringkas / Mukim.');
      return;
    }
    if (selectedCategories.length === 0) {
      setError('Sila tanda sekurang-kurangnya satu Kategori Kelayakan.');
      return;
    }
    const numericAmount = parseFloat(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setError('Sila masukkan Nilai Bantuan (RM) yang sah melebihi 0.');
      return;
    }
    if (!handledBy.trim()) {
      setError('Sila masukkan Nama AJK Pengesah.');
      return;
    }

    const today = getTodayISO();
    const isNew = !existingBeneficiary;

    const beneficiary: Beneficiary = existingBeneficiary
      ? {
          ...existingBeneficiary,
          fullName: fullName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          category: selectedCategories[0],
          categories: selectedCategories,
          verificationStatus: 'Disahkan',
        }
      : {
          ic: cleanedIc,
          fullName: fullName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          category: selectedCategories[0],
          categories: selectedCategories,
          verificationStatus: 'Disahkan',
          registeredDate: today,
          registrationSource: 'Penerima Tambahan / Walk-In',
        };

    const nextDistId = generateNextId(
      'AGH',
      db.distributions.map((d) => d.id),
      3
    );
    const nextVoucherNo = generateNextId(
      'BVR',
      db.distributions.map((d) => d.voucherNo),
      3
    );

    const distribution: Distribution = {
      id: nextDistId,
      date: today,
      campaignId,
      expenseType: 'Agihan Terus kepada Penerima',
      beneficiaryIc: cleanedIc,
      aidForm,
      amount: numericAmount,
      voucherNo: nextVoucherNo,
      handledBy: handledBy.trim(),
      notes:
        notes.trim() ||
        (isNew
          ? 'Pendaftaran & agihan terus di tapak aktiviti (Walk-In).'
          : 'Agihan tambahan di tapak aktiviti (Hari Aktiviti).'),
      signatureDataUrl: signatureDataUrl || undefined,
      isWalkIn: true,
    };

    onCompleteWalkIn({ beneficiary, isNewBeneficiary: isNew, distribution });
    setLastSubmitted({
      distributionId: distribution.id,
      voucherNo: distribution.voucherNo,
      fullName: beneficiary.fullName,
      amount: numericAmount,
      isNew,
    });
  };

  const recentWalkIns = useMemo(
    () =>
      db.distributions
        .filter((d) => d.isWalkIn)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5),
    [db.distributions]
  );

  const beneficiaryMap = useMemo(
    () => new Map(db.beneficiaries.map((b) => [b.ic, b])),
    [db.beneficiaries]
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Success State Card */}
      {lastSubmitted && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
              <div>
                <h2 className="text-base font-bold text-emerald-950">
                  Pendaftaran &amp; Agihan Berjaya Direkodkan
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-emerald-900">
                  <strong>{lastSubmitted.fullName}</strong> (
                  <span className="font-mono">{lastSubmitted.voucherNo}</span>) ·{' '}
                  <span className="font-mono font-semibold">{formatRM(lastSubmitted.amount)}</span>
                  {lastSubmitted.isNew
                    ? ' — Disimpan ke Direktori Penerima sebagai Penerima Tambahan / Walk-In.'
                    : ' — Rekod agihan tambahan berjaya dikaitkan.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onPrintVoucher(lastSubmitted.distributionId)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                <Printer className="h-4 w-4" />
                Cetak Slip
              </button>
              <button
                type="button"
                onClick={resetForNext}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <UserPlus className="h-4 w-4" />
                Daftar Seterusnya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Mobile-First Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-900">
            Pendaftaran Pantas Walk-In (Hari Aktiviti)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Satu borang untuk mendaftar penerima baharu dan merekod agihan bantuan secara serentak.
            Dioptimumkan untuk telefon pintar sukarelawan &amp; AJK di lapangan.
          </p>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <div className="mt-5 space-y-5">
          {/* Active Activity Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              1. Pilih Aktiviti Aktif <span className="text-rose-600">*</span>
            </label>
            <select
              value={campaignId}
              onChange={(e) => {
                setCampaignId(e.target.value);
                setOverrideDuplicate(false);
              }}
              className="mt-1.5 min-h-[46px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              {selectableCampaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} — {c.name} ({c.status})
                </option>
              ))}
            </select>
          </div>

          {/* Instant IC Verification */}
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              2. No. Kad Pengenalan (Semakan Pantas) <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={ic}
              onChange={(e) => {
                setIc(formatICInput(e.target.value));
                setOverrideDuplicate(false);
              }}
              placeholder="Contoh: 850101-11-5432"
              maxLength={14}
              className="mt-1.5 min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-base font-semibold tracking-wide text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />

            {/* Real-time Verification Feedback */}
            {icComplete && existingBeneficiary && (
              <div className="mt-3 rounded-lg border border-teal-200 bg-teal-50/70 p-3.5">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-800" />
                    <div>
                      <p className="text-xs font-bold text-teal-950">
                        Wujud dalam Pangkalan Data: {existingBeneficiary.fullName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-teal-900">
                        {formatBeneficiaryCategories(existingBeneficiary)} · {existingBeneficiary.phone} · Jumlah bantuan
                        terdahulu:{' '}
                        <span className="font-mono font-semibold tabular-nums">
                          {formatRM(totalHistoricalAid)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoFillExisting}
                    className="min-h-[38px] whitespace-nowrap shrink-0 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Auto-Isi Butiran
                  </button>
                </div>
              </div>
            )}

            {icComplete && !existingBeneficiary && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <UserPlus className="h-4 w-4 shrink-0 text-slate-600" />
                <span>
                  Rekod baharu — akan disimpan sebagai{' '}
                  <strong>Penerima Tambahan / Walk-In</strong> dalam Direktori Penerima Utama.
                </span>
              </div>
            )}

            {/* Duplicate Alert for Same Campaign */}
            {campaignAidHistory.length > 0 && (
              <div className="mt-3 rounded-lg border border-amber-400 bg-amber-50 p-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div className="flex-1">
                    <p className="text-xs font-bold text-amber-950">
                      Amaran: Penerima Telah Menerima Bantuan bagi Kempen Ini
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-amber-900">
                      {campaignAidHistory.map((d) => (
                        <li key={d.id} className="font-mono tabular-nums">
                          • {formatDateMY(d.date)} · {d.voucherNo} · {d.aidForm} ·{' '}
                          {formatRM(d.amount)}
                        </li>
                      ))}
                    </ul>
                    <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs font-semibold text-amber-950">
                      <input
                        type="checkbox"
                        checked={overrideDuplicate}
                        onChange={(e) => setOverrideDuplicate(e.target.checked)}
                        className="h-4 w-4 rounded border-amber-500 text-amber-700 focus:ring-amber-600"
                      />
                      Saya sahkan kelulusan khas AJK untuk agihan tambahan ini.
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Recipient Details */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nama Penuh (MyKad) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama penuh penerima"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                No. Telefon <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="012-345 6789"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Kategori Kelayakan <span className="text-rose-600">*</span>{' '}
                <span className="font-normal text-slate-500">(boleh pilih lebih daripada satu)</span>
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {ASNAF_CATEGORIES.map((cat) => {
                  const checked = selectedCategories.includes(cat);
                  return (
                    <label
                      key={cat}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-teal-700 bg-teal-50 text-teal-950'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategory(cat)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span>{cat}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Alamat Ringkas / Mukim <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Kg. / Taman, Mukim, Daerah"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Jenis Bantuan</label>
              <select
                value={aidForm}
                onChange={(e) => setAidForm(e.target.value as AidForm)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {AID_FORMS.map((form) => (
                  <option key={form} value={form}>
                    {form}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nilai Bantuan (RM) <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="150.00"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nama AJK Pengesah <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={handledBy}
                onChange={(e) => setHandledBy(e.target.value)}
                placeholder="Contoh: Encik Kamarul Ariffin (AJK Kebajikan)"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Catatan Ringkas (Pilihan)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Bilangan tanggungan atau butiran pek bantuan"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* Touch-Friendly Digital Signature Pad */}
          <div className="border-t border-slate-100 pt-5">
            <SignaturePad
              value={signatureDataUrl}
              onChange={setSignatureDataUrl}
              label="3. Tandatangan Digital Penerima (Skrin Sentuh)"
            />
          </div>

          <button
            type="submit"
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-teal-800"
          >
            <CheckCircle2 className="h-5 w-5" />
            Daftar &amp; Rekod Agihan Sekarang
          </button>
        </div>
      </form>

      {/* Recent Walk-In Logs */}
      {recentWalkIns.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Rekod Walk-In Terkini ({recentWalkIns.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {recentWalkIns.map((x) => {
              const b = x.beneficiaryIc ? beneficiaryMap.get(x.beneficiaryIc) : undefined;
              return (
                <div
                  key={x.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {b?.fullName || 'Penerima Walk-In'}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      <span className="font-mono tabular-nums">
                        {maskIC(x.beneficiaryIc || '', pdpaMode)}
                      </span>{' '}
                      · {x.aidForm} · {formatDateMY(x.date)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="font-mono font-semibold text-teal-800 tabular-nums">
                      {formatRM(x.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPrintVoucher(x.id)}
                      className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                      title="Cetak slip"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
