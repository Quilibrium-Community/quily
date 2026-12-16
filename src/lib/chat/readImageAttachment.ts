import { IMAGE_DATA_PREFIX, IMAGE_MEDIA_TYPE, MAX_IMAGE_BYTES, MAX_IMAGE_EDGE } from './imageAttachment';

const MAX_BASE64_LENGTH = 4 * Math.ceil(MAX_IMAGE_BYTES / 3);

function hasJpegDimensions(bytes: Buffer) {
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) {
    return false;
  }

  // Canvas exports baseline or progressive JPEG. Read its frame header
  // without allocating a pixel buffer for an untrusted upload.
  let hasFrame = false;
  for (let offset = 2; offset + 4 < bytes.length;) {
    if (bytes[offset++] !== 0xff) return false;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (offset + 2 > bytes.length) return false;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) return false;
    if (marker === 0xc0 || marker === 0xc2) {
      if (hasFrame || length < 8) return false;
      const height = bytes.readUInt16BE(offset + 3);
      const width = bytes.readUInt16BE(offset + 5);
      if (width < 1 || width > MAX_IMAGE_EDGE || height < 1 || height > MAX_IMAGE_EDGE) return false;
      hasFrame = true;
    }
    if (marker === 0xda) return hasFrame && length >= 8 && offset + length < bytes.length - 2;
    offset += length;
  }
  return false;
}

type ImageResult = { image: Buffer; messageIndex: number } | { error: string; status: number } | null;

export function readChatImage(messages: Record<string, unknown>[]): ImageResult {
  let result: ImageResult = null;
  for (const [messageIndex, message] of messages.entries()) {
    if (!Array.isArray(message?.parts)) continue;
    for (const part of message.parts) {
      if (part?.type !== 'file') continue;
      if (result || message.role !== 'user') {
        return { error: 'Send one image in a user message per request.', status: 400 };
      }
      if (part.mediaType !== IMAGE_MEDIA_TYPE || typeof part.url !== 'string' || !part.url.startsWith(IMAGE_DATA_PREFIX)) {
        return { error: 'Attach a supported image using the chat image picker.', status: 400 };
      }
      const encoded = part.url.slice(IMAGE_DATA_PREFIX.length);
      if (encoded.length > MAX_BASE64_LENGTH) {
        return { error: 'The prepared image exceeds the 1 MiB upload limit.', status: 413 };
      }
      const image = Buffer.from(encoded, 'base64');
      if (image.length > MAX_IMAGE_BYTES) {
        return { error: 'The prepared image exceeds the 1 MiB upload limit.', status: 413 };
      }
      if (image.toString('base64') !== encoded || !hasJpegDimensions(image)) {
        return { error: 'This image is invalid. Try attaching it again.', status: 400 };
      }
      result = { image, messageIndex };
    }
  }
  return result;
}
