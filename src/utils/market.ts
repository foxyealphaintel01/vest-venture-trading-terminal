import type { MarketSessionState, MarketStatusInfo } from '@/types';

const IST_TZ = 'Asia/Kolkata';

export function getISTDate(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: IST_TZ }));
}

export function formatIST(date: Date): string {
  return date.toLocaleString('en-IN', {
    timeZone: IST_TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', {
    timeZone: IST_TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function getISTHoursMinutes(): { hours: number; minutes: number; day: number } {
  const now = getISTDate();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const day = now.getDay();
  return { hours, minutes, day };
}

export function detectMarketSession(): MarketSessionState {
  const { hours, minutes, day } = getISTHoursMinutes();
  const time = hours * 60 + minutes;

  if (day === 0 || day === 6) return 'MARKET CLOSED';

  if (time >= 9 * 60 && time < 9 * 60 + 15) return 'PRE-MARKET';
  if (time >= 9 * 60 + 15 && time < 15 * 60 + 30) return 'MARKET OPEN';
  if (time >= 15 * 60 + 30 && time < 16 * 60) return 'POST-MARKET';
  return 'MARKET CLOSED';
}

export function isMarketOpen(): boolean {
  return detectMarketSession() === 'MARKET OPEN';
}

export function getMarketStatus(): MarketStatusInfo {
  const session = detectMarketSession();
  const now = getISTDate();
  const { hours, minutes, day } = getISTHoursMinutes();
  const time = hours * 60 + minutes;

  let nextEvent = '';
  if (day === 0 || day === 6) {
    nextEvent = 'Opens Monday 09:15 IST';
  } else if (time < 9 * 60) {
    nextEvent = 'Pre-market 09:00 IST';
  } else if (time < 9 * 60 + 15) {
    nextEvent = 'Market open 09:15 IST';
  } else if (time < 15 * 60 + 30) {
    nextEvent = 'Market close 15:30 IST';
  } else if (time < 16 * 60) {
    nextEvent = 'Post-market close 16:00 IST';
  } else {
    nextEvent = 'Opens tomorrow 09:00 IST';
  }

  return {
    session,
    isOpen: session === 'MARKET OPEN',
    currentTimeIST: formatTime(now),
    nextEvent,
  };
}

export function timeAgo(timestamp: number): string {
  if (!timestamp) return 'never';
  const diff = Date.now() - timestamp;
  if (diff < 1000) return 'just now';
  if (diff < 60000) return `${Math.floor(diff / 1000)} seconds ago`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)} minutes ago`;
  return `${Math.floor(diff / 3600000)} hours ago`;
}

export function formatNumber(n: number, decimals = 2): string {
  if (n === 0 || isNaN(n)) return '0.00';
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCompact(n: number): string {
  if (n >= 1e7) return `${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(2)} L`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toFixed(0);
}

export function formatPrice(n: number): string {
  return formatNumber(n, 2);
}

export function formatSigned(n: number, decimals = 2): string {
  const sign = n >= 0 ? '+' : '';
  return `${sign}${formatNumber(n, decimals)}`;
}

export function formatPercent(n: number): string {
  const sign = n >= 0 ? '+' : '';
  return `${sign}${n.toFixed(2)}%`;
}
