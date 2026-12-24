'use client';

import { io, type Socket } from 'socket.io-client';
import { API_URL, isLoggedIn } from '@/lib/api';

let socket: Socket | null = null;

// One shared socket per browser tab. Authentication rides on the same
// HttpOnly access cookie as REST calls (withCredentials), never a token in
// JavaScript. Call disconnectSocket() on logout.
export function getSocket(): Socket | null {
  if (typeof window === 'undefined') return null;
  if (!isLoggedIn()) return null;

  if (!socket) {
    socket = io(API_URL, { withCredentials: true, transports: ['websocket'] });
  }
  return socket;
}

/**
 * The server closes a socket whose sign-in cookie has expired, and socket.io
 * does not retry after that. Call this after a successful REST request: by then
 * the cookie has been renewed, so connecting again works.
 */
export function reviveSocket() {
  const current = getSocket();
  if (current && !current.connected && !current.active) current.connect();
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
