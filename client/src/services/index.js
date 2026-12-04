import { alertService } from './alertService.js';
import { authService } from './authService.js';
import { changeService } from './changeService.js';
import { comparisonService } from './comparisonService.js';
import { projectService } from './projectService.js';

// The real services, in the shape RootStore expects. Tests pass an object
// of the same shape built from fixtures (see fixtures/fakeServices.js).
export const services = {
  auth: authService,
  projects: projectService,
  comparisons: comparisonService,
  changes: changeService,
  alerts: alertService,
};
