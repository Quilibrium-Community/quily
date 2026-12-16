import { IMAGE_DATA_PREFIX, IMAGE_MEDIA_TYPE, MAX_IMAGE_BYTES, MAX_IMAGE_EDGE, type ChatImage } from './imageAttachment';

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
const MAX_SOURCE_BYTES = 16 * 1024 * 1024;

export async function prepareChatImage(file: File): Promise<ChatImage> {
  if (!IMAGE_ACCEPT.split(',').includes(file.type)) {
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  }
  if (file.size === 0 || file.size > MAX_SOURCE_BYTES) {
    throw new Error('Choose an image up to 16 MB.');
  }

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This image could not be opened. Try another JPEG, PNG, or WebP.');
  });
  try {
    const canvas = document.createElement('canvas');
    let scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser could not prepare the image.');

    // Re-encode pixels to bound the upload and exclude file metadata.
    for (const quality of [0.88, 0.75, 0.7]) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL(IMAGE_MEDIA_TYPE, quality);
      const padding = url.endsWith('==') ? 2 : url.endsWith('=') ? 1 : 0;
      const bytes = (url.length - IMAGE_DATA_PREFIX.length) * 3 / 4 - padding;
      if (url.startsWith(IMAGE_DATA_PREFIX) && bytes <= MAX_IMAGE_BYTES) {
        return { type: 'file', mediaType: IMAGE_MEDIA_TYPE, url };
      }
      scale *= 0.8;
    }
    throw new Error('This image could not fit the upload limit. Try a smaller image.');
  } finally {
    bitmap.close();
  }
}
