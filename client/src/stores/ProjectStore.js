import { makeAutoObservable, runInAction } from 'mobx';
import { errorMessage } from '../utils/format.js';

// The project list, plus everything on the project detail page:
// versions, uploads, AI comparisons and their changes.
export class ProjectStore {
  projects = [];
  projectsLoading = false;
  projectsError = null;

  project = null;
  projectLoading = false;
  projectError = null;

  versions = [];
  openVersion = null; // a version with its stored text, shown on request
  comparisons = [];
  activeComparison = null; // the comparison whose changes are displayed

  uploading = false;
  uploadError = null;
  uploadMessage = null;

  comparing = false; // true while an AI run or retry is in flight
  compareError = null;

  constructor(root, projectService, comparisonService) {
    this.root = root;
    this.projectService = projectService;
    this.comparisonService = comparisonService;
    makeAutoObservable(this, { root: false, projectService: false, comparisonService: false });
  }

  reset() {
    this.projects = [];
    this.projectsError = null;
    this.resetDetail();
  }

  resetDetail() {
    this.project = null;
    this.projectError = null;
    this.versions = [];
    this.openVersion = null;
    this.comparisons = [];
    this.activeComparison = null;
    this.uploadError = null;
    this.uploadMessage = null;
    this.compareError = null;
  }

  async loadProjects() {
    this.projectsLoading = true;
    this.projectsError = null;
    try {
      const projects = await this.projectService.list();
      runInAction(() => {
        this.projects = projects;
      });
    } catch (err) {
      runInAction(() => {
        this.projectsError = errorMessage(err);
      });
    } finally {
      runInAction(() => {
        this.projectsLoading = false;
      });
    }
  }

  async loadProject(projectId) {
    this.resetDetail();
    this.projectLoading = true;
    try {
      const project = await this.projectService.get(projectId);
      runInAction(() => {
        this.project = project;
      });
      if (this.root.auth.canSeeWorkflow) await this.refreshWorkflow();
    } catch (err) {
      runInAction(() => {
        this.projectError = errorMessage(err);
      });
    } finally {
      runInAction(() => {
        this.projectLoading = false;
      });
    }
  }

  // Reloads versions and comparisons, then shows one comparison's changes:
  // the requested one, else the one already open, else the most recent.
  async refreshWorkflow(showComparisonId) {
    const projectId = this.project.id;
    const [versions, comparisons] = await Promise.all([
      this.projectService.listVersions(projectId),
      this.comparisonService.listForProject(projectId),
    ]);
    const targetId = showComparisonId ?? this.activeComparison?.id ?? comparisons[0]?.id;
    const activeComparison = targetId ? await this.comparisonService.get(targetId) : null;
    runInAction(() => {
      this.versions = versions;
      this.comparisons = comparisons;
      this.activeComparison = activeComparison;
    });
  }

  async showComparison(comparisonId) {
    try {
      const comparison = await this.comparisonService.get(comparisonId);
      runInAction(() => {
        this.activeComparison = comparison;
      });
    } catch (err) {
      runInAction(() => {
        this.compareError = errorMessage(err);
      });
    }
  }

  // Shows a version's stored text; calling it again for the same version hides it.
  async toggleVersion(versionId) {
    if (this.openVersion?.id === versionId) {
      this.openVersion = null;
      return;
    }
    try {
      const version = await this.projectService.getVersion(versionId);
      runInAction(() => {
        this.openVersion = version;
      });
    } catch (err) {
      runInAction(() => {
        this.uploadError = errorMessage(err);
      });
    }
  }

  async uploadVersion(file) {
    this.uploading = true;
    this.uploadError = null;
    this.uploadMessage = null;
    try {
      const version = await this.projectService.uploadVersion(this.project.id, file);
      await this.refreshWorkflow();
      runInAction(() => {
        this.uploadMessage = `Uploaded ${version.filename} as version ${version.versionNumber}.`;
      });
      return true;
    } catch (err) {
      runInAction(() => {
        this.uploadError = errorMessage(err);
      });
      return false;
    } finally {
      runInAction(() => {
        this.uploading = false;
      });
    }
  }

  runComparison(fromVersionId, toVersionId) {
    return this.runAi(() =>
      this.comparisonService.run(this.project.id, fromVersionId, toVersionId)
    );
  }

  retryComparison(comparisonId) {
    return this.runAi(() => this.comparisonService.retry(comparisonId), comparisonId);
  }

  // Shared by run and retry. Whether the AI succeeds or fails, the lists are
  // reloaded so the comparison shows its real stored status (and a failed
  // one offers Retry).
  async runAi(call, knownComparisonId) {
    this.comparing = true;
    this.compareError = null;
    let comparisonId = knownComparisonId;
    let failure = null;
    try {
      const comparison = await call();
      comparisonId = comparison.id;
    } catch (err) {
      comparisonId = err.details?.comparisonId ?? comparisonId;
      failure = errorMessage(err);
    }
    try {
      await this.refreshWorkflow(comparisonId);
    } catch (err) {
      failure = failure ?? errorMessage(err);
    }
    // The error and the refreshed lists appear together.
    runInAction(() => {
      this.compareError = failure;
      this.comparing = false;
    });
  }
}
