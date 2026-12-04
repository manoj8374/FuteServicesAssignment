import multer from 'multer';
import { env } from '../config/env.js';

// Keeps the uploaded file in memory (documents are small) and enforces the
// size limit. File type and content are checked in document.service.js.
export const uploadSingleFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes, files: 1 },
}).single('file');
