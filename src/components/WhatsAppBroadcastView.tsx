import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  MessageCircle,
  RotateCcw,
  Save,
  Send,
  Users,
} from 'lucide-react';
import { ASNAF_CATEGORIES, AsnafCategory, Campaign, NgoDatabase } from '../types/ngo';
import {
  buildWhatsAppUrl,
  copyTextToClipboard,
  extractMukim,
  formatBeneficiaryCategories,
  formatDateMY,
  formatMalaysiaPhoneWA,
  getBeneficiaryCategories,
  maskIC,
} from '../utils/formatters';

interface WhatsAppBroadcastViewProps {
  db: NgoDatabase;
  pdpaMode: boolean;
  onUpdateCampaignMeta: (
    campaignId: string,
    updates: Pick<Campaign, 'eventTime' | 'location' | 'whatsappGroupLink'>
  ) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

const SENT_STORAGE_KEY = 'amanahros_wa_sent_map_v1';
const GROUP_SENT_STORAGE_KEY = 'amanahros_wa_group_sent_v1';

function buildDefaultTemplate(): string {
  return `Assalamualaikum / Salam Sejahtera {nama},

Sukacita dimaklumkan bahawa pihak {pertubuhan} akan mengadakan program agihan bantuan seperti butiran berikut:

Aktiviti: {aktiviti}
Tarikh: {tarikh}
Masa: {masa}
Lokasi: {lokasi}
{kumpulan_whatsapp}
Peringatan Penting: Sila bawa bersama *Kad Pengenalan (MyKad)* asal anda bagi tujuan pengesahan kehadiran di kaunter pendaftaran.

Terima kasih dan jumpa anda di sana.`;
}

function loadSentMap(): Record<string, Record<string, boolean>> {
  try {
    const raw = localStorage.getItem(SENT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function loadGroupSentMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(GROUP_SENT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export const WhatsAppBroadcastView: React.FC<WhatsAppBroadcastViewProps> = ({
  db,
  pdpaMode,
  onUpdateCampaignMeta,
  onNotify,
}) => {
  const [campaignId, setCampaignId] = useState(db.campaigns[0]?.id || '');
  const activeCampaign =
    db.campaigns.find((c) => c.id === campaignId) || db.campaigns[0] || null;

  const [eventDate, setEventDate] = useState(activeCampaign?.startDate || '');
  const [eventTime, setEventTime] = useState(
    activeCampaign?.eventTime || '09:00 Pagi – 01:00 Petang'
  );
  const [location, setLocation] = useState(
    activeCampaign?.location || 'Dewan Orang Ramai / Pusat Agihan'
  );
  const [whatsappGroupLink, setWhatsappGroupLink] = useState(
    activeCampaign?.whatsappGroupLink || ''
  );
  const [includeGroupInMsg, setIncludeGroupInMsg] = useState(true);
  const [includeRecipientListInGroup, setIncludeRecipientListInGroup] = useState(true);
  const [categoryFilters, setCategoryFilters] = useState<AsnafCategory[]>([]);
  const [mukimFilter, setMukimFilter] = useState<string>('Semua');

  const toggleFilterCategory = (cat: AsnafCategory) => {
    setCategoryFilters((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };
  const [messageTemplate, setMessageTemplate] = useState<string>(buildDefaultTemplate);
  const [sentMap, setSentMap] = useState<Record<string, Record<string, boolean>>>(loadSentMap);
  const [groupSentMap, setGroupSentMap] = useState<Record<string, string>>(loadGroupSentMap);
  const [focusedIc, setFocusedIc] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SENT_STORAGE_KEY, JSON.stringify(sentMap));
    } catch {
      // Ignore storage error
    }
  }, [sentMap]);

  useEffect(() => {
    try {
      localStorage.setItem(GROUP_SENT_STORAGE_KEY, JSON.stringify(groupSentMap));
    } catch {
      // Ignore storage error
    }
  }, [groupSentMap]);

  useEffect(() => {
    if (!activeCampaign) return;
    setEventDate(activeCampaign.startDate);
    setEventTime(activeCampaign.eventTime || '09:00 Pagi – 01:00 Petang');
    setLocation(activeCampaign.location || 'Pusat Komuniti Pertubuhan');
    setWhatsappGroupLink(activeCampaign.whatsappGroupLink || '');
  }, [activeCampaign]);

  const mukimOptions = useMemo(() => {
    const set = new Set<string>();
    db.beneficiaries.forEach((b) => {
      const m = extractMukim(b.address);
      if (m) set.add(m);
    });
    return Array.from(set).sort();
  }, [db.beneficiaries]);

  const filteredRecipients = useMemo(() => {
    return db.beneficiaries.filter((b) => {
      const matchCat =
        categoryFilters.length === 0 ||
        categoryFilters.some((cf) => getBeneficiaryCategories(b).includes(cf));
      const matchMukim =
        mukimFilter === 'Semua' || extractMukim(b.address) === mukimFilter;
      return matchCat && matchMukim;
    });
  }, [db.beneficiaries, categoryFilters, mukimFilter]);

  const currentSentForCampaign = activeCampaign ? sentMap[activeCampaign.id] || {} : {};

  const trimmedGroup = whatsappGroupLink.trim();
  const isGroupUrl = /^https?:\/\//i.test(trimmedGroup);
  const groupDigits = !isGroupUrl ? formatMalaysiaPhoneWA(trimmedGroup) : '';

  const buildGroupLine = (): string => {
    if (!includeGroupInMsg || !trimmedGroup) return '';
    return isGroupUrl
      ? `Kumpulan WhatsApp Aktiviti: ${trimmedGroup}\n`
      : `No. Kumpulan / Pentadbir WhatsApp Aktiviti: ${trimmedGroup}\n`;
  };

  const renderMessageFor = (recipientName: string, omitGroupLine = false): string => {
    const groupLine = omitGroupLine ? '' : buildGroupLine();
    const hasPlaceholder = messageTemplate.includes('{kumpulan_whatsapp}');
    let rendered = messageTemplate
      .replaceAll('{nama}', recipientName)
      .replaceAll('{pertubuhan}', db.organization.name)
      .replaceAll('{aktiviti}', activeCampaign?.name || 'Program Agihan Bantuan')
      .replaceAll('{tarikh}', formatDateMY(eventDate))
      .replaceAll('{masa}', eventTime || '-')
      .replaceAll('{lokasi}', location || '-')
      .replaceAll('{kumpulan_whatsapp}', groupLine);

    if (!hasPlaceholder && groupLine) {
      rendered = `${rendered}\n\n${groupLine.trim()}`;
    }
    return rendered;
  };

  const buildGroupBroadcastMessage = (): string => {
    let msg = renderMessageFor('Semua Penerima Bantuan', true).trim();
    if (includeRecipientListInGroup && filteredRecipients.length > 0) {
      const list = filteredRecipients
        .map((b, i) => `${i + 1}. ${b.fullName} (${formatBeneficiaryCategories(b)})`)
        .join('\n');
      msg += `\n\n*Senarai Penerima (${filteredRecipients.length} orang):*\n${list}`;
    }
    return msg;
  };

  // True 1-click WhatsApp deep link: pre-fills the message automatically (NO copy/paste needed!)
  // - Phone number: opens directly to that chat with pre-filled text (wa.me/<digits>?text=...)
  // - Invite link / blank: opens WhatsApp share picker with pre-filled text so user just selects the NGO group and hits Send
  const groupOneClickSendUrl = groupDigits
    ? buildWhatsAppUrl(groupDigits, buildGroupBroadcastMessage())
    : `https://api.whatsapp.com/send?text=${encodeURIComponent(buildGroupBroadcastMessage())}`;

  const groupSentTimestamp = activeCampaign ? groupSentMap[activeCampaign.id] : undefined;

  const handleGroupSendClicked = () => {
    if (!activeCampaign) return;
    const nowLabel = new Date().toLocaleTimeString('ms-MY', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const dateLabel = formatDateMY(new Date().toISOString().slice(0, 10));
    setGroupSentMap((prev) => ({
      ...prev,
      [activeCampaign.id]: `${dateLabel}, ${nowLabel}`,
    }));
    onNotify(
      groupDigits
        ? 'Membuka WhatsApp terus dengan mesej siap diisi (tanpa salin & tampal).'
        : 'Membuka WhatsApp dengan mesej siap diisi — pilih kumpulan aktiviti anda dan tekan Hantar.'
    );
  };

  const handleSaveCampaignDetails = () => {
    if (!activeCampaign) return;
    onUpdateCampaignMeta(activeCampaign.id, {
      eventTime: eventTime.trim(),
      location: location.trim(),
      whatsappGroupLink: trimmedGroup || undefined,
    });
  };

  const markSent = (ic: string, isSent = true) => {
    if (!activeCampaign) return;
    setSentMap((prev) => ({
      ...prev,
      [activeCampaign.id]: {
        ...(prev[activeCampaign.id] || {}),
        [ic]: isSent,
      },
    }));
  };

  const resetQueueStatus = () => {
    if (!activeCampaign) return;
    setSentMap((prev) => ({
      ...prev,
      [activeCampaign.id]: {},
    }));
    setFocusedIc(null);
    onNotify('Status giliran hebahan telah diset semula.');
  };

  const sentCount = filteredRecipients.filter((b) => currentSentForCampaign[b.ic]).length;
  const totalCount = filteredRecipients.length;
  const nextUnsent = filteredRecipients.find((b) => !currentSentForCampaign[b.ic]) || null;

  const progressPct = totalCount > 0 ? Math.round((sentCount / totalCount) * 100) : 0;

  const handleCopyAllNumbersAndMessage = async () => {
    if (filteredRecipients.length === 0) {
      onNotify('Tiada penerima dalam senarai tapisan.', 'error');
      return;
    }
    const numbers = filteredRecipients
      .map((b) => `${formatMalaysiaPhoneWA(b.phone)} (${b.fullName})`)
      .join('\n');
    const cleanTemplate = renderMessageFor('Tuan/Puan');
    const groupSection = trimmedGroup
      ? `\n\nKUMPULAN WHATSAPP AKTIVITI:\n${trimmedGroup}`
      : '';
    const combined = `SENARAI NOMBOR TELEFON (${filteredRecipients.length} penerima):\n${numbers}${groupSection}\n\n---\nMESEJ HEBAHAN:\n${cleanTemplate}`;

    const ok = await copyTextToClipboard(combined);
    if (ok) {
      onNotify(`Semua ${filteredRecipients.length} nombor & mesej telah disalin ke papan keratan.`);
    } else {
      onNotify('Gagal menyalin teks. Sila cuba lagi.', 'error');
    }
  };

  const handleCopyNumbersOnly = async () => {
    if (filteredRecipients.length === 0) return;
    const rawNumbers = filteredRecipients.map((b) => formatMalaysiaPhoneWA(b.phone)).join(', ');
    const ok = await copyTextToClipboard(rawNumbers);
    if (ok) {
      onNotify('Semua nombor telefon (format 601...) telah disalin.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Configuration Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Campaign & Audience Selection */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              1. Pilih Aktiviti &amp; Tapis Kumpulan Penerima
            </h2>
            <p className="text-xs text-slate-500">
              Butiran kempen diisi secara automatik ke dalam templat mesej WhatsApp.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Pilih Kempen</label>
              <select
                value={activeCampaign?.id || ''}
                onChange={(e) => {
                  setCampaignId(e.target.value);
                  setFocusedIc(null);
                }}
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
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Masa Aktiviti</label>
              <input
                type="text"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Lokasi / Tempat</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            {/* NGO WhatsApp Group — 1-Click Direct Send (No Copy/Paste) */}
            <div className="sm:col-span-2 rounded-xl border border-emerald-300 bg-emerald-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                  <Users className="h-4 w-4 text-emerald-700" />
                  Hantar Terus ke Kumpulan WhatsApp Aktiviti (Satu-Klik)
                </label>
                {groupSentTimestamp ? (
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Dihantar · {groupSentTimestamp}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    <Clock className="h-3.5 w-3.5" />
                    Belum Dihantar
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={whatsappGroupLink}
                  onChange={(e) => setWhatsappGroupLink(e.target.value)}
                  placeholder="No. WhatsApp Kumpulan / Admin (cth: 012-345 6789) atau pautan kumpulan"
                  className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
                <button
                  type="button"
                  onClick={handleSaveCampaignDetails}
                  className="inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-emerald-700 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan
                </button>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-emerald-950">
                <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                  <input
                    type="checkbox"
                    checked={includeRecipientListInGroup}
                    onChange={(e) => setIncludeRecipientListInGroup(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-emerald-500 text-emerald-700 focus:ring-emerald-600"
                  />
                  Sertakan senarai nama penerima ({filteredRecipients.length}) dalam mesej kumpulan
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                  <input
                    type="checkbox"
                    checked={includeGroupInMsg}
                    onChange={(e) => setIncludeGroupInMsg(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-emerald-500 text-emerald-700 focus:ring-emerald-600"
                  />
                  Sertakan no./pautan kumpulan dalam mesej individu
                </label>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <a
                  href={groupOneClickSendUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleGroupSendClicked}
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-emerald-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  {groupDigits
                    ? 'Hantar Terus ke Kumpulan WhatsApp'
                    : 'Hantar Satu-Klik ke Kumpulan WhatsApp'}
                </a>

                {isGroupUrl && (
                  <a
                    href={trimmedGroup}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-emerald-300 bg-white px-3 py-2.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
                  >
                    Buka Pautan Kumpulan
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <p className="mt-2 text-[11px] leading-relaxed text-emerald-900/80">
                Mesej diisi secara automatik terus dalam WhatsApp tanpa perlu salin &amp; tampal.
                {groupDigits
                  ? ` Terus ke nombor ${trimmedGroup}.`
                  : ' Klik butang di atas untuk pilih kumpulan aktiviti anda dan terus tekan Hantar.'}
              </p>
            </div>

            <div className="sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-700">
                  Kategori Kelayakan{' '}
                  <span className="font-normal text-slate-500">
                    (boleh tanda lebih daripada satu)
                  </span>
                </label>
                {categoryFilters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCategoryFilters([])}
                    className="text-xs font-medium text-teal-700 hover:text-teal-800"
                  >
                    Semua ({categoryFilters.length} dipilih)
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ASNAF_CATEGORIES.map((cat) => {
                  const checked = categoryFilters.includes(cat);
                  return (
                    <label
                      key={cat}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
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
                      <span className="truncate">{cat}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Mukim / Kawasan</label>
              <select
                value={mukimFilter}
                onChange={(e) => setMukimFilter(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                <option value="Semua">Semua Mukim / Kawasan</option>
                {mukimOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Bulk Copy Actions */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleCopyAllNumbersAndMessage}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin Semua Nombor &amp; Mesej
            </button>

            <button
              type="button"
              onClick={handleCopyNumbersOnly}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Salin Nombor Sahaja
            </button>
          </div>
        </div>

        {/* Right: Editable Message Template & Preview */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">2. Templat Mesej Hebahan</h2>
              <p className="text-xs text-slate-500">
                Tag: {'{nama}'}, {'{aktiviti}'}, {'{tarikh}'}, {'{masa}'}, {'{lokasi}'},{' '}
                {'{kumpulan_whatsapp}'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMessageTemplate(buildDefaultTemplate())}
              className="whitespace-nowrap shrink-0 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              Set Semula
            </button>
          </div>

          <textarea
            rows={9}
            value={messageTemplate}
            onChange={(e) => setMessageTemplate(e.target.value)}
            className="mt-3 w-full flex-1 rounded-lg border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />

          {filteredRecipients[0] && (
            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
              <p className="text-[11px] font-semibold text-emerald-900">
                Pratonton untuk: {filteredRecipients[0].fullName}
              </p>
              <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-slate-700 line-clamp-4">
                {renderMessageFor(filteredRecipients[0].fullName)}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Queue Mode Header & Next Rapid-Step Action */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">
              3. Hantar Hebahan Semua (Satu-Klik Giliran)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {sentCount} / {totalCount}
              </span>{' '}
              penerima telah dihantar ({progressPct}%) · Klik butang WhatsApp untuk membuka mesej
              dan mengemaskini status secara automatik.
            </p>
            <div className="mt-2 h-1.5 w-56 max-w-full overflow-hidden rounded-sm bg-slate-100">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {nextUnsent ? (
              <a
                href={buildWhatsAppUrl(nextUnsent.phone, renderMessageFor(nextUnsent.fullName))}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  markSent(nextUnsent.ic, true);
                  setFocusedIc(nextUnsent.ic);
                  onNotify(`Membuka WhatsApp untuk ${nextUnsent.fullName}.`);
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
              >
                <Send className="h-3.5 w-3.5" />
                Hantar Seterusnya ({nextUnsent.fullName.split(' ').slice(0, 2).join(' ')})
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            ) : (
              totalCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 border border-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  Semua penerima telah dihantar
                </span>
              )
            )}

            {sentCount > 0 && (
              <button
                type="button"
                onClick={resetQueueStatus}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Set Semula Status
              </button>
            )}
          </div>
        </div>

        {/* Recipient Queue Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="w-12 px-5 py-3 text-center">Bil</th>
                <th className="px-4 py-3">Penerima &amp; Mukim</th>
                <th className="px-4 py-3">No. Telefon (WhatsApp)</th>
                <th className="px-4 py-3">Status Hebahan</th>
                <th className="px-5 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecipients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                    Tiada penerima yang sepadan dengan tapisan kategori/mukim.
                  </td>
                </tr>
              ) : (
                filteredRecipients.map((b, idx) => {
                  const isSent = Boolean(currentSentForCampaign[b.ic]);
                  const isNext = nextUnsent?.ic === b.ic;
                  const waUrl = buildWhatsAppUrl(b.phone, renderMessageFor(b.fullName));
                  return (
                    <tr
                      key={b.ic}
                      className={`transition-colors ${
                        isNext || focusedIc === b.ic
                          ? 'bg-emerald-50/50 hover:bg-emerald-50/80'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-5 py-3.5 text-center font-mono text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">{b.fullName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          <span className="font-mono tabular-nums">{maskIC(b.ic, pdpaMode)}</span> ·{' '}
                          {formatBeneficiaryCategories(b)} · {extractMukim(b.address)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {b.phone}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          wa.me/{formatMalaysiaPhoneWA(b.phone)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {isSent ? (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Telah Dihantar
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                            <Clock className="h-3.5 w-3.5" />
                            Belum Dihantar
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => markSent(b.ic, !isSent)}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                          >
                            {isSent ? 'Tanda Belum' : 'Tanda Sudah'}
                          </button>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              markSent(b.ic, true);
                              setFocusedIc(b.ic);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                              isSent
                                ? 'border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50'
                                : 'bg-emerald-700 text-white hover:bg-emerald-800'
                            }`}
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            {isSent ? 'Hantar Semula' : 'Hantar WhatsApp'}
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
