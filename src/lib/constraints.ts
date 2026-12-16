export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export const FIELD_LIMITS = {
  id: 128,
  shortCode: 60,
  name: 120,
  longName: 140,
  companyName: 160,
  email: 200,
  phone: 40,
  address: 300,
  cityStateCountry: 100,
  postalCode: 30,
  currency: 10,
  logoDataUrl: 260000,
  category: 80,
  unit: 40,
  date: 20,
  materialsUsed: 240,
  description: 400,
  remark: 500,
  productsSupplied: 200,
  summary: 400,
} as const;

export function clampStr(value: unknown, maxLen: number): string {
  const str = typeof value === 'string' ? value.trim() : String(value ?? '').trim();
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

export function toNonNegativeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

export function toPositiveNumber(value: unknown, minVal = 0.0001): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < minVal) return null;
  return num;
}

export function isValidImageDataUrl(url: string | undefined): boolean {
  if (!url) return true;
  if (url.length > FIELD_LIMITS.logoDataUrl) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
}

export function formatCurrency(amount: number, currency = '₦'): string {
  return `${currency}${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
