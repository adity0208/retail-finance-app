/**
 * imageUtils.js — Canvas-based image compression before IndexedDB storage.
 *
 * Problem: Raw phone camera images are 3–8 MB each. Storing them as Base64
 * in IndexedDB rapidly exhausts the 50–60% disk quota browsers allow.
 *
 * Solution: Downscale to MAX_DIM × MAX_DIM, encode as JPEG at QUALITY, then
 * revoke the object URL to prevent memory leaks. Result: 35–80 KB per image.
 */

const MAX_DIM = 400;   // Maximum pixel dimension (width or height)
const QUALITY = 0.75;  // JPEG quality coefficient (0.0–1.0)

/**
 * Compress a File or Blob to a Base64 JPEG data URL.
 * Preserves aspect ratio — only shrinks, never upscales.
 *
 * @param {File|Blob} file              — Source image file from <input type="file">
 * @param {object}    [opts]
 * @param {number}    [opts.maxDim]     — Max pixel dimension, default 400
 * @param {number}    [opts.quality]    — JPEG quality 0–1, default 0.75
 * @returns {Promise<string>}           — Base64 data URL, safe to store in IndexedDB
 */
export function compressImageToBase64(
  file,
  { maxDim = MAX_DIM, quality = QUALITY } = {}
) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // createObjectURL is synchronous and avoids FileReader's event-based API
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      // Revoke immediately after load — frees the Blob memory
      URL.revokeObjectURL(objectUrl);

      // Preserve aspect ratio; only downscale, never upscale
      const ratio = Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight, 1);
      const w = Math.round(img.naturalWidth * ratio);
      const h = Math.round(img.naturalHeight * ratio);

      const canvas = document.createElement('canvas');
      canvas.width  = w;
      canvas.height = h;

      const ctx = canvas.getContext('2d');
      // Smooth bicubic-equivalent downscaling
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);

      resolve(canvas.toDataURL('image/jpeg', quality));
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Image failed to load. Please try a different file.'));
    };

    img.src = objectUrl;
  });
}
