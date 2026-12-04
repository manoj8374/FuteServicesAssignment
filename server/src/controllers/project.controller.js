import * as documentService from '../services/document.service.js';
import * as projectService from '../services/project.service.js';

export async function listProjects(req, res) {
  res.json({ projects: await projectService.listProjects(req.user) });
}

export async function getProject(req, res) {
  res.json({ project: await projectService.getProject(req.user, req.valid.params.id) });
}

export async function listVersions(req, res) {
  res.json({ versions: await documentService.listVersions(req.user, req.valid.params.id) });
}

export async function uploadVersion(req, res) {
  const version = await documentService.uploadVersion(req.user, req.valid.params.id, req.file);
  res.status(201).json({ version });
}

// Streams the original uploaded file as a download.
export async function downloadVersionFile(req, res, next) {
  const { stream, filename, mimeType } = await documentService.openOriginalFile(
    req.user,
    req.valid.params.id
  );
  res.type(mimeType);
  res.attachment(filename); // Content-Disposition: attachment, safely encoded
  stream.on('error', next);
  stream.pipe(res);
}

export async function getVersion(req, res) {
  res.json({ version: await documentService.getVersion(req.user, req.valid.params.id) });
}
