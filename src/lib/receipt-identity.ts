export const DUPLICATE_RECEIPT_MESSAGE = "هذا الإيصال أو رقم العملية مستخدم مسبقاً؛ يرجى رفع إشعار تحويل جديد";
export function normalizeTransactionReference(value: string): string {
  return value.normalize("NFKC").replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776)).toUpperCase().replace(/[\s-]/g, "");
}
export function validTransactionReference(value: string): boolean {
  return /^[A-Z0-9]{3,80}$/.test(value);
}
export async function receiptFingerprint(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes).buffer);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
