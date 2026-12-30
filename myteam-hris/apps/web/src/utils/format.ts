export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatWitaClock(isoString: string): string {
  if (!isoString) return '-';
  try {
    const dt = new Date(isoString);
    return (
      new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Makassar',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(dt) + ' WITA'
    );
  } catch {
    return isoString;
  }
}

export function formatShortDate(isoOrDate: string): string {
  if (!isoOrDate) return '-';
  try {
    const dt = new Date(isoOrDate);
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Makassar',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(dt);
  } catch {
    return isoOrDate;
  }
}

export function shortenHash(hash: string | null): string {
  if (!hash) return 'Belum terikat';
  return `${hash.slice(0, 8)}...${hash.slice(-6)}`;
}
