export const MAX_QR_IMAGE_BYTES = 4_000_000;

export function qrImageTooLarge(size: number): boolean {
  return !Number.isFinite(size) || size < 0 || size > MAX_QR_IMAGE_BYTES;
}
