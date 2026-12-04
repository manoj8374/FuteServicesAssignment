import { makeAutoObservable, runInAction } from 'mobx';
import { errorMessage } from '../utils/format.js';

// The approved-change feed. Optionally limited to one project.
export class FeedStore {
  changes = [];
  loading = false;
  error = null;

  constructor(root, changeService) {
    this.root = root;
    this.changeService = changeService;
    makeAutoObservable(this, { root: false, changeService: false });
  }

  reset() {
    this.changes = [];
    this.error = null;
  }

  async load(projectId) {
    this.loading = true;
    this.error = null;
    this.changes = [];
    try {
      const changes = await this.changeService.listApproved({ projectId });
      runInAction(() => {
        this.changes = changes;
      });
    } catch (err) {
      runInAction(() => {
        this.error = errorMessage(err);
      });
    } finally {
      runInAction(() => {
        this.loading = false;
      });
    }
  }
}
