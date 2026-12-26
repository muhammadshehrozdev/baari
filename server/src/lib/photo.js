import sharp from 'sharp';
import { AppError } from './errors.js';

const MAX_PIXELS = 50_000_000;

// How JPEG, PNG and WebP files begin. Anything else is refused before an image library reads it.
const looksLikePhoto = (buffer) => {
  const start = buffer.toString('latin1', 0, 12);
  return start.startsWith('\xff\xd8\xff') || start.startsWith('\x89PNG\r\n') || /^RIFF.{4}WEBP$/s.test(start);
};

// Opens the upload as an image and writes a new JPEG from its pixels. Whatever else was in the
// file, such as the place where the photo was taken or a hidden script, is left behind.
export async function cleanPhoto(buffer) {
  try {
    if (!looksLikePhoto(buffer)) throw new Error('Not a JPEG, PNG or WebP file');
    return await sharp(buffer, { limitInputPixels: MAX_PIXELS })
      .rotate()
      .resize(1400, 1400, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 74 })
      .toBuffer();
  } catch {
    throw new AppError('NOT_A_PHOTO');
  }
}
