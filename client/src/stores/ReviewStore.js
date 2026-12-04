import { makeAutoObservable, runInAction } from 'mobx';
import { errorMessage } from '../utils/format.js';

export const STATUS_FILTERS = ['pending', 'approved', 'rejected', 'all'];

// The pending-review screen and the decision history.
export class ReviewStore {
  changes = [];
  filter = 'pending';
  loading = false;
  error = null;

  decidingId = null; // the change whose decision is being submitted
  decisionErrors = {}; // changeId -> message shown on that change
  notice = null; // page-level message, e.g. "already decided by someone else"

  decisions = [];
  decisionsLoading = false;
  decisionsError = null;

  constructor(root, changeService) {
    this.root = root;
    this.changeService = changeService;
    makeAutoObservable(this, { root: false, changeService: false });
  }

  reset() {
    this.changes = [];
    this.filter = 'pending';
    this.error = null;
    this.decisionErrors = {};
    this.notice = null;
    this.decisions = [];
    this.decisionsError = null;
  }

  async load() {
    this.loading = true;
    this.error = null;
    try {
      const status = this.filter === 'all' ? undefined : this.filter;
      const changes = await this.changeService.list({ status });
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

  setFilter(filter) {
    this.filter = filter;
    this.notice = null;
    return this.load();
  }

  // Sends an approve/reject decision. Returns true on success.
  async decide(changeId, decision, comment) {
    this.decidingId = changeId;
    this.notice = null;
    delete this.decisionErrors[changeId];
    try {
      const updated = await this.changeService.decide(changeId, decision, comment);
      runInAction(() => {
        const stillMatches = this.filter === 'all' || this.filter === updated.status;
        this.changes = stillMatches
          ? this.changes.map((change) => (change.id === changeId ? updated : change))
          : this.changes.filter((change) => change.id !== changeId);
        this.notice = `${updated.fieldName} was ${updated.status}.`;
      });
      return true;
    } catch (err) {
      const message = errorMessage(err);
      if (err.status === 409 || err.status === 404) {
        // Someone else decided it (or it is gone): show why and refresh the list.
        await this.load();
        runInAction(() => {
          this.notice = message;
        });
      } else {
        runInAction(() => {
          this.decisionErrors[changeId] = message;
        });
      }
      return false;
    } finally {
      runInAction(() => {
        this.decidingId = null;
      });
    }
  }

  async loadDecisions() {
    this.decisionsLoading = true;
    this.decisionsError = null;
    try {
      const decisions = await this.changeService.listDecisions();
      runInAction(() => {
        this.decisions = decisions;
      });
    } catch (err) {
      runInAction(() => {
        this.decisionsError = errorMessage(err);
      });
    } finally {
      runInAction(() => {
        this.decisionsLoading = false;
      });
    }
  }
}
