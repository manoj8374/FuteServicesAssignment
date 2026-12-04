import { makeAutoObservable, runInAction } from 'mobx';
import { errorMessage } from '../utils/format.js';

const WORKFLOW_ROLES = ['designer', 'reviewer'];

// Who is logged in and what their organisation looks like.
// The role helpers only decide what the UI shows; the server enforces access.
export class AuthStore {
  user = null;
  organisation = null;
  status = 'checking'; // 'checking' until the first session check finishes, then 'ready'
  isSubmitting = false;
  error = null;
  demoAccounts = []; // test accounts offered on the login page, if the server enables it
  demoPassword = null;

  constructor(root, authService) {
    this.root = root;
    this.authService = authService;
    makeAutoObservable(this, { root: false, authService: false });
  }

  get isLoggedIn() {
    return this.user !== null;
  }
  get role() {
    return this.user?.role ?? null;
  }
  get isDesigner() {
    return this.role === 'designer';
  }
  get isReviewer() {
    return this.role === 'reviewer';
  }
  // Designers and reviewers work with unapproved material.
  get canSeeWorkflow() {
    return WORKFLOW_ROLES.includes(this.role);
  }
  get hasDepartment() {
    return Boolean(this.user?.department);
  }

  // Per-organisation approval setting.
  commentRequired(decision) {
    if (!this.organisation) return false;
    return decision === 'approved'
      ? this.organisation.requireApproveComment
      : this.organisation.requireRejectComment;
  }

  // Called once at startup: restores the session if the cookie is still valid.
  async init() {
    try {
      const profile = await this.authService.me();
      runInAction(() => this.setProfile(profile));
    } catch {
      // Not logged in.
    } finally {
      runInAction(() => {
        this.status = 'ready';
      });
    }
  }

  // Optional: only returns accounts on a demo deployment.
  async loadDemoAccounts() {
    try {
      const { accounts, password } = await this.authService.demoAccounts();
      runInAction(() => {
        this.demoAccounts = accounts;
        this.demoPassword = password;
      });
    } catch {
      // The login form works without the list.
    }
  }

  async login(email, password) {
    this.isSubmitting = true;
    this.error = null;
    try {
      const profile = await this.authService.login(email, password);
      runInAction(() => this.setProfile(profile));
      return true;
    } catch (err) {
      runInAction(() => {
        this.error = errorMessage(err);
      });
      return false;
    } finally {
      runInAction(() => {
        this.isSubmitting = false;
      });
    }
  }

  async logout() {
    try {
      await this.authService.logout();
    } catch {
      // Clear the local session even if the request failed.
    }
    this.clearSession();
  }

  // The server said the session is no longer valid.
  sessionExpired() {
    if (!this.user) return;
    this.clearSession();
    this.error = 'Your session expired. Please log in again.';
  }

  setProfile({ user, organisation }) {
    this.user = user;
    this.organisation = organisation;
    this.error = null;
  }

  clearSession() {
    this.user = null;
    this.organisation = null;
    this.root.reset(); // drop the previous user's data from every store
  }
}
