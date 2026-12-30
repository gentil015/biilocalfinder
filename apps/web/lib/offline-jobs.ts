import { OFFLINE_JOBS_KEY, bookingsApi } from '@/lib/api';
import { formatBusinessName, formatDisplayName, formatServiceTitle } from '@/lib/format';
import { isLowData } from '@/lib/low-data';

/** Shown by public/offline.html, which has no other way to get anything. */
interface OfflineJob {
  title: string;
  name: string;
  phone: string | null;
  /** A day as YYYY-MM-DD. */
  day: string | null;
  time: string | null;
  place: string | null;
  price: string | null;
}

const HOUR = 3_600_000;
/** Jobs that are agreed and not finished. Only these show a phone number. */
const AGREED = ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'];

function savedAt(userId: string): number {
  try {
    const saved = JSON.parse(localStorage.getItem(OFFLINE_JOBS_KEY) ?? 'null');
    return saved?.userId === userId ? saved.savedAt : 0;
  } catch {
    return 0;
  }
}

function toJob(booking: any): OfflineJob {
  const client = booking.client?.user;
  const request = booking.serviceRequest;
  const price = booking.agreement?.finalPrice ?? booking.agreedPrice;
  return {
    title: formatServiceTitle(request?.title ?? request?.service?.name),
    name:
      booking.viewerRole === 'PROVIDER'
        ? formatDisplayName(`${client?.firstName ?? ''} ${client?.lastName ?? ''}`.trim())
        : formatBusinessName(booking.provider?.businessName),
    phone: booking.contact?.phone ?? null,
    day: (booking.scheduledAt ?? request?.preferredDate)?.slice(0, 10) ?? null,
    time: request?.preferredTime ?? null,
    place: request?.locationNote ?? null,
    price: price == null ? null : `${booking.agreement?.currency ?? booking.currency ?? 'RWF'} ${Number(price).toLocaleString('en-US')}`,
  };
}

/** Keeps the next agreed jobs on this device, a few times a day at most. */
export async function saveJobsForOffline(userId: string, isProvider: boolean): Promise<void> {
  if (!navigator.onLine || Date.now() - savedAt(userId) < (isLowData() ? 24 : 3) * HOUR) return;
  const lists = await Promise.all([bookingsApi.mineAsClient(), isProvider ? bookingsApi.mineAsProvider() : []]);
  const next = lists
    .flat()
    .filter((booking) => AGREED.includes(booking.status))
    .sort((a, b) => (a.scheduledAt ?? '9').localeCompare(b.scheduledAt ?? '9'))
    .slice(0, 6);
  // The phone number is only in the full booking.
  const jobs = await Promise.all(next.map((booking) => bookingsApi.getOne(booking.id).then(toJob)));
  // Someone may have signed out while this was loading.
  if (localStorage.getItem('bii_session') !== '1') return;
  localStorage.setItem(OFFLINE_JOBS_KEY, JSON.stringify({ userId, savedAt: Date.now(), jobs }));
}
