import { NET_WORTH_THRESHOLDS } from './config.js';

/**
 * Validate that a photo URL uses HTTPS before assigning it to an <img src>.
 */
export function sanitizePhotoUrl(raw) {
  const candidate = String(raw ?? '').trim();
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * Parse a currency or numeric string (e.g. "$251,260.80") into a finite number.
 */
export function parseNetWorth(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const cleaned = String(raw ?? '0').replace(/[^0-9.-]+/g, '');
  const value = parseFloat(cleaned);
  return Number.isFinite(value) ? value : 0;
}

/**
 * Format a numeric value as USD currency.
 */
export function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(Number.isFinite(value) ? value : 0);
}

/**
 * Classify a person's Net Worth into Red (<$100K), Orange ($100K–$200K), or Green (>$200K).
 */
export function getNetWorthTier(netWorth) {
  if (netWorth < NET_WORTH_THRESHOLDS.LOW_MAX) {
    return {
      key: 'red',
      className: 'tier-red',
      label: 'Low (< $100K)',
      color: '#EF3022'
    };
  }
  if (netWorth <= NET_WORTH_THRESHOLDS.MEDIUM_MAX) {
    return {
      key: 'orange',
      className: 'tier-orange',
      label: 'Medium ($100K–$200K)',
      color: '#FDCA35'
    };
  }
  return {
    key: 'green',
    className: 'tier-green',
    label: 'High (> $200K)',
    color: '#3A9F48'
  };
}

/**
 * Derive up to two uppercase initials for avatar fallbacks.
 */
export function getInitials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

/**
 * Normalize raw Google Sheets API value rows (including header row) into structured person records.
 * Skips the header row, strips non-breaking spaces, validates HTTPS photo URLs, and ignores blank rows.
 */
export function normalizeSheetRows(rows) {
  if (!Array.isArray(rows) || rows.length < 2) {
    return [];
  }

  return rows
    .slice(1)
    .filter((row) => Array.isArray(row) && row.some((cell) => String(cell ?? '').trim() !== ''))
    .map((row) => ({
      name: String(row[0] ?? '').replace(/\u00a0/g, ' ').trim(),
      photo: sanitizePhotoUrl(row[1]),
      age: parseInt(String(row[2] ?? '0').trim(), 10) || 0,
      country: String(row[3] ?? '').replace(/\u00a0/g, ' ').trim(),
      interest: String(row[4] ?? '').replace(/\u00a0/g, ' ').trim(),
      netWorth: parseNetWorth(row[5])
    }));
}

/**
 * Compute tier summary counts for the Net Worth legend.
 */
export function summarizeTiers(records) {
  const counts = { red: 0, orange: 0, green: 0 };
  for (const person of records) {
    const tier = getNetWorthTier(person.netWorth);
    counts[tier.key] += 1;
  }
  return counts;
}

/**
 * Check whether a person matches the active Net Worth tier and free-text query.
 */
export function matchesPersonFilter(person, tierKey, { query = '', activeTier = null } = {}) {
  if (activeTier && tierKey !== activeTier) {
    return false;
  }
  const normalizedQuery = String(query ?? '').trim().toLowerCase();
  if (!normalizedQuery) {
    return true;
  }
  const haystack = `${person.name} ${person.country} ${person.interest} ${person.age}`.toLowerCase();
  return haystack.includes(normalizedQuery);
}
