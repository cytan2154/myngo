import { AsnafCategory, NgoDatabase } from '../types/ngo';

export function formatRM(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `RM ${num.toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateMY(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function maskIC(ic: string, enabled: boolean): string {
  if (!ic) return '-';
  if (!enabled) return ic;
  const cleaned = ic.trim();
  if (/^\d{6}-\d{2}-\d{4}$/.test(cleaned)) {
    return `${cleaned.slice(0, 6)}-**-${cleaned.slice(10)}`;
  }
  if (cleaned.length >= 8) {
    return `${cleaned.slice(0, 6)}-**-${cleaned.slice(-4)}`;
  }
  return '****';
}

export function formatICInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  if (digits.length <= 6) return digits;
  if (digits.length <= 8) return `${digits.slice(0, 6)}-${digits.slice(6)}`;
  return `${digits.slice(0, 6)}-${digits.slice(6, 8)}-${digits.slice(8)}`;
}

export function isValidIC(ic: string): boolean {
  return /^\d{6}-\d{2}-\d{4}$/.test(ic.trim());
}

export function daysBetweenISO(dateA: string, dateB: string): number {
  const a = new Date(`${dateA}T00:00:00`);
  const b = new Date(`${dateB}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return Infinity;
  return Math.abs(Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24)));
}

export function generateNextId(prefix: string, existingIds: string[], padLength = 2): string {
  const year = new Date().getFullYear();
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let maxNum = 0;
  for (const id of existingIds) {
    const match = id.match(pattern);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${year}-${String(maxNum + 1).padStart(padLength, '0')}`;
}

export function numberToMalayWords(amount: number): string {
  const ones = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Lapan',
    'Sembilan',
  ];

  const convertBelowThousand = (n: number): string => {
    const parts: string[] = [];
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    if (hundreds > 0) {
      parts.push(hundreds === 1 ? 'Seratus' : `${ones[hundreds]} Ratus`);
    }
    if (rem >= 10 && rem <= 19) {
      if (rem === 10) parts.push('Sepuluh');
      else if (rem === 11) parts.push('Sebelas');
      else parts.push(`${ones[rem - 10]} Belas`);
    } else {
      const tens = Math.floor(rem / 10);
      const unit = rem % 10;
      if (tens > 0) parts.push(`${ones[tens]} Puluh`);
      if (unit > 0) parts.push(ones[unit]);
    }
    return parts.join(' ');
  };

  const rounded = Math.round(Math.abs(amount) * 100);
  const ringgit = Math.floor(rounded / 100);
  const sen = rounded % 100;

  if (ringgit === 0 && sen === 0) return 'Ringgit Malaysia Sifar Sahaja';

  const segments: string[] = [];
  const millions = Math.floor(ringgit / 1_000_000);
  const thousands = Math.floor((ringgit % 1_000_000) / 1000);
  const units = ringgit % 1000;

  if (millions > 0) segments.push(`${convertBelowThousand(millions)} Juta`);
  if (thousands > 0) {
    segments.push(thousands === 1 ? 'Seribu' : `${convertBelowThousand(thousands)} Ribu`);
  }
  if (units > 0) segments.push(convertBelowThousand(units));

  let result = `Ringgit Malaysia ${segments.length > 0 ? segments.join(' ') : 'Sifar'}`;
  if (sen > 0) {
    result += ` dan Sen ${convertBelowThousand(sen)}`;
  }
  return `${result} Sahaja`;
}

function escapeCSVCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | undefined>>
): void {
  const lines = [
    headers.map(escapeCSVCell).join(','),
    ...rows.map((row) => row.map(escapeCSVCell).join(',')),
  ];
  // UTF-8 BOM ensures Bahasa Melayu characters open cleanly in Microsoft Excel
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadJSON(filename: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function validateImportedDatabase(raw: unknown): raw is NgoDatabase {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.campaigns)) return false;
  if (!Array.isArray(obj.donations)) return false;
  if (!Array.isArray(obj.beneficiaries)) return false;
  if (!Array.isArray(obj.distributions)) return false;
  return true;
}

export function formatMalaysiaPhoneWA(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('60')) return digits;
  if (digits.startsWith('0')) return `60${digits.slice(1)}`;
  return `60${digits}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const formatted = formatMalaysiaPhoneWA(phone);
  if (!formatted) return '';
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}

export function extractMukim(address: string): string {
  const match = address.match(/mukim\s+([^,]+)/i);
  if (match && match[1]) {
    return `Mukim ${match[1].trim()}`;
  }
  const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  return parts.length >= 2 ? parts[parts.length - 1] : address.trim();
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.className = 'fixed -top-96 left-0 opacity-0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function getBeneficiaryCategories(b: {
  category: AsnafCategory;
  categories?: AsnafCategory[];
}): AsnafCategory[] {
  if (Array.isArray(b.categories) && b.categories.length > 0) {
    return b.categories;
  }
  return [b.category];
}

export function formatBeneficiaryCategories(b: {
  category: AsnafCategory;
  categories?: AsnafCategory[];
}): string {
  return getBeneficiaryCategories(b).join(', ');
}
