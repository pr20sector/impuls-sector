export function safeNumber(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (value === null || value === undefined) return 0;
  const raw = String(value).trim();
  if (!raw || raw === '-' || raw === '—' || raw === 'н/д' || raw === 'N/A') return 0;
  // Remove spaces/nbsp, replace comma with dot
  const cleaned = raw.replace(/[\s\u00A0]/g, '').replace(',', '.');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function safeString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  const str = String(value).trim();
  return str === '' ? fallback : str;
}

export function formatNumber(value: number, decimals = 2): string {
  const num = Number.isFinite(value) ? value : 0;
  const fixed = Math.abs(num).toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sign = num < 0 ? '-' : '';
  return decimals > 0 ? `${sign}${formattedInt},${decPart}` : `${sign}${formattedInt}`;
}

export function formatBYN(value: number, decimals = 2): string {
  return `${formatNumber(value, decimals)} BYN`;
}

export function formatCompactBYN(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${formatNumber(value / 1_000_000, 2)} млн BYN`;
  }
  if (abs >= 10_000) {
    return `${formatNumber(value, 0)} BYN`;
  }
  return formatBYN(value, 2);
}

export function formatCompactAxisTick(value: number): string {
  const num = Number(value);
  if (!Number.isFinite(num) || num === 0) return '0';
  const abs = Math.abs(num);
  if (abs >= 1_000_000) {
    const m = num / 1_000_000;
    return `${Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1).replace('.', ',')} млн`;
  }
  if (abs >= 1_000) {
    const k = num / 1_000;
    return `${Math.round(k)} тыс`;
  }
  return String(Math.round(num));
}

export function formatPercent(value: number, decimals = 1): string {
  const num = Number.isFinite(value) ? value : 0;
  return `${formatNumber(num, decimals)}%`;
}

export function formatDateTimeRu(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
  } catch {
    return isoString;
  }
}

export function extractSnapshotDateFromFilename(filename: string): string {
  // Pattern 1: YYYYMMDD e.g. Puls_Biznesa_20261201.xlsx
  const yyyymmdd = filename.match(/(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
  if (yyyymmdd) {
    return `${yyyymmdd[3]}.${yyyymmdd[2]}.${yyyymmdd[1]}`;
  }
  // Pattern 2: YYYY-MM-DD or YYYY_MM_DD
  const isoMatch = filename.match(/(20\d{2})[-_.](0[1-9]|1[0-2])[-_.](0[1-9]|[12]\d|3[01])/);
  if (isoMatch) {
    return `${isoMatch[3]}.${isoMatch[2]}.${isoMatch[1]}`;
  }
  // Pattern 3: DD.MM.YYYY or DD-MM-YYYY
  const dmyMatch = filename.match(/(0[1-9]|[12]\d|3[01])[-_.](0[1-9]|1[0-2])[-_.](20\d{2})/);
  if (dmyMatch) {
    return `${dmyMatch[1]}.${dmyMatch[2]}.${dmyMatch[3]}`;
  }
  // Fallback to current date
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}
