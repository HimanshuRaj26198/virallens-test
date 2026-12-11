import multer from 'multer';
import { UPLOAD_LIMITS } from '@shared/config/constants';

// Files are held in memory: they are small enough (size-capped) and go straight to object
// storage, so nothing user-supplied is ever written to the server's disk.
export const singleFileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: UPLOAD_LIMITS.MAX_FILE_BYTES, files: 1, fields: 5, parts: 6 },
  // Multer decodes file names as latin1 by default, which garbles non-English names.
  defParamCharset: 'utf8',
}).single(UPLOAD_LIMITS.FILE_FIELD);
