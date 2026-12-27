import { growthApi } from '@/lib/api';

const KEY = 'bii.friend-code';

/** Keeps the code from an invitation link until there is an account, however the person signs up. */
export function keepFriendCode(code: string | null) {
  try {
    if (code) sessionStorage.setItem(KEY, code);
  } catch {
    // Without storage the invitation is only not counted.
  }
}

/** The API counts it only for a new account. */
export function sendFriendCode() {
  try {
    const code = sessionStorage.getItem(KEY);
    if (!code) return;
    sessionStorage.removeItem(KEY);
    void growthApi.trackReferral(code);
  } catch {
    // As above.
  }
}
