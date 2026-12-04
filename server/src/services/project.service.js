import * as projectRepository from '../repositories/project.repository.js';
import { NotFoundError } from '../utils/errors.js';

export function listProjects(user) {
  return projectRepository.listByOrg(user.orgId);
}

// Throws 404 when the project does not exist OR belongs to another
// organisation: the two cases are indistinguishable to the caller.
export async function getProject(user, projectId) {
  const project = await projectRepository.findById(user.orgId, projectId);
  if (!project) throw new NotFoundError('Project');
  return project;
}
