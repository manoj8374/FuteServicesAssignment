import { makeAutoObservable, runInAction } from 'mobx';
import { errorMessage } from '../utils/format.js';

// In-app alerts for the logged-in user's department.
export class AlertStore {
  alerts = [];
  loading = false;
  error = null;

  constructor(root, alertService) {
    this.root = root;
    this.alertService = alertService;
    makeAutoObservable(this, { root: false, alertService: false });
  }

  get unreadCount() {
    return this.alerts.filter((alert) => !alert.isRead).length;
  }

  reset() {
    this.alerts = [];
    this.error = null;
  }

  async load() {
    this.loading = true;
    this.error = null;
    try {
      const { alerts } = await this.alertService.list();
      runInAction(() => {
        this.alerts = alerts;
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

  async markRead(alertId) {
    try {
      await this.alertService.markRead(alertId);
      runInAction(() => {
        const alert = this.alerts.find((a) => a.id === alertId);
        if (alert) alert.isRead = true;
      });
    } catch (err) {
      runInAction(() => {
        this.error = errorMessage(err);
      });
    }
  }
}
