import multer from 'multer';
import { AppError } from '../lib/errors.js';

export const notFound = () => { throw new AppError('NOT_FOUND'); };

function toAppError(error) {
  if (error instanceof AppError) return error;
  if (error instanceof multer.MulterError) {
    return new AppError(error.code === 'LIMIT_FILE_SIZE' ? 'PHOTO_TOO_BIG' : 'INVALID_INPUT');
  }
  // Broken JSON, a broken upload, a body that is too large.
  if (error.status >= 400 && error.status < 500) return new AppError('INVALID_INPUT');
  if (/Unexpected end of form|Malformed part header|Boundary not found/.test(error.message)) {
    return new AppError('INVALID_INPUT');
  }
  if (error.name === 'MongooseServerSelectionError' || error.name === 'MongoNetworkError') {
    console.error('Database:', error.message);
    return new AppError('DATABASE_DOWN');
  }
  // A mistake of ours: the details go to the log and never to the browser.
  console.error(error);
  return new AppError('SERVER_ERROR');
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);
  const { status, code, details } = toAppError(error);
  return res.status(status).json({ error: { code, ...(details && { details }) } });
}
