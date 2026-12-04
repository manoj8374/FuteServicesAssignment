import path from 'node:path';
import { extractText as extractPdfText, getDocumentProxy } from 'unpdf';
import { env } from '../config/env.js';
import { withTransaction } from '../db/transaction.js';
import * as documentVersionRepository from '../repositories/documentVersion.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import { NotFoundError, ValidationError } from '../utils/errors.js';
import { getProject } from './project.service.js';

const TXT = 'text/plain';
const PDF = 'application/pdf';

function extractTxt(buffer) {
  if (buffer.includes(0)) {
    throw new ValidationError('This .txt file contains binary data and cannot be read as text.');
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw new ValidationError('This .txt file is not valid UTF-8 text.');
  }
}

async function extractPdf(buffer) {
  if (buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new ValidationError('This file has a .pdf name but is not a PDF.');
  }
  let text;
  try {
    const pdf = await getDocumentProxy(new Uint8Array(buffer), { verbosity: 0 });
    ({ text } = await extractPdfText(pdf, { mergePages: true }));
  } catch {
    throw new ValidationError('This PDF could not be read. It may be damaged or password-protected.');
  }
  if (!text || !text.trim()) {
    throw new ValidationError(
      'This PDF has no selectable text. Scanned or image-only PDFs are not supported.'
    );
  }
  return text;
}

// Validates the uploaded file and returns its type and text.
// Exported for unit tests.
export async function extractText(file) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new ValidationError('Choose a non-empty .txt or .pdf file to upload.');
  }

  // The type is decided by the file extension and then confirmed against the
  // actual bytes; the browser-supplied MIME type is not trusted.
  const extension = path.extname(file.originalname || '').toLowerCase();
  let mimeType;
  let text;
  if (extension === '.txt') {
    mimeType = TXT;
    text = extractTxt(file.buffer);
  } else if (extension === '.pdf') {
    mimeType = PDF;
    text = await extractPdf(file.buffer);
  } else {
    throw new ValidationError('Only .txt and text-based .pdf files are accepted.');
  }

  // PostgreSQL text cannot hold NUL characters.
  text = text.replace(/\u0000/g, '').trim();
  if (!text) {
    throw new ValidationError('The file contains no text.');
  }
  if (text.length > env.maxDocumentChars) {
    throw new ValidationError(
      `The document is too long (${text.length} characters). The limit is ${env.maxDocumentChars}.`
    );
  }
  return { mimeType, text };
}

export async function uploadVersion(user, projectId, file) {
  const { mimeType, text } = await extractText(file);
  const filename = path.basename(file.originalname).slice(0, 255);

  const versionId = await withTransaction(async (db) => {
    const project = await projectRepository.lockById(user.orgId, projectId, db);
    if (!project) throw new NotFoundError('Project');

    return documentVersionRepository.insert(
      user.orgId,
      {
        projectId,
        filename,
        mimeType,
        contentText: text,
        // For TXT the stored text is the original; for PDF keep the bytes too.
        originalFile: mimeType === PDF ? file.buffer : null,
        uploadedBy: user.id,
      },
      db
    );
  });

  return documentVersionRepository.findById(user.orgId, versionId);
}

export async function listVersions(user, projectId) {
  await getProject(user, projectId); // 404 if not in the user's organisation
  return documentVersionRepository.listByProject(user.orgId, projectId);
}

export async function getVersion(user, versionId) {
  const version = await documentVersionRepository.findById(user.orgId, versionId);
  if (!version) throw new NotFoundError('Document version');
  return version;
}
