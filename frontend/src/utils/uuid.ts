/**
 * UUID v4 üretir.
 *
 * `crypto.randomUUID()` tarayıcılarda yalnızca güvenli bağlamda (HTTPS ya da localhost) vardır.
 * Uygulama HTTP üzerinden (ör. http://5.222.85.49) açıldığında tanımsızdır ve çizim/metin ekleme çöker.
 * `crypto.getRandomValues()` her bağlamda vardır; onunla aynı formatta UUID üretilir.
 */
export function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // sürüm 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // varyant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
