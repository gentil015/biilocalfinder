import { useMemo } from 'react';
import type { Href } from 'expo-router';
import { useBookings, useMyRequests } from '@/src/hooks/queries';
import type { BookingItem, ServiceRequestItem } from '@/src/types/api';
import { jobGroup, jobState, type JobGroup, type JobState } from '@/src/utils/job-journey';

export interface ClientJob {
  request: ServiceRequestItem;
  /** With the price and the provider, when the job is booked. */
  booking?: BookingItem;
  state: JobState;
}

/** A request and its booking are one job to a client, so they are one row. */
export function toJobs(requests: ServiceRequestItem[], bookings: BookingItem[]): Record<JobGroup, ClientJob[]> {
  const byRequest = new Map(bookings.map((booking) => [booking.requestId, booking]));
  const groups: Record<JobGroup, ClientJob[]> = { turn: [], waiting: [], booked: [], past: [] };
  for (const request of requests) {
    const booking = byRequest.get(request.id);
    const state = jobState(request, booking?.status ?? request.booking?.status);
    groups[jobGroup(state)].push({ request, booking, state });
  }
  return groups;
}

export function useClientJobs() {
  const requests = useMyRequests();
  const bookings = useBookings(false);
  const groups = useMemo(() => toJobs(requests.data ?? [], bookings.data ?? []), [requests.data, bookings.data]);
  return {
    groups,
    isLoading: requests.isLoading,
    isError: requests.isError,
    isRefetching: requests.isRefetching || bookings.isRefetching,
    refetch: () => Promise.all([requests.refetch(), bookings.refetch()]),
  };
}

export function jobHref({ request, booking }: ClientJob): Href {
  const bookingId = booking?.id ?? request.booking?.id;
  return bookingId ? { pathname: '/booking/[id]', params: { id: bookingId } } : { pathname: '/request/[id]', params: { id: request.id } };
}

const MONTH = 30 * 24 * 60 * 60_000;

/** A job finished not long ago, still without stars. Older servers do not say it, so then nothing is asked. */
export const needsStars = ({ booking }: ClientJob) =>
  booking?.status === 'COMPLETED' && booking.review === null && Boolean(booking.completedAt) && Date.now() - new Date(booking.completedAt!).getTime() < MONTH;
