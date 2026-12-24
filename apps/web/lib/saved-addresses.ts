/** Places a client uses often. Kept on this device only; never sent anywhere by itself. */
export type SavedAddress = { id: string; label: string; address: string; city?: string; notes?: string };

const KEY = 'bii_saved_addresses_v1';

export function loadSavedAddresses(): SavedAddress[] {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

/** False when the browser refuses to store it (private window, storage full). */
export function storeSavedAddresses(items: SavedAddress[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function savedAddressText(item: SavedAddress): string {
  return [item.address, item.city].filter(Boolean).join(', ') + (item.notes ? ` (${item.notes})` : '');
}
