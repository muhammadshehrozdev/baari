import sharp from 'sharp';
import { AppError } from './errors.js';

const MAX_PIXELS = 50_000_000;

// Opens the upload as an image and writes a new JPEG from its pixels. Whatever else was in the
// file, such as the place where the photo was taken or a hidden script, is left behind.
export async function cleanPhoto(buffer) {
  try {
    const image = sharp(buffer, { limitInputPixels: MAX_PIXELS });
    const { format } = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error(`Unsupported format: ${format}`);
    return await image
      .rotate()
      .resize(1400, 1400, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 74 })
      .toBuffer();
  } catch {
    throw new AppError('NOT_A_PHOTO');
  }
}
