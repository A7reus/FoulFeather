const tz = { timeZone: 'Asia/Dhaka' } as const;
export const date = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...tz }).format(new Date(iso));
export const dateTime = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, ...tz }).format(new Date(iso));

/** Dhaka has no daylight saving, so the offset is always +06:00. */
export const toInput = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 6 * 3600e3).toISOString().slice(0, 16) : '');
export const fromInput = (v: string) => (v ? new Date(`${v}:00+06:00`).toISOString() : null);
