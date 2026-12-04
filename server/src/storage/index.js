// File storage for original uploads. The rest of the app uses only this
// interface and does not know which backend is behind it:
//
//   fileStorage.save(key, buffer, contentType)
//   fileStorage.openReadStream(key) -> readable stream
//   fileStorage.remove(key)
//
// S3 is used when S3_BUCKET is set; otherwise a local folder.
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { env } from '../config/env.js';
import { createLocalStorage } from './localStorage.js';
import { createS3Storage } from './s3Storage.js';

export const fileStorage = env.s3Bucket
  ? createS3Storage({ bucket: env.s3Bucket, region: env.awsRegion })
  : createLocalStorage({ directory: env.uploadDir });

// Keys are grouped by organisation and project, e.g.
//   org-3/project-3/0b9c...e1.pdf
// The random id means two uploads can never overwrite each other, and the
// user's own filename is never used as a path.
export function buildStorageKey(orgId, projectId, originalFilename) {
  const extension = path.extname(originalFilename).toLowerCase();
  return `org-${orgId}/project-${projectId}/${randomUUID()}${extension}`;
}
