// ============================================================
// DrawFlow ID Generation Utilities
// ============================================================

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/**
 * Generate a unique ID using timestamp + random characters.
 * Produces URL-safe, collision-resistant IDs.
 */
export function generateId(length: number = 20): string {
  const timestamp = Date.now().toString(36);
  let random = '';
  for (let i = 0; i < length; i++) {
    random += CHARS.charAt(Math.floor(Math.random() * CHARS.length));
  }
  return `${timestamp}_${random}`;
}

/**
 * Generate a short ID for temporary/client-side use.
 */
export function generateShortId(): string {
  return Math.random().toString(36).substring(2, 10);
}

/**
 * Generate a UUID v4 compliant string.
 */
export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
