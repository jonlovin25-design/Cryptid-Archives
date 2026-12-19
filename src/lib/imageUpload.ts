const MAX_RAW_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const TARGET_SIZE = 192;
const MAX_DATA_URL_LENGTH = 115000;

export async function processAvatarImage(file: File): Promise<string> {
  if (!ALLOWED_MIME.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP image.');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Image must be 10 MB or smaller.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode the selected image.'));
    el.src = rawDataUrl;
  });

  // Center-crop to a clean square avatar at 192x192
  const canvas = document.createElement('canvas');
  canvas.width = TARGET_SIZE;
  canvas.height = TARGET_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas image processing is unavailable in this browser.');
  }

  const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const srcX = ((img.naturalWidth || img.width) - minSide) / 2;
  const srcY = ((img.naturalHeight || img.height) - minSide) / 2;
  ctx.drawImage(img, srcX, srcY, minSide, minSide, 0, 0, TARGET_SIZE, TARGET_SIZE);

  // Encode WebP first, falling back to JPEG to keep document payload compact
  for (const mime of ['image/webp', 'image/jpeg'] as const) {
    for (const quality of [0.82, 0.72, 0.6, 0.48]) {
      const encoded = canvas.toDataURL(mime, quality);
      if (encoded.startsWith(`data:${mime};base64,`) && encoded.length <= MAX_DATA_URL_LENGTH) {
        return encoded;
      }
    }
  }

  throw new Error('Image could not be compressed small enough. Please try a simpler photo.');
}
