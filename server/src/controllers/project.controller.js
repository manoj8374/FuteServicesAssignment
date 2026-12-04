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

export async function getVersion(req, res) {
  res.json({ version: await documentService.getVersion(req.user, req.valid.params.id) });
}
